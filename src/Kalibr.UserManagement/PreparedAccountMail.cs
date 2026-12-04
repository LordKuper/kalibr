namespace Kalibr.UserManagement;

/// <summary>
/// A message containing an account link for an authorized person to deliver manually.
/// </summary>
/// <param name="Recipient">The address of the intended recipient.</param>
/// <param name="Subject">The message subject.</param>
/// <param name="Body">The plain-text message, including the link.</param>
/// <param name="Link">The password setup or reset link.</param>
/// <param name="ExpiresAt">When the link stops working.</param>
public sealed record PreparedAccountMail(string Recipient, string Subject, string Body, string Link, DateTimeOffset ExpiresAt);
