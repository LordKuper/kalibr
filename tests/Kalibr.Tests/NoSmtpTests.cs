using System.Diagnostics;
using System.Net;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using Kalibr.Api;
using Kalibr.Tests.Infrastructure;
using Kalibr.UserManagement;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Kalibr.Tests;

public sealed class NoSmtpTests(NoSmtpHost fixture, TestEnvironment environment) : IClassFixture<NoSmtpHost>
{
    private const string Password = "Manual-Link-12345!";
    private const string MailSettings = "/api/v1/mail-settings";
    private const string ForgotPassword = "/api/v1/auth/forgot-password";
    private const string ResetPassword = "/api/v1/auth/reset-password";

    [Fact]
    public async Task Ac1_Ac2_Ac3_Ac5_ManualRegistrationAndPasswordRecoveryWorkWithoutAnSmtpServer()
    {
        var host = fixture.Host;
        var admin = await host.AdminAsync();
        using var anonymous = host.Anonymous();
        var settings = (await anonymous.GetAsync(MailSettings)).Expect(HttpStatusCode.OK).Json!.AsObject();
        settings.Select(property => property.Key).Should().Equal("smtpEnabled");
        settings["smtpEnabled"]!.GetValue<bool>().Should().BeFalse();
        var email = $"{Scenarios.Unique("manual")}@test.local";
        var created = (await admin.PostAsync("/api/v1/users", new { email, roles = Scenarios.NoRoles, employeeId = (Guid?)null })).Expect(HttpStatusCode.Created);
        created.CacheControl.Should().Be("no-store");
        created.Json!["mailSent"].Should().BeNull();
        var mail = created.Json["preparedMail"]!;
        mail["recipient"]!.GetValue<string>().Should().Be(email);
        mail["subject"]!.GetValue<string>().Should().Contain("Приглашение");
        mail["body"]!.GetValue<string>().Should().Contain("завершить регистрацию").And.NotContain("Кандидаты");
        mail["expiresAt"]!.GetValue<DateTimeOffset>().Should().BeAfter(DateTimeOffset.UtcNow);
        var invitation = Token(mail, "accept-invitation");
        mail["body"]!.GetValue<string>().Contains(invitation, StringComparison.Ordinal).Should().BeTrue();
        var stored = await host.ScalarAsync<string>($"SELECT encode(link_token_hash, 'hex') FROM users WHERE id = '{created.Id}'");
        (stored.Length == 64 && !stored.Contains(invitation, StringComparison.Ordinal)).Should().BeTrue();
        (await admin.GetUserAsync(created.Id)).Json!["preparedMail"].Should().BeNull();
        const string acceptInvitation = "/api/v1/auth/accept-invitation";
        var renewed = (await admin.PostAsync($"/api/v1/users/{created.Id}/resend-invitation", ifMatch: created.ETag)).Expect(HttpStatusCode.OK);
        renewed.CacheControl.Should().Be("no-store");
        var activeInvitation = Token(renewed.Json!["preparedMail"]!, "accept-invitation");
        (await anonymous.PostAsync(acceptInvitation, new { token = invitation, password = Password })).Expect(HttpStatusCode.BadRequest);
        (await anonymous.PostAsync(acceptInvitation, new { token = activeInvitation, password = Password })).Expect(HttpStatusCode.NoContent);
        using var user = await host.LoginAsync(email, Password);

        var before = (await admin.GetUserAsync(created.Id)).ETag;
        var known = (await anonymous.PostAsync(ForgotPassword, new { email })).Expect(HttpStatusCode.Accepted);
        var unknown = (await anonymous.PostAsync(ForgotPassword, new { email = "unknown@test.local" })).Expect(HttpStatusCode.Accepted);
        known.Body.Should().Be(unknown.Body).And.BeEmpty();
        (await admin.GetUserAsync(created.Id)).ETag.Should().Be(before);
        var resetRoute = $"/api/v1/users/{created.Id}/send-password-reset";
        (await user.PostAsync(resetRoute, ifMatch: before)).Expect(HttpStatusCode.Forbidden);
        var first = (await admin.PostAsync(resetRoute, ifMatch: before)).Expect(HttpStatusCode.OK);
        first.CacheControl.Should().Be("no-store");
        var old = Token(first.Json!["preparedMail"]!, "reset-password");
        var replacement = (await admin.PostAsync(resetRoute, ifMatch: first.ETag)).Expect(HttpStatusCode.OK);
        var reset = Token(replacement.Json!["preparedMail"]!, "reset-password");
        (await anonymous.PostAsync(ResetPassword, new { token = old, password = Password })).Expect(HttpStatusCode.BadRequest);
        (await anonymous.PostAsync(ResetPassword, new { token = reset, password = Password + "Changed" })).Expect(HttpStatusCode.NoContent);
        (await anonymous.PostAsync(ResetPassword, new { token = reset, password = Password })).Expect(HttpStatusCode.BadRequest);
        (await user.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.Unauthorized);
        using var registered = await host.LoginAsync(email, Password + "Changed");
        (await registered.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.OK);
        var journal = (await admin.GetAsync($"/api/v1/audit?entityId={created.Id}")).Expect(HttpStatusCode.OK);
        journal.Body.Should().Contain("AppUser.InvitationPrepared").And.Contain("Auth.PasswordResetRequested");
        new[] { invitation, activeInvitation, old, reset }.All(secret =>
            !host.Logs.Contains(secret, StringComparison.Ordinal) && !journal.Body.Contains(secret, StringComparison.Ordinal)).Should().BeTrue();
    }

