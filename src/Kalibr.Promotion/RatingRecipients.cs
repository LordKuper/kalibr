using Kalibr.OrgStructure;
using Kalibr.Platform;
using Kalibr.UserManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Kalibr.Promotion;

/// <summary>
/// Groups the admitted applications assigned to each rater and provisions missing employee accounts at the end of the formal check.
/// </summary>
internal sealed class RatingRecipients(
    AppDbContext context,
    IEmployeeDirectory employees,
    IUserDirectory users,
    RaterExclusions exclusions,
    ILogger<RatingRecipients> logger)
{
    public async Task<IReadOnlyList<RatingRecipient>> ReadAsync(Guid waveId, Guid[] unitIds, CancellationToken cancellationToken)
    {
        var pairs = await (from application in context.Set<PromotionApplication>().AsNoTracking()
                join rater in context.Set<PromotionRater>().AsNoTracking() on application.Id equals rater.ApplicationId
                where application.WaveId == waveId && application.Status == ApplicationStatus.Admitted
                    && (unitIds.Length == 0 || unitIds.Contains(application.OrgUnitId))
                select new { application.Id, CandidateId = application.EmployeeId, Rater = rater })
            .ToListAsync(cancellationToken);
        if (pairs.Count == 0)
        {
            return [];
        }

        var raterIds = pairs.Select(pair => pair.Rater.EmployeeId).Distinct().ToArray();
        var people = await employees.FindManyAsync([.. pairs.Select(pair => pair.CandidateId).Concat(raterIds).Distinct()], cancellationToken);
        var excluded = await exclusions.AmongAsync(raterIds.Where(people.ContainsKey).Select(id => people[id]), cancellationToken);
        var accounts = await users.FindByEmployeeIdsAsync(raterIds, cancellationToken);
        var unitHeads = unitIds.Length == 0 ? [] : (await employees.FindOrgSnapshotAsync(cancellationToken)).Units.Values
            .Where(unit => unit.IsActive).Select(unit => unit.HeadEmployeeId).OfType<Guid>().ToHashSet();
        return [.. pairs.GroupBy(pair => pair.Rater.EmployeeId)
            .Where(group => people.ContainsKey(group.Key))
            .Select(group => new RatingRecipient(
                people[group.Key],
                accounts.GetValueOrDefault(group.Key),
                group.Where(pair => pair.Rater.IsEmailConfirmed)
                    .OrderBy(pair => pair.Rater.EmailConfirmedAt)
                    .ThenBy(pair => pair.Id)
                    .Select(pair => pair.Rater.Email)
                    .FirstOrDefault(),
                excluded.Contains(group.Key),
                unitHeads.Contains(group.Key),
                [.. group.Select(pair => pair.CandidateId).Distinct().Where(people.ContainsKey)
                    .OrderBy(id => people[id].FullName, TextCollation.Comparer).ThenBy(id => id).Select(id => people[id].FullName)]))];
    }

    /// <summary>
    /// Creates missing accounts and returns their employee IDs. Without an SMTP rating link this shares the formal-check transaction and
    /// exclusive tree lock. In SMTP mode each invitation includes the rating assignment and is sent after its own transaction commits.
    /// </summary>
    public async Task<HashSet<Guid>> ProvisionAsync(PromotionWave wave, CancellationToken cancellationToken, string? smtpRatingLink = null)
    {
        var raters = await ReadAsync(wave.Id, [], cancellationToken);
        var created = new HashSet<Guid>();
        foreach (var rater in raters.Where(rater => rater.Account is null).OrderBy(rater => rater.Employee.Id))
        {
            var employeeId = rater.Employee.Id;
            if (rater.IsExcluded)
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} is on the exclusion list, so nobody invites them.", employeeId, wave.Id);
                continue;
            }

            if (rater.ConfirmedEmail is not { } address)
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} has no account and no confirmed address, so nobody invites them.", employeeId, wave.Id);
                continue;
            }

            var provisioned = smtpRatingLink is null
                ? await users.CreatePendingEmployeeAsync(employeeId, address, cancellationToken)
                : await users.InviteEmployeeAsync(
                    employeeId,
                    address,
                    cancellationToken,
                    (PromotionMail.RatingRegistrationSubject,
                        $"{PromotionMail.RatingInvitationText(wave, rater.Candidates)}\n\nПосле регистрации откройте список кандидатов:\n{smtpRatingLink}"))
                    != EmployeeInvitation.Refused;
            if (provisioned)
            {
                created.Add(employeeId);
            }
            else
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} was not invited at the confirmed address.", employeeId, wave.Id);
            }
        }

        return created;
    }
}

internal sealed record RatingRecipient(
    EmployeeStatus Employee,
    UserStatus? Account,
    string? ConfirmedEmail,
    bool IsExcluded,
    bool IsUnitHead,
    IReadOnlyList<string> Candidates);
