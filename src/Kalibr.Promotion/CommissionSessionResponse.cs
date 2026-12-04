namespace Kalibr.Promotion;

/// <summary>
/// The current actions a commission member can discover without receiving a letter.
/// </summary>
internal sealed record CommissionSessionResponse(
    Guid WaveId,
    Guid UnitId,
    string UnitName,
    SessionDatesResponse Session,
    bool CanPrepareRaterMessages,
    int ApplicationsForReview,
    int FeedbackMissing);