    [Fact]
    public async Task Ac7_OperatorRecoveryOnlyForTheSoleActiveAdministrator_AndTheLinkIsSpentThroughHttp()
    {
        await using var host = await environment.StartHostAsync(
            new Dictionary<string, string> { ["App__SmtpEnabled"] = "false" }, withMail: false);
        var admin = await host.AdminAsync();
        var operatorAccount = await admin.CreateUserAsync(Scenarios.GlobalAdmin);
        var cancelled = TestContext.Current.CancellationToken;
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = host.ConnectionString,
            ["App:PublicBaseUrl"] = ApiHost.PublicBaseUrl,
            ["App:SmtpEnabled"] = "false",
            ["AccountLinks:InvitationLifetime"] = "7.00:00:00",
            ["AccountLinks:PasswordResetLifetime"] = "00:30:00",
        }).Build();
        await using var services = new ServiceCollection().AddLogging().AddApplication(configuration).BuildServiceProvider();
        (await services.PrepareAdministratorRecoveryAsync(Guid.NewGuid(), cancelled)).Should().BeNull();
        (await services.PrepareAdministratorRecoveryAsync(operatorAccount.Id, cancelled)).Should().BeNull("two administrators can reset each other's access");

        var current = await admin.GetUserAsync(operatorAccount.Id);
        (await admin.PostAsync($"/api/v1/users/{operatorAccount.Id}/block", ifMatch: current.ETag)).Expect(HttpStatusCode.OK);
        var adminId = (await admin.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.OK).Id;
        var futureEmail = $"{Scenarios.Unique("future-admin")}@test.local";
        var futureAdmin = (await admin.PostAsync("/api/v1/users", new
        {
            email = futureEmail,
            roles = Scenarios.RolesOf(Scenarios.GlobalAdmin),
            employeeId = (Guid?)null,
        })).Expect(HttpStatusCode.Created);
        var invitation = Token(futureAdmin.Json!["preparedMail"]!, "accept-invitation");
        using var anonymous = host.Anonymous();
        await using (var held = await RowLock.HoldAsync(host, futureAdmin.Id))
        {
            var enroll = await RowLock.StartWaitingAsync(host, 1, () =>
                anonymous.PostAsync("/api/v1/auth/accept-invitation", new { token = invitation, password = Password }));
            var recovery = services.PrepareAdministratorRecoveryAsync(adminId, cancelled);
            var waiting = RowLock.UntilWaitingAsync(host, 2);
            (await Task.WhenAny(recovery, waiting)).Should().BeSameAs(waiting, "recovery waits for the concurrent activation of the invited administrator");
            await waiting;
            await held.ReleaseAsync();
            (await enroll).Expect(HttpStatusCode.NoContent);
            (await recovery).Should().BeNull("after activation there are two active administrators");
        }

        var activated = await admin.GetUserAsync(futureAdmin.Id);
        (await admin.PostAsync($"/api/v1/users/{futureAdmin.Id}/block", ifMatch: activated.ETag)).Expect(HttpStatusCode.OK);
        var link = await services.PrepareAdministratorRecoveryAsync(adminId, cancelled);
        var token = new Uri(link!).Fragment["#token=".Length..];
        (await anonymous.PostAsync(ResetPassword, new { token, password = Password })).Expect(HttpStatusCode.NoContent);
        (await anonymous.PostAsync(ResetPassword, new { token, password = Password })).Expect(HttpStatusCode.BadRequest);
        using var recovered = await host.LoginAsync(ApiHost.AdminEmail, Password);
        var audit = (await recovered.GetAsync("/api/v1/audit")).Expect(HttpStatusCode.OK);
        audit.Body.Should().Contain("OperatorRecovery");
        audit.Body.Contains(token, StringComparison.Ordinal).Should().BeFalse();
    }

    [Fact]
    public async Task Ac7_RecoveryCommandRefusesRedirectedOutput()
    {
        var startInfo = new ProcessStartInfo("dotnet")
        {
            WorkingDirectory = AppContext.BaseDirectory,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        startInfo.ArgumentList.Add("Kalibr.Api.dll");
        startInfo.ArgumentList.Add("recover-admin");
        startInfo.ArgumentList.Add(Guid.NewGuid().ToString());
        using var process = Process.Start(startInfo)!;
        var cancelled = TestContext.Current.CancellationToken;
        var stdout = process.StandardOutput.ReadToEndAsync(cancelled);
        var stderr = process.StandardError.ReadToEndAsync(cancelled);
        await process.WaitForExitAsync(cancelled);

        process.ExitCode.Should().Be(2);
        (await stdout).Should().BeEmpty();
        (await stderr).Should().Contain("приватный интерактивный терминал");
    }

    private static string Token(JsonNode mail, string expectedPath)
    {
        var link = new Uri(mail["link"]!.GetValue<string>());
        link.GetLeftPart(UriPartial.Authority).Should().Be(ApiHost.PublicBaseUrl);
        link.AbsolutePath.Should().Be($"/{expectedPath}");
        link.Fragment.StartsWith("#token=", StringComparison.Ordinal).Should().BeTrue();
        return link.Fragment["#token=".Length..];
    }
}

public sealed class NoSmtpHost(TestEnvironment environment) : IAsyncLifetime
{
    public ApiHost Host { get; private set; } = null!;

    public async ValueTask InitializeAsync() => Host = await environment.StartHostAsync(
        new Dictionary<string, string> { ["App__SmtpEnabled"] = "false", ["Promotion__TickInterval"] = "00:00:01" }, withMail: false);

    public async ValueTask DisposeAsync() => await Host.DisposeAsync();
}
