using Kalibr.Platform;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kalibr.Promotion;

/// <summary>
/// Finds commission work and manual rating messages reachable from the promotion home page when SMTP is disabled.
/// </summary>
internal static class CommissionSessionEndpoints
{
    public static void Map(IEndpointRouteBuilder endpoints) => endpoints
        .MapGet("/api/v1/promotion/commission-sessions/mine", ListMineAsync)
        .WithName("ListMyPromotionCommissionSessions")
        .WithTags("Promotion")
        .RequireAuthorization(AuthorizationPolicies.Authenticated)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

    private static async Task<Results<Ok<PageResponse<CommissionSessionResponse>>, ValidationProblem>> ListMineAsync(
        AppDbContext context,
        ApplicationAccess access,
        CommissionReader commissions,
        PromotionCalendar calendar,
        IOptions<AppOptions> app,
        CancellationToken cancellationToken,
        int page = 1,
        int pageSize = ListRequest.DefaultPageSize)
    {
        if (ListRequest.Validate(page, pageSize) is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        if (app.Value.SmtpEnabled || await access.ActingCandidateAsync(cancellationToken) is not { } employee)
        {
            return TypedResults.Ok(new PageResponse<CommissionSessionResponse>([], 0, page, pageSize));
        }

        var units = await context.Set<PromotionWaveUnit>().AsNoTracking().Select(unit => unit.OrgUnitId).Distinct().ToListAsync(cancellationToken);
        var rosters = (await commissions.ReadAsync(units, cancellationToken)).Values
            .Where(roster => roster.Members.Any(member => member.EmployeeId == employee.Id && member.IsActing))
            .ToDictionary(roster => roster.UnitId);
        var unitIds = rosters.Keys.ToArray();
        var reviewed = PromotionApplication.ReviewedStatuses.ToArray();
        var counts = await context.Set<PromotionApplication>().AsNoTracking()
            .Where(application => unitIds.Contains(application.OrgUnitId) && reviewed.Contains(application.Status))
            .GroupBy(application => new { application.WaveId, application.OrgUnitId })
            .Select(group => new
            {
                group.Key.WaveId,
                group.Key.OrgUnitId,
                Review = group.Count(),
                Feedback = group.Count(application => application.Status != ApplicationStatus.UnderReview && application.FeedbackReceivedAt == null),
            })
            .ToDictionaryAsync(row => (row.WaveId, row.OrgUnitId), cancellationToken);
        var feedbackWaveIds = counts.Values.Where(row => row.Feedback > 0).Select(row => row.WaveId).Distinct().ToArray();
        var sessions = await (from member in context.Set<PromotionWaveUnit>().AsNoTracking()
                join wave in context.Set<PromotionWave>().AsNoTracking() on member.WaveId equals wave.Id
                where unitIds.Contains(member.OrgUnitId) && (wave.ProcessedStage < PromotionWave.StageCount || feedbackWaveIds.Contains(wave.Id))
                select new { Wave = wave, UnitId = member.OrgUnitId })
            .ToListAsync(cancellationToken);
        var rows = sessions.Select(session =>
            {
                var roster = rosters[session.UnitId];
                var membership = roster.Members.Single(member => member.EmployeeId == employee.Id);
                var stage = calendar.StageOf(session.Wave);
                var count = counts.GetValueOrDefault((session.Wave.Id, session.UnitId));
                return new CommissionSessionResponse(
                    session.Wave.Id,
                    session.UnitId,
                    roster.UnitName,
                    SessionDatesResponse.From(session.Wave, stage),
                    membership.IsHead && stage == PromotionStage.Rating && session.Wave.ProcessedStage == PromotionStage.FormalCheck,
                    stage is PromotionStage.Artifacts or PromotionStage.Review ? count?.Review ?? 0 : 0,
                    stage >= PromotionStage.Feedback && (membership.IsHead || membership.IsResponsibleHr || roster.ChairEmployeeId == employee.Id)
                        ? count?.Feedback ?? 0 : 0);
            })
            .Where(row => row.CanPrepareRaterMessages || row.ApplicationsForReview > 0 || row.FeedbackMissing > 0)
            .OrderByDescending(row => row.Session.StartsOn)
            .ThenBy(row => row.UnitName, TextCollation.Comparer)
            .ThenBy(row => row.WaveId)
            .ThenBy(row => row.UnitId)
            .ToList();
        return TypedResults.Ok(new PageResponse<CommissionSessionResponse>([.. rows.Skip((page - 1) * pageSize).Take(pageSize)], rows.Count, page, pageSize));
    }
}
