using System.Net;
using AwesomeAssertions;
using Kalibr.Tests.Infrastructure;
using Xunit;

namespace Kalibr.Tests;

public sealed class UnitInvitationRaceTests(TestEnvironment environment)
{
    [Theory]
    [InlineData("Head")]
    [InlineData("Hr")]
    public async Task Ac3_Ac5_AResendWaitingForAUnitAssignmentChange_LeavesThePreviousLinkValid(string row)
    {
        await using var host = await environment.StartHostAsync();
        using var admin = await host.AdminAsync();
        var root = await admin.CreateUnitAsync();
        var parent = await admin.CreateUnitAsync(root.Id);
        var unit = await admin.CreateUnitAsync(parent.Id);
        var employee = await admin.CreateEmployeeAsync(row == "Head" ? unit.Id : root.Id);
        var invited = await admin.InviteUserAsync(row == "Head" ? Scenarios.User : Scenarios.Hr, employee.Id);
        Func<Task<ApiResponse>> changeAssignment;
        var assignmentStatus = HttpStatusCode.OK;
        var route = $"/api/v1/users/{invited.Id}/resend-invitation?unitId={unit.Id}&row={row}";
        if (row == "Head")
        {
            (await admin.SetHeadAsync(unit, employee.Id)).Expect(HttpStatusCode.OK);
            var successor = await admin.CreateEmployeeAsync(unit.Id);
            changeAssignment = () => admin.SetHeadAsync(unit, successor.Id);
        }
        else
        {
            await host.ExecuteAsync($"INSERT INTO org_unit_hr (org_unit_id, employee_id) VALUES ('{root.Id}', '{employee.Id}')");
            var successor = await admin.HrCandidateAsync(host, parent.Id);
            changeAssignment = () => admin.AssignHrAsync(parent.Id, successor.EmployeeId);
            assignmentStatus = HttpStatusCode.NoContent;
            route += $"&sourceUnitId={root.Id}";
        }

        (await admin.PostAsync(route, ifMatch: invited.ETag)).Expect(HttpStatusCode.OK);
        var previousToken = (await environment.Mail.WaitForAsync(invited.Email, 2))[^1].Token;
        var version = (await admin.GetUserAsync(invited.Id)).ETag;
        version.Should().NotBe(invited.ETag);

        await using var gate = await RowLock.HoldAdvisoryAsync(host, RowLock.TreeKey);
        var assignment = await RowLock.StartWaitingAsync(host, 1, changeAssignment);
        var resend = await RowLock.StartWaitingAsync(host, 2, () => admin.PostAsync(route, ifMatch: version));
        await gate.ReleaseAsync();

        (await assignment).Expect(assignmentStatus);
        (await resend).Expect(HttpStatusCode.PreconditionFailed);
        (await admin.GetUserAsync(invited.Id)).ETag.Should().Be(version);
        (await environment.Mail.FindAsync(invited.Email)).Should().HaveCount(2);
        using var anonymous = host.Anonymous();
        (await anonymous.PostAsync(
            "/api/v1/auth/accept-invitation",
            new { token = previousToken, password = invited.Password })).Expect(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Ac3_Ac5_UnitInvitationContextRequiresACompleteAssignmentAndAdministratorAccess()
    {
        await using var host = await environment.StartHostAsync();
        using var admin = await host.AdminAsync();
        var unit = await admin.CreateUnitAsync();
        var invited = await admin.InviteUserAsync();
        var resend = $"/api/v1/users/{invited.Id}/resend-invitation";
        var unitContext = $"?unitId={unit.Id}&row=Head";
        using var anonymous = host.Anonymous();
        var regular = await admin.CreateUserAsync();
        using var user = await regular.SignInAsync(host);

        (await anonymous.PostAsync(resend + unitContext, ifMatch: invited.ETag)).Expect(HttpStatusCode.Unauthorized);
        (await user.PostAsync(resend + unitContext, ifMatch: invited.ETag)).Expect(HttpStatusCode.Forbidden);
        (await admin.PostAsync(resend + $"?unitId={unit.Id}", ifMatch: invited.ETag)).Expect(HttpStatusCode.BadRequest);
        (await admin.PostAsync(resend + "?row=Head", ifMatch: invited.ETag)).Expect(HttpStatusCode.BadRequest);
        (await admin.PostAsync(resend + unitContext, ifMatch: invited.ETag)).Expect(HttpStatusCode.PreconditionFailed);
        (await admin.PostAsync($"/api/v1/users/{Guid.NewGuid()}/resend-invitation" + unitContext, ifMatch: invited.ETag))
            .Expect(HttpStatusCode.NotFound);
        (await admin.PostAsync(resend, ifMatch: invited.ETag)).Expect(HttpStatusCode.OK);
    }
}
