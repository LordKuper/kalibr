using System.Text.Json.Serialization;

namespace Kalibr.Promotion;

[JsonConverter(typeof(JsonStringEnumConverter<RatingMessageStatus>))]
internal enum RatingMessageStatus
{
    Ready,
    PendingPreparation,
    PreviouslyIssued,
    MissingConfirmedAddress,
    MissingAccount,
    RequiresAdministrator,
    Excluded,
    Unavailable,
}

/// <summary>
/// The message the head can deliver to a rater, or the reason they cannot prepare it. Only a fresh issuance contains a registration link.
/// </summary>
internal sealed record RatingMessageResponse(
    Guid EmployeeId,
    string EmployeeName,
    IReadOnlyList<string> Candidates,
    RatingMessageStatus Status,
    string? Recipient = null,
    string? Subject = null,
    string? Body = null,
    DateTimeOffset? ExpiresAt = null,
    int? Version = null);
