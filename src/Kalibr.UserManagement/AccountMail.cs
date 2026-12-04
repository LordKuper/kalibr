using Kalibr.Platform;
using Microsoft.Extensions.Options;

namespace Kalibr.UserManagement;

/// <summary>
/// Account messages for SMTP or manual delivery, with links built from the configured public address.
/// The token travels in the link's fragment, which browsers send to no server, so it stays out of proxy logs and Referer headers.
/// A failed send is journaled as <c>Mail.SendFailed</c> with the kind of message, never the address, the link or the token;
/// a sent invitation is journaled too, while a password reset link is journaled when it is issued. Call it only after the change that issued the link is committed and its locks are released.
/// </summary>
internal sealed class AccountMail(MailSender sender, IOptions<AppOptions> app, IAuditWriter audit)
{
    private const string InvitationRoute = "accept-invitation";
    private const string PasswordResetRoute = "reset-password";
    private const string InvitationSentAction = "AppUser.InvitationSent";
    private const string InvitationPreparedAction = "AppUser.InvitationPrepared";
    private const string SendFailedAction = "Mail.SendFailed";
    private const string InvitationKind = "Invitation";
    private const string PasswordResetKind = "PasswordReset";
    private const string InitialReason = "Initial";
    private const string RepeatReason = "Repeat";
    private const string InvitationSubject = "Приглашение в систему «Калибр»";
    private const string PasswordResetSubject = "Сброс пароля в системе «Калибр»";

    public bool IsEnabled => sender.IsEnabled;

    public PreparedAccountMail PrepareInvitation(AppUser user, string token) => Invitation(user, token, manual: true);

    public PreparedAccountMail PreparePasswordReset(AppUser user, string token) => PasswordReset(user, token, manual: true);

    public void StageInvitationPrepared(AppUser user, bool isRepeat, AppDbContext context) => audit.Stage(
        new AuditEntry(InvitationPreparedAction, nameof(AppUser), user.Id.ToString(), Reason: isRepeat ? RepeatReason : InitialReason),
        context);

    /// <summary>
    /// Sends the invitation with the account's link and journals the outcome.
    /// </summary>
    /// <param name="user">The invited account.</param>
    /// <param name="token">The token of the link just issued to it.</param>
    /// <param name="isRepeat">Whether the invitation replaces an earlier one.</param>
    /// <param name="cancellationToken">Cancels the send.</param>
    /// <param name="followUp">An optional subject and text to append after the registration instructions.</param>
    /// <returns><see langword="true"/> when the mail server accepted the message.</returns>
    public async Task<bool> SendInvitationAsync(
        AppUser user, string token, bool isRepeat, CancellationToken cancellationToken, (string Subject, string Body)? followUp = null)
    {
        if (!sender.IsEnabled)
        {
            return false;
        }

        var mail = Invitation(user, token, manual: false);
        var sent = followUp is { } message
            ? await sender.SendAsync(mail.Recipient, message.Subject, $"{mail.Body}\n\n{message.Body}", cancellationToken)
            : await sender.SendAsync(mail.Recipient, mail.Subject, mail.Body, cancellationToken);
        var entry = sent
            ? new AuditEntry(InvitationSentAction, nameof(AppUser), user.Id.ToString(), Reason: isRepeat ? RepeatReason : InitialReason)
            : new AuditEntry(SendFailedAction, nameof(AppUser), user.Id.ToString(), Reason: InvitationKind);
        await audit.WriteAsync(entry, cancellationToken);
        return sent;
    }

    /// <summary>
    /// Sends the password reset link and journals a failure.
    /// </summary>
    /// <param name="user">The registered account.</param>
    /// <param name="token">The token of the link just issued to it.</param>
    /// <param name="requestId">The request that asked for the link, when the mail is sent outside it; otherwise null, and the current request is journaled.</param>
    /// <param name="cancellationToken">Cancels the send.</param>
    /// <returns><see langword="true"/> when the mail server accepted the message.</returns>
    public async Task<bool> SendPasswordResetAsync(AppUser user, string token, string? requestId, CancellationToken cancellationToken)
    {
        if (!sender.IsEnabled)
        {
            return false;
        }

        var mail = PasswordReset(user, token, manual: false);
        var sent = await sender.SendAsync(mail.Recipient, mail.Subject, mail.Body, cancellationToken);
        if (!sent)
        {
            await audit.WriteAsync(
                new AuditEntry(SendFailedAction, nameof(AppUser), user.Id.ToString(), Reason: PasswordResetKind, RequestId: requestId),
                cancellationToken);
        }

        return sent;
    }

    private PreparedAccountMail Invitation(AppUser user, string token, bool manual)
    {
        var link = Link(InvitationRoute, token);
        var retry = manual ? "попросите администратора подготовить новую ссылку" : "попросите администратора отправить приглашение повторно";
        var body = $"""
            Здравствуйте!

            Для вас создана учётная запись в системе «Калибр». Чтобы завершить регистрацию, откройте ссылку и задайте пароль.

            Задать пароль:
            {link}

            Ссылка одноразовая и действует ограниченное время. Если она не открывается, {retry}.
            """;
        return new PreparedAccountMail(user.Email!, InvitationSubject, body, link, user.LinkExpiresAt!.Value);
    }

    private PreparedAccountMail PasswordReset(AppUser user, string token, bool manual)
    {
        var link = Link(PasswordResetRoute, token);
        var retry = manual ? "обратитесь к администратору за новой ссылкой" : "запросите новую на экране входа: «Не помню пароль»";
        var ignore = manual ? "проигнорируйте это сообщение" : "просто удалите это письмо";
        var body = $"""
            Здравствуйте!

            Для вашей учётной записи в системе «Калибр» запрошен сброс пароля. Чтобы задать новый пароль, откройте ссылку.

            Задать новый пароль:
            {link}

            Ссылка одноразовая и действует ограниченное время. Если она не открывается, {retry}.

            Если вы не запрашивали сброс пароля, {ignore}: пароль останется прежним.
            """;
        return new PreparedAccountMail(user.Email!, PasswordResetSubject, body, link, user.LinkExpiresAt!.Value);
    }

    private string Link(string route, string token) => $"{app.Value.PublicBaseUrl.AbsoluteUri.TrimEnd('/')}/{route}#token={token}";
}
