using System.Net;
using AwesomeAssertions;
using Kalibr.Tests.Infrastructure;
using Xunit;

namespace Kalibr.Tests;

public sealed class UnitInvitationRaceTests(TestEnvironment environment)
{
    private const string CreateUser = "/api/v1/users";

    [Theory]
    [InlineData("Head")]
    [InlineData("Hr")]
    public async Task Ac3_Ac5_ACreateWaitingForAUnitAssignmentChange_DoesNotIssueAnInvitation(string row)
    {
        await using var host = await environment.StartHostAsync();
        using var admin = await host.AdminAsync();
        var root = await admin.CreateUnitAsync();
        var parent = await admin.CreateUnitAsync(root.Id);
        var unit = await admin.CreateUnitAsync(parent.Id);
        var employee = await admin.CreateEmployeeAsync(row == "Head" ? unit.Id : root.Id);
        var route = $"{CreateUser}?unitId={unit.Id}&row={row}";
        Func<Task<ApiResponse>> changeAssignment;
        var assignmentStatus = HttpStatusCode.OK;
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

        var email = $"{Scenarios.Unique("stale")}@test.local";
        var request = new { email, roles = Scenarios.RolesOf(row == "Head" ? Scenarios.User : Scenarios.Hr), employeeId = employee.Id };
        var accounts = await host.ScalarAsync<long>("SELECT count(*) FROM users");
        var tokens = await host.ScalarAsync<long>("SELECT count(link_token_hash) FROM users");
        await using var gate = await RowLock.HoldAdvisoryAsync(host, RowLock.TreeKey);
        var assignment = await RowLock.StartWaitingAsync(host, 1, changeAssignment);
        var create = await RowLock.StartWaitingAsync(host, 2, () => admin.PostAsync(route, request));
        await gate.ReleaseAsync();

        (await assignment).Expect(assignmentStatus);
        var rejected = (await create).Expect(HttpStatusCode.PreconditionFailed);
        rejected.Json!["preparedMail"].Should().BeNull();
        (await host.ScalarAsync<long>("SELECT count(*) FROM users")).Should().Be(accounts);
        (await host.ScalarAsync<long>("SELECT count(link_token_hash) FROM users")).Should().Be(tokens);
        (await environment.Mail.FindAsync(email)).Should().BeEmpty();

        (await admin.PostAsync(CreateUser, request)).Expect(HttpStatusCode.Created);
        (await environment.Mail.WaitForAsync(email)).Should().ContainSingle();
    }

    [Theory]
    [InlineData("Head", false)]
    [InlineData("Hr", false)]
    [InlineData("Hr", true)]
    public async Task Ac3_Ac5_CreateForTheCurrentUnitAssignment_IssuesAUsableLink(string row, bool inherited)
    {
        await using var host = await environment.StartHostAsync(
            new Dictionary<string, string> { ["App__SmtpEnabled"] = "false" }, withMail: false);
        using var admin = await host.AdminAsync();
        var parent = await admin.CreateUnitAsync();
        var unit = await admin.CreateUnitAsync(parent.Id);
        var source = inherited ? parent : unit;
        var employee = await admin.CreateEmployeeAsync(source.Id);
        var route = $"{CreateUser}?unitId={unit.Id}&row={row}";
        var roles = Scenarios.RolesOf(row == "Head" ? Scenarios.User : Scenarios.Hr);
        var request = new { email = $"{Scenarios.Unique("current")}@test.local", roles, employeeId = employee.Id };
        if (row == "Head")
        {
            (await admin.SetHeadAsync(unit, employee.Id)).Expect(HttpStatusCode.OK);
        }
        else
        {
            await host.ExecuteAsync($"INSERT INTO org_unit_hr (org_unit_id, employee_id) VALUES ('{source.Id}', '{employee.Id}')");
            var wrongSource = inherited ? unit : parent;
            (await admin.PostAsync(route + $"&sourceUnitId={wrongSource.Id}", request)).Expect(HttpStatusCode.PreconditionFailed);
            if (inherited)
            {
                route += $"&sourceUnitId={source.Id}";
            }
        }

        var created = (await admin.PostAsync(route, request)).Expect(HttpStatusCode.Created);
        created.Json!["employeeId"]!.GetValue<Guid>().Should().Be(employee.Id);
        created.Json["roles"]!.AsArray().Select(role => role!.GetValue<string>()).Should().Equal(roles);
        var message = created.Json["preparedMail"]!["body"]!.GetValue<string>();
        var token = new CapturedMail(string.Empty, message).Token;
        using var anonymous = host.Anonymous();
        (await anonymous.PostAsync(
            "/api/v1/auth/accept-invitation",
            new { token, password = Scenarios.UserPassword })).Expect(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Ac3_Ac5_UnitCreateValidatesContextRolesAndAdministratorAccess()
    {
        await using var host = await environment.StartHostAsync();
        using var admin = await host.AdminAsync();
        var unit = await admin.CreateUnitAsync();
        var employee = await admin.CreateEmployeeAsync(unit.Id);
        (await admin.SetHeadAsync(unit, employee.Id)).Expect(HttpStatusCode.OK);
        var route = $"{CreateUser}?unitId={unit.Id}&row=Head";
        var body = new { email = "head@test.local", roles = Scenarios.NoRoles, employeeId = employee.Id };
        var regular = await admin.CreateUserAsync();
        using var user = await regular.SignInAsync(host);
        using var anonymous = host.Anonymous();

        (await anonymous.PostAsync(route, body)).Expect(HttpStatusCode.Unauthorized);
        (await user.PostAsync(route, body)).Expect(HttpStatusCode.Forbidden);
        (await admin.PostAsync($"{CreateUser}?unitId={unit.Id}", body)).Expect(HttpStatusCode.BadRequest);
        (await admin.PostAsync($"{CreateUser}?row=Head", body)).Expect(HttpStatusCode.BadRequest);
        (await admin.PostAsync(route + $"&sourceUnitId={unit.Id}", body)).Expect(HttpStatusCode.BadRequest);
        (await admin.PostAsync($"{CreateUser}?unitId={Guid.NewGuid()}&row=Head", body))
            .Expect(HttpStatusCode.PreconditionFailed);
        (await admin.PostAsync(route, body with { roles = [Scenarios.Hr] }))
            .Expect(HttpStatusCode.BadRequest).FieldErrors("roles").Should().NotBeEmpty();
        (await admin.PostAsync($"{CreateUser}?unitId={unit.Id}&row=Hr", body))
            .Expect(HttpStatusCode.BadRequest).FieldErrors("roles").Should().NotBeEmpty();
    }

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
