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
    /// Creates missing accounts. In manual mode this shares the formal-check transaction and exclusive tree lock.
    /// In SMTP mode each invitation owns its own transaction and is sent after that transaction commits.
    /// </summary>
    public async Task ProvisionAsync(Guid waveId, bool smtpEnabled, CancellationToken cancellationToken)
    {
        var raters = await ReadAsync(waveId, [], cancellationToken);
        foreach (var rater in raters.Where(rater => rater.Account is null).OrderBy(rater => rater.Employee.Id))
        {
            if (rater.IsExcluded)
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} is on the exclusion list, so nobody invites them.", rater.Employee.Id, waveId);
            }
            else if (rater.ConfirmedEmail is not { } address)
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} has no account and no confirmed address, so nobody invites them.", rater.Employee.Id, waveId);
            }
            else if (smtpEnabled
                ? await users.InviteEmployeeAsync(rater.Employee.Id, address, cancellationToken) == EmployeeInvitation.Refused
                : !await users.CreatePendingEmployeeAsync(rater.Employee.Id, address, cancellationToken))
            {
                logger.LogWarning("The rater {RaterId} of wave {WaveId} was not invited at the confirmed address.", rater.Employee.Id, waveId);
            }
        }
    }
}

internal sealed record RatingRecipient(
    EmployeeStatus Employee,
    UserStatus? Account,
    string? ConfirmedEmail,
    bool IsExcluded,
    bool IsUnitHead,
    IReadOnlyList<string> Candidates);
