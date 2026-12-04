using Kalibr.Platform;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore.Storage;

namespace Kalibr.UserManagement;

/// <summary>
/// Creates an account that has no password and optionally issues its first invitation.
/// </summary>
internal static class NewAccount
{
    /// <summary>
    /// Creates the account, lets <paramref name="afterCreate"/> add to it, optionally issues a link, and commits the caller's transaction.
    /// The caller has already checked the employee and the address, under the lock <paramref name="transaction"/> holds.
    /// </summary>
    /// <param name="user">The new account with its address and employee set.</param>
    /// <param name="transaction">The caller's exclusive transaction; committed here, once the account and its link are saved.</param>
    /// <param name="afterCreate">Runs once the account exists, for example to give it roles; <see langword="null"/> adds nothing.</param>
    /// <param name="users">The identity manager that creates the account.</param>
    /// <param name="context">The database context the account and its link are saved through.</param>
    /// <param name="mail">Stages the audit event when the invitation will be delivered manually.</param>
    /// <param name="links">How long the link lives.</param>
    /// <param name="time">The clock.</param>
    /// <param name="issueInvitation">Whether to issue a link now. A promotion account in manual mode defers issuance until a head requests the prepared message.</param>
    /// <param name="cancellationToken">Cancels the changes.</param>
    /// <returns>The Identity result and, on success when requested, the invitation token.</returns>
    public static async Task<(IdentityResult Result, string? Token)> CreateAsync(
        AppUser user,
        IDbContextTransaction transaction,
        Func<Task<IdentityResult>>? afterCreate,
        UserManager<AppUser> users,
        AppDbContext context,
        AccountMail mail,
        AccountLinkOptions links,
        TimeProvider time,
        bool issueInvitation,
        CancellationToken cancellationToken)
    {
        var result = await users.CreateAsync(user);
        if (result.Succeeded && afterCreate is not null)
        {
            result = await afterCreate();
        }

        if (!result.Succeeded)
        {
            return (result, null);
        }

        string? token = null;
        if (issueInvitation)
        {
            token = user.IssueLink(time.GetUtcNow(), links.InvitationLifetime);
            if (!mail.IsEnabled)
            {
                mail.StageInvitationPrepared(user, isRepeat: false, context);
            }

            await context.SaveChangesAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        return (result, token);
    }
}
