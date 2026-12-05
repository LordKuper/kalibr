namespace Kalibr.UserManagement;

/// <summary>
/// The fields of a new account, which is invited to set its own password by e-mail. An account of any roles may have an employee; <c>employeeId</c> is null for none.
/// </summary>
internal sealed record CreateUserRequest
{
    public required string Email { get; init; }

    /// <summary>
    /// The account's roles; empty for none, and a repeated role counts once.
    /// </summary>
    public required IReadOnlyList<UserRole> Roles { get; init; }

    public required Guid? EmployeeId { get; init; }

    /// <summary>
    /// Checks the fields that need no lookup.
    /// </summary>
    /// <param name="row">The unit row the invitation is for, or <see langword="null"/> for general account creation.</param>
    /// <returns>The problems found by field name; empty when the request is valid.</returns>
    public Dictionary<string, string[]> Validate(InvitationAssignmentRow? row)
    {
        var errors = new Dictionary<string, string[]>();
        CredentialChecks.CheckEmail(errors, "email", Email);
        EmployeeBinding.CheckRoles(errors, Roles);
        if (row == InvitationAssignmentRow.Head && Roles is { Count: > 0 })
        {
            errors["roles"] = ["Для приглашения руководителя из подразделения оставьте список ролей пустым."];
        }

        if (row == InvitationAssignmentRow.Hr && (Roles is not { Count: > 0 } || Roles.Any(role => role != UserRole.Hr)))
        {
            errors["roles"] = ["Для приглашения ответственного HR из подразделения укажите только роль «HR»."];
        }

        return errors;
    }
}
