using Kalibr.OrgStructure;
using Kalibr.Platform;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kalibr.UserManagement;

/// <summary>
/// Issues recovery for the sole active administrator through the deployment operator's local command.
/// </summary>
internal sealed class AdministratorRecovery(
    AppDbContext context,
    IEmployeeDirectory employees,
    AccountMail mail,
    IAuditWriter audit,
    IOptions<AccountLinkOptions> links,
    TimeProvider time)
{
    public async Task<string?> PrepareAsync(Guid accountId, CancellationToken cancellationToken)
    {
        await using var transaction = await employees.BeginExclusiveAsync(cancellationToken);
        await context.LockAsync(cancellationToken, includeInactive: true);
        var administrator = await context.Set<AppUser>().Where(ActiveAdministrators.IsActive)
            .FirstOrDefaultAsync(user => user.Id == accountId, cancellationToken);
        if (administrator is null || await context.HasOtherAsync(accountId, cancellationToken)
            || !await employees.MayResetPasswordAsync(administrator, cancellationToken))
        {
            return null;
        }

        var token = administrator.IssueLink(time.GetUtcNow(), links.Value.PasswordResetLifetime);
        var link = mail.PreparePasswordReset(administrator, token).Link;
        audit.Stage(new AuditEntry(
            PasswordResetQueue.RequestedAction, nameof(AppUser), administrator.Id.ToString(), Reason: "OperatorRecovery", Actor: "operator", Role: "operator"), context);
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return link;
    }
}
