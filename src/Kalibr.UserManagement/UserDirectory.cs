using System.Linq.Expressions;
using Kalibr.OrgStructure;
using Kalibr.Platform;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kalibr.UserManagement;

/// <summary>
/// Answers <see cref="IUserDirectory"/> lookups straight from the account table, and creates the accounts other modules invite employees with.
/// </summary>
internal sealed class UserDirectory(
    AppDbContext context,
    UserManager<AppUser> users,
    IEmployeeDirectory employees,
    AccountMail mail,
    IOptions<AccountLinkOptions> links,
    TimeProvider time) : IUserDirectory
{
    private const string EmailField = "email";
    private const string EmailTakenMessage = "E-mail: уже используется другой учётной записью.";

    private static readonly Guid HrRoleId = UserRoleIds.Of(UserRole.Hr);

    private static readonly Guid GlobalAdminRoleId = UserRoleIds.Of(UserRole.GlobalAdmin);

    private static readonly Expression<Func<AppUser, UserStatus>> StatusProjection = user => new UserStatus(
        user.Id,
        user.Email!,
        user.EmployeeId,
        user.IsBlocked,
        user.PasswordHash != null,
        user.UserRoles.Any(role => role.RoleId == HrRoleId),
        user.UserRoles.Any(role => role.RoleId == GlobalAdminRoleId),
        user.Version)
    {
        InvitationExpiresAt = user.PasswordHash == null && user.LinkTokenHash != null && user.LinkSecurityStamp == user.SecurityStamp
            ? user.LinkExpiresAt : null,
    };

    public Task<UserStatus?> FindAsync(Guid userId, CancellationToken cancellationToken = default) => context
        .Set<AppUser>()
        .AsNoTracking()
        .Where(user => user.Id == userId)
        .Select(StatusProjection)
        .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, UserStatus>> FindManyAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken = default)
    {
        var ids = userIds.ToArray();
        return await context
            .Set<AppUser>()
            .AsNoTracking()
            .Where(user => ids.Contains(user.Id))
            .Select(StatusProjection)
            .ToDictionaryAsync(status => status.Id, cancellationToken);
    }

    public Task<bool> HasHrCandidateAsync(CancellationToken cancellationToken = default) => context
        .Set<AppUser>()
        .AnyAsync(
            user => user.UserRoles.Any(role => role.RoleId == HrRoleId) && !user.IsBlocked && user.PasswordHash != null && user.EmployeeId != null,
            cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, UserStatus>> FindByEmployeeIdsAsync(
        IReadOnlyCollection<Guid> employeeIds,
        CancellationToken cancellationToken = default)
    {
        var ids = employeeIds.ToArray();
        return await context
            .Set<AppUser>()
            .AsNoTracking()
            .Where(user => user.EmployeeId != null && ids.Contains(user.EmployeeId.Value))
            .Select(StatusProjection)
            .ToDictionaryAsync(status => status.EmployeeId!.Value, cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> FindActiveAdministratorIdsAsync(CancellationToken cancellationToken = default) =>
        await context.Set<AppUser>().Where(ActiveAdministrators.IsActive).Select(user => user.Id).ToListAsync(cancellationToken);

    public async Task<string?> EmailProblemAsync(string email, CancellationToken cancellationToken = default)
    {
        Dictionary<string, string[]> errors = [];
        CredentialChecks.CheckEmail(errors, EmailField, email);
        if (errors.Count > 0)
        {
            return errors[EmailField][0];
        }

        var normalized = users.NormalizeEmail(email.Trim());
        return await context.Set<AppUser>().AnyAsync(user => user.NormalizedEmail == normalized, cancellationToken) ? EmailTakenMessage : null;
    }

    public async Task<EmployeeInvitation> InviteEmployeeAsync(
        Guid employeeId, string email, CancellationToken cancellationToken = default, (string Subject, string Body)? followUp = null)
    {
        await using var transaction = await employees.BeginExclusiveAsync(cancellationToken);
        if (await EmployeeAccountAsync(employeeId, email, cancellationToken) is not { } user)
        {
            return EmployeeInvitation.Refused;
        }

        var (result, token) = await NewAccount.CreateAsync(user, transaction, null, users, context, mail, links.Value, time, mail.IsEnabled, cancellationToken);
        if (!result.Succeeded)
        {
            return EmployeeInvitation.Refused;
        }

        if (token is null)
        {
            return EmployeeInvitation.PendingPreparation;
        }

        return await mail.SendInvitationAsync(user, token, isRepeat: false, cancellationToken, followUp)
            ? EmployeeInvitation.Sent : EmployeeInvitation.NotSent;
    }

    public async Task<bool> CreatePendingEmployeeAsync(Guid employeeId, string email, CancellationToken cancellationToken = default)
    {
        if (context.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException("Creating a pending employee account requires the caller's transaction.");
        }

        return !mail.IsEnabled
            && await EmployeeAccountAsync(employeeId, email, cancellationToken) is { } user
            && (await users.CreateAsync(user)).Succeeded;
    }

    private async Task<AppUser?> EmployeeAccountAsync(Guid employeeId, string email, CancellationToken cancellationToken)
    {
        var address = email.Trim();
        if (await employees.ProblemAsync(employeeId, cancellationToken) is not null
            || await context.IsBoundElsewhereAsync(employeeId, Guid.Empty, cancellationToken)
            || await EmailProblemAsync(address, cancellationToken) is not null)
        {
            return null;
        }

        var user = new AppUser { EmployeeId = employeeId };
        user.SetEmail(address);
        return user;
    }

    public async Task<EmployeeInvitationPreparation?> PrepareEmployeeInvitationAsync(
        Guid accountId, Guid employeeId, int? replaceVersion, CancellationToken cancellationToken = default)
    {
        if (mail.IsEnabled)
        {
            return null;
        }

        if (context.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException("Preparing an employee invitation requires the caller's transaction.");
        }

        await context.LockAccountAsync(accountId, cancellationToken);
        var user = await users.FindByIdAsync(accountId.ToString());
        if (user is null)
        {
            return null;
        }

        await context.Entry(user).ReloadAsync(cancellationToken);
        if (user.EmployeeId != employeeId || !user.IsInvited || user.IsBlocked
            || (await users.RolesAsync(user)).Count != 0
            || (await employees.FindOrgSnapshotAsync(cancellationToken)).Units.Values.Any(unit => unit.IsActive && unit.HeadEmployeeId == employeeId)
            || await employees.ProblemAsync(employeeId, cancellationToken) is not null)
        {
            return null;
        }

        if (replaceVersion is { } version)
        {
            new IfMatch(version).ApplyTo(context, user);
        }

        var now = time.GetUtcNow();
        if (replaceVersion is null && user.HasCurrentLink(now))
        {
            return new EmployeeInvitationPreparation(null, user.LinkExpiresAt!.Value, user.Version);
        }

        var isRepeat = user.LinkTokenHash is not null;
        var token = user.IssueLink(now, links.Value.InvitationLifetime);
        mail.StageInvitationPrepared(user, isRepeat, context);
        await context.SaveChangesAsync(cancellationToken);
        var message = mail.PrepareInvitation(user, token);
        return new EmployeeInvitationPreparation(message, message.ExpiresAt, user.Version);
    }
}
