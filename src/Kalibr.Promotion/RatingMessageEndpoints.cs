using Kalibr.Platform;
using Kalibr.UserManagement;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kalibr.Promotion;

/// <summary>
/// Prepares manual rating messages for candidates of units the caller currently heads. Only a POST may issue or replace an invitation.
/// </summary>
internal static class RatingMessageEndpoints
{
    private const string Route = "/api/v1/promotion/waves/{waveId:guid}/head/rater-messages";
    private const string UnavailableMessage = "Приглашения доступны на этапе «Круговая оценка», когда система закончила формальную проверку";
    private const string ReplaceUnavailableMessage = "Приглашение этого сотрудника уже нельзя перевыпустить. Обновите список";

    public static void Map(IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(Route)
            .WithTags("Promotion")
            .RequireAuthorization(AuthorizationPolicies.Authenticated)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
        group.MapGet(string.Empty, ReadAsync).WithName("GetPromotionRaterMessages");
        group.MapPost(string.Empty, PrepareAsync).WithName("PreparePromotionRaterMessages");
        group.MapPost("/{employeeId:guid}", ReplaceAsync).WithName("ReplacePromotionRaterMessage");
    }

    private static async Task<Results<Ok<IReadOnlyList<RatingMessageResponse>>, NotFound, ProblemHttpResult>> ReadAsync(
        Guid waveId,
        AppDbContext context,
        PromotionLocks locks,
        ApplicationAccess access,
        PromotionCalendar calendar,
        RatingRecipients recipients,
        IOptions<AppOptions> app,
        TimeProvider time,
        HttpResponse response,
        CancellationToken cancellationToken)
    {
        response.Headers.CacheControl = "no-store";
        if (app.Value.SmtpEnabled)
        {
            return TypedResults.NotFound();
        }

        await using var transaction = await locks.BeginSharedAsync(cancellationToken);
        if (await locks.FindWaveForUpdateAsync(waveId, cancellationToken) is not { } wave
            || (await HeadedUnitsAsync(context, access, wave, cancellationToken)) is not { Length: > 0 } unitIds)
        {
            return TypedResults.NotFound();
        }

        if (!IsReady(wave, calendar))
        {
            return Rejection.Conflict(UnavailableMessage);
        }

        var raters = await recipients.ReadAsync(waveId, unitIds, cancellationToken);
        var now = time.GetUtcNow();
        return DescribeRows(raters.Select(rater => DescribeOne(wave, rater, app.Value, now)));
    }

    private static async Task<Results<Ok<IReadOnlyList<RatingMessageResponse>>, NotFound, ProblemHttpResult>> PrepareAsync(
        Guid waveId,
        AppDbContext context,
        PromotionLocks locks,
        ApplicationAccess access,
        PromotionCalendar calendar,
        RatingRecipients recipients,
        IUserDirectory users,
        IOptions<AppOptions> app,
        HttpResponse response,
        CancellationToken cancellationToken)
    {
        response.Headers.CacheControl = "no-store";
        if (app.Value.SmtpEnabled)
        {
            return TypedResults.NotFound();
        }

        await using var transaction = await locks.BeginSharedAsync(cancellationToken);
        if (await locks.FindWaveForUpdateAsync(waveId, cancellationToken) is not { } wave
            || (await HeadedUnitsAsync(context, access, wave, cancellationToken)) is not { Length: > 0 } unitIds)
        {
            return TypedResults.NotFound();
        }

        if (!IsReady(wave, calendar))
        {
            return Rejection.Conflict(UnavailableMessage);
        }

        var raters = await recipients.ReadAsync(waveId, unitIds, cancellationToken);
        List<RatingMessageResponse> rows = [];
        foreach (var rater in raters.OrderBy(rater => rater.Account?.Id).ThenBy(rater => rater.Employee.Id))
        {
            rows.Add(await PrepareOneAsync(wave, rater, users, app.Value, replaceVersion: null, cancellationToken));
        }

        await transaction.CommitAsync(cancellationToken);
        return DescribeRows(rows);
    }

    private static async Task<Results<Ok<RatingMessageResponse>, NotFound, ProblemHttpResult>> ReplaceAsync(
        Guid waveId,
        Guid employeeId,
        IfMatch ifMatch,
        AppDbContext context,
        PromotionLocks locks,
        ApplicationAccess access,
        PromotionCalendar calendar,
        RatingRecipients recipients,
        IUserDirectory users,
        IOptions<AppOptions> app,
        HttpResponse response,
        CancellationToken cancellationToken)
    {
        response.Headers.CacheControl = "no-store";
        if (app.Value.SmtpEnabled)
        {
            return TypedResults.NotFound();
        }

        await using var transaction = await locks.BeginSharedAsync(cancellationToken);
        if (await locks.FindWaveForUpdateAsync(waveId, cancellationToken) is not { } wave
            || (await HeadedUnitsAsync(context, access, wave, cancellationToken)) is not { Length: > 0 } unitIds)
        {
            return TypedResults.NotFound();
        }

        if (!IsReady(wave, calendar))
        {
            return Rejection.Conflict(UnavailableMessage);
        }

        var raters = await recipients.ReadAsync(waveId, unitIds, cancellationToken);
        if (raters.SingleOrDefault(rater => rater.Employee.Id == employeeId) is not { } rater)
        {
            return TypedResults.NotFound();
        }

        var row = await PrepareOneAsync(wave, rater, users, app.Value, ifMatch.Version, cancellationToken);
        if (row is not { Status: RatingMessageStatus.Ready, ExpiresAt: not null })
        {
            return Rejection.Conflict(ReplaceUnavailableMessage);
        }

        await transaction.CommitAsync(cancellationToken);
        return TypedResults.Ok(row);
    }

