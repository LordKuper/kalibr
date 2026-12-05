using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;

namespace Kalibr.UserManagement;

/// <summary>Which assignment a unit invitation was opened for.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<InvitationAssignmentRow>))]
internal enum InvitationAssignmentRow
{
    Head,
    Hr,
}

/// <summary>The unit view's assignment, omitted for invitations opened directly on an account.</summary>
internal sealed record ResendInvitationQuery(
    [FromQuery(Name = "unitId")] Guid? UnitId = null,
    [FromQuery(Name = "row")] InvitationAssignmentRow? Row = null,
    [FromQuery(Name = "sourceUnitId")] Guid? SourceUnitId = null)
{
    /// <summary>Rejects a partial assignment or an inheritance source on a head's invitation.</summary>
    public string? Validate()
    {
        if (UnitId is null && (Row is not null || SourceUnitId is not null))
        {
            return "Укажите подразделение.";
        }

        if (UnitId is not null && Row is not (InvitationAssignmentRow.Head or InvitationAssignmentRow.Hr))
        {
            return "Укажите, для кого открыто приглашение: руководителя или ответственного HR.";
        }

        return SourceUnitId is not null && Row != InvitationAssignmentRow.Hr
            ? "Источник закрепления указывается только для ответственного HR."
            : null;
    }
}