    private static async Task<Guid[]> HeadedUnitsAsync(AppDbContext context, ApplicationAccess access, PromotionWave wave, CancellationToken cancellationToken)
    {
        var unitIds = await context.Set<PromotionWaveUnit>().AsNoTracking()
            .Where(unit => unit.WaveId == wave.Id).Select(unit => unit.OrgUnitId).ToListAsync(cancellationToken);
        var viewer = await access.ViewerAsync(wave, unitIds, cancellationToken);
        return [.. viewer.UnitRoles.Where(unit => unit.Value.HasFlag(ApplicationRole.Head)).Select(unit => unit.Key)];
    }

    private static bool IsReady(PromotionWave wave, PromotionCalendar calendar) =>
        calendar.StageOf(wave) == PromotionStage.Rating && wave.ProcessedStage == PromotionStage.FormalCheck;

    private static Ok<IReadOnlyList<RatingMessageResponse>> DescribeRows(IEnumerable<RatingMessageResponse> rows) =>
        TypedResults.Ok<IReadOnlyList<RatingMessageResponse>>([.. rows.OrderBy(row => row.EmployeeName, TextCollation.Comparer).ThenBy(row => row.EmployeeId)]);

    private static RatingMessageResponse DescribeOne(PromotionWave wave, RatingRecipient rater, AppOptions app, DateTimeOffset? now)
    {
        var account = rater.Account;
        var status = rater switch
        {
            { Employee.IsActive: false } or { Account.IsBlocked: true } => RatingMessageStatus.Unavailable,
            { Account.IsActive: true } => RatingMessageStatus.Ready,
            { IsExcluded: true } => RatingMessageStatus.Excluded,
            { Account: null, ConfirmedEmail: null } => RatingMessageStatus.MissingConfirmedAddress,
            { Account: null } => RatingMessageStatus.MissingAccount,
            { IsUnitHead: true } or { Account: { IsGlobalAdmin: true } or { IsHr: true } } => RatingMessageStatus.RequiresAdministrator,
            _ => RatingMessageStatus.PendingPreparation,
        };
        var row = new RatingMessageResponse(rater.Employee.Id, rater.Employee.FullName, rater.Candidates, status);
        if (account is { IsActive: true } && status == RatingMessageStatus.Ready)
        {
            return row with { Recipient = account.Email, Subject = PromotionMail.RatingSubject, Body = Body(wave, rater.Candidates, app, invitation: null) };
        }

        if (account is not null && status == RatingMessageStatus.PendingPreparation && account.InvitationExpiresAt > now)
        {
            return row with
            {
                Status = RatingMessageStatus.PreviouslyIssued, Recipient = account.Email, ExpiresAt = account.InvitationExpiresAt, Version = account.Version,
            };
        }

        return account is not null && status == RatingMessageStatus.PendingPreparation
            ? row with { Recipient = account.Email, Version = account.Version }
            : row;
    }

    private static async Task<RatingMessageResponse> PrepareOneAsync(
        PromotionWave wave, RatingRecipient rater, IUserDirectory users, AppOptions app, int? replaceVersion, CancellationToken cancellationToken)
    {
        var row = DescribeOne(wave, rater, app, now: null);
        if (rater.Account is not { } account || row.Status != RatingMessageStatus.PendingPreparation)
        {
            return row;
        }

        var prepared = await users.PrepareEmployeeInvitationAsync(account.Id, rater.Employee.Id, replaceVersion, cancellationToken);
        if (prepared is null && replaceVersion is null
            && await users.FindAsync(account.Id, cancellationToken) is { IsActive: true } current
            && current.EmployeeId == rater.Employee.Id)
        {
            return DescribeOne(wave, rater with { Account = current }, app, now: null);
        }

        return prepared switch
        {
            null => row with { Status = RatingMessageStatus.Unavailable },
            { Mail: null } => row with
            {
                Status = RatingMessageStatus.PreviouslyIssued, Recipient = account.Email, ExpiresAt = prepared.ExpiresAt, Version = prepared.Version,
            },
            { Mail: { } invitation } => row with
            {
                Status = RatingMessageStatus.Ready, Recipient = invitation.Recipient, Subject = PromotionMail.RatingRegistrationSubject,
                Body = Body(wave, rater.Candidates, app, invitation.Link), ExpiresAt = prepared.ExpiresAt, Version = prepared.Version,
            },
        };
    }

    private static string Body(PromotionWave wave, IReadOnlyList<string> candidates, AppOptions app, string? invitation)
    {
        var ratingLink = $"{app.PublicBaseUrl.AbsoluteUri.TrimEnd('/')}/promotion/ratings";
        var registration = invitation is null ? string.Empty : $"Чтобы присоединиться, завершите регистрацию и задайте пароль по одноразовой ссылке:\n{invitation}\n\n";
        return $"Здравствуйте!\n\n{PromotionMail.RatingInvitationText(wave, candidates)}\n\n{registration}Войдите в Калибр и откройте список кандидатов:\n{ratingLink}";
    }
}
