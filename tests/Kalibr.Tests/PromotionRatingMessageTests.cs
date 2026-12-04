using System.Net;
using System.Text.Json.Nodes;
using AwesomeAssertions;
using Kalibr.Platform;
using Kalibr.Tests.Infrastructure;
using Xunit;

namespace Kalibr.Tests;

public sealed class PromotionRatingMessageTests(NoSmtpHost manual, PromotionHost smtp, TestEnvironment environment)
    : IClassFixture<NoSmtpHost>, IClassFixture<PromotionHost>
{
    private const string CommissionSessions = "/api/v1/promotion/commission-sessions/mine";
    private const string AcceptInvitation = "/api/v1/auth/accept-invitation";
    private const string Password = "Promotion-Rater-12345!";

    [Fact]
    public async Task Ac5_Ac10_TheHeadReceivesDraftsOnTheFirstDisplay_AndRefreshPreservesTheCurrentLink()
    {
        var scene = await PromotionScene.CreateAsync(manual.Host, withSibling: true);
        var (raters, pendingId, pendingEmail, names) = await SubmitAssignmentsAsync(scene);
        var sibling = scene.Sibling!;
        var otherCandidate = await scene.NewCandidateAsync(sibling);
        var otherRaters = await scene.NewRatersAsync(2, 3);
        await scene.SubmitForAdmissionAsync(otherCandidate, otherRaters, sibling);
        var path = MessagePath(scene);
        var head = scene.Org.TeamHead.Client;
        var otherHead = scene.Org.SiblingHead.Client;
        (await head.GetAsync(path)).Expect(HttpStatusCode.Conflict);

        await scene.PutInStageAsync(3);
        var userId = await manual.Host.ScalarAsync<Guid>($"SELECT id FROM users WHERE employee_id = '{pendingId}'");
        userId.Should().NotBeEmpty("the scheduler creates accounts before the head opens the list");
        var section = Rows((await head.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!);
        section.Should().ContainSingle();
        section[0]["canPrepareRaterMessages"]!.GetValue<bool>().Should().BeTrue();
        section[0]["waveId"]!.GetValue<Guid>().Should().Be(scene.WaveId);
        Rows((await raters[0].Client.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!).Should().BeEmpty();

        (await scene.Org.Admin.GetAsync(path)).Expect(HttpStatusCode.NotFound);
        (await scene.Org.Hr.Client.PostAsync(path)).Expect(HttpStatusCode.NotFound);
        (await raters[0].Client.PostAsync(path)).Expect(HttpStatusCode.NotFound);
        var other = Rows((await otherHead.GetAsync(path)).Expect(HttpStatusCode.OK).Json!);
        other.Select(Id).Should().BeEquivalentTo(otherRaters.Select(rater => rater.Employee));
        (await otherHead.PostAsync($"{path}/{pendingId}", ifMatch: VersionETag.Format(1))).Expect(HttpStatusCode.NotFound);

        var peek = (await head.GetAsync(path)).Expect(HttpStatusCode.OK);
        peek.CacheControl.Should().Be("no-store");
        var pending = Rows(peek.Json!).Single(row => Id(row) == pendingId);
        Status(pending).Should().Be("PendingPreparation");
        pending["body"].Should().BeNull();
        (await manual.Host.ScalarAsync<bool>($"SELECT link_token_hash IS NULL FROM users WHERE id = '{userId}'")).Should().BeTrue();

        var shown = (await head.PostAsync(path)).Expect(HttpStatusCode.OK);
        shown.CacheControl.Should().Be("no-store");
        var rows = Rows(shown.Json!);
        rows.Select(Id).Should().BeEquivalentTo(raters.Select(rater => rater.Employee).Append(pendingId));
        var ready = rows.Single(row => Id(row) == pendingId);
        Status(ready).Should().Be("Ready");
        ready["recipient"]!.GetValue<string>().Should().Be(pendingEmail);
        ready["candidates"]!.AsArray().Select(name => name!.GetValue<string>()).Should().BeEquivalentTo(names);
        ready["expiresAt"]!.GetValue<DateTimeOffset>().Should().BeAfter(DateTimeOffset.UtcNow);
        var draft = Draft(ready);
        AssertVoluntaryAndTargeted(draft.Text, names);
        draft.Text.Should().Contain("завершите регистрацию").And.Contain("/promotion/ratings");
        var existing = Draft(rows.Single(row => Id(row) == raters[0].Employee));
        AssertVoluntaryAndTargeted(existing.Text, names);
        existing.Text.Should().NotContain("завершите регистрацию").And.NotContain("#token=");

        var repeated = Rows((await head.PostAsync(path)).Expect(HttpStatusCode.OK).Json!).Single(row => Id(row) == pendingId);
        Status(repeated).Should().Be("PreviouslyIssued");
        repeated["body"].Should().BeNull();
        repeated["version"]!.GetValue<int>().Should().Be(ready["version"]!.GetValue<int>());

        using var anonymous = scene.Host.Anonymous();
        var token = draft.Token;
        (await anonymous.PostAsync(AcceptInvitation, new { token, password = Password })).Expect(HttpStatusCode.NoContent);
        using var rater = await scene.Host.LoginAsync(pendingEmail, Password);
        var tasks = Rows((await rater.GetAsync("/api/v1/promotion/ratings/mine")).Expect(HttpStatusCode.OK).Json!);
        tasks.Should().HaveCount(2);
        var applicationId = tasks[0]["applicationId"]!.GetValue<Guid>();
        (await rater.PutAsync($"/api/v1/promotion/applications/{applicationId}/rating", scene.RatingBody(3, 3))).Expect(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Ac5_Ac10_FirstDisplayReturnsTheRatingDraftWhenRegistrationWinsTheAccountLock()
    {
        var scene = await PromotionScene.CreateAsync(manual.Host);
        var (_, pendingId, email, names) = await SubmitAssignmentsAsync(scene);
        await scene.PutInStageAsync(3);
        var userId = await scene.Host.ScalarAsync<Guid>($"SELECT id FROM users WHERE employee_id = '{pendingId}'");
        var account = await scene.Org.Admin.GetUserAsync(userId);
        var issued = (await scene.Org.Admin.PostAsync(
            $"/api/v1/users/{userId}/resend-invitation", ifMatch: account.ETag)).Expect(HttpStatusCode.OK);
        var token = Draft(issued.Json!["preparedMail"]!).Token;

        using var anonymous = scene.Host.Anonymous();
        await using var held = await RowLock.HoldAsync(scene.Host, userId);
        var accept = await RowLock.StartWaitingAsync(scene.Host, 1, () =>
            anonymous.PostAsync(AcceptInvitation, new { token, password = Password }));
        var display = await RowLock.StartWaitingAsync(scene.Host, 2, () =>
            scene.Org.TeamHead.Client.PostAsync(MessagePath(scene)));
        await held.ReleaseAsync();

        (await accept).Expect(HttpStatusCode.NoContent);
        var row = Rows((await display).Expect(HttpStatusCode.OK).Json!).Single(row => Id(row) == pendingId);
        Status(row).Should().Be("Ready");
        row["recipient"]!.GetValue<string>().Should().Be(email);
        var draft = Draft(row);
        AssertVoluntaryAndTargeted(draft.Text, names);
        draft.Text.Should().Contain("/promotion/ratings").And.NotContain("/accept-invitation").And.NotContain("#token=");
    }

    [Fact]
    public async Task Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent()
    {
        var scene = await PromotionScene.CreateAsync(manual.Host);
        var (_, pendingId, _, _) = await SubmitAssignmentsAsync(scene);
        await scene.PutInStageAsync(3);
        var head = scene.Org.TeamHead.Client;
        var path = MessagePath(scene);
        var shown = Rows((await head.PostAsync(path)).Expect(HttpStatusCode.OK).Json!);
        var current = shown.Single(row => Id(row) == pendingId);
        var stale = VersionETag.Format(current["version"]!.GetValue<int>());
        var old = Draft(current).Token;
        await manual.Host.ExecuteAsync($"UPDATE users SET link_expires_at = now() - interval '1 second' WHERE employee_id = '{pendingId}'");
        using var anonymous = scene.Host.Anonymous();
        (await anonymous.PostAsync(AcceptInvitation, new { token = old, password = Password })).Expect(HttpStatusCode.BadRequest);
        var pathToReplace = $"{path}/{pendingId}";
        await using var held = await RowLock.HoldWaveAsync(scene.Host, scene.WaveId);
        var first = await RowLock.StartWaitingAsync(scene.Host, 1, () => head.PostAsync(pathToReplace, ifMatch: stale));
        var second = await RowLock.StartWaitingAsync(scene.Host, 2, () => head.PostAsync(pathToReplace, ifMatch: stale));
        await held.ReleaseAsync();
        var results = await Task.WhenAll(first, second);

        var winner = results.Single(result => result.Status == HttpStatusCode.OK);
        winner.CacheControl.Should().Be("no-store");
        results.Single(result => result.Status != HttpStatusCode.OK).Expect(HttpStatusCode.PreconditionFailed);
        var token = Draft(winner.Json!).Token;
        (await anonymous.PostAsync(AcceptInvitation, new { token, password = Password })).Expect(HttpStatusCode.NoContent);
        (await anonymous.PostAsync(AcceptInvitation, new { token, password = Password })).Expect(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Ac11_TheHeadCanIssueAndReplaceRegistrationLinksForAssignedPrivilegedRaters()
    {
        var scene = await PromotionScene.CreateAsync(manual.Host, withSibling: true);
        var admin = scene.Org.Admin;
        var head = scene.Org.TeamHead.Client;
        var headedUnit = await admin.CreateUnitAsync(scene.Org.Department.Id);
        var adminEmployee = (await admin.CreateEmployeeAsync(scene.Org.Sibling.Id)).Id;
        var hrEmployee = (await admin.CreateEmployeeAsync(scene.Org.Sibling.Id)).Id;
        var headEmployee = (await admin.CreateEmployeeAsync(headedUnit.Id)).Id;
        var blockedEmployee = (await admin.CreateEmployeeAsync(scene.Org.Sibling.Id)).Id;
        (await admin.SetHeadAsync(headedUnit, headEmployee)).Expect(HttpStatusCode.OK);
        var privileged = new[]
        {
            (Employee: adminEmployee, Role: Scenarios.GlobalAdmin, Account: await admin.InviteUserAsync(Scenarios.GlobalAdmin, adminEmployee)),
            (Employee: hrEmployee, Role: Scenarios.Hr, Account: await admin.InviteUserAsync(Scenarios.Hr, hrEmployee)),
            (Employee: headEmployee, Role: Scenarios.User, Account: await admin.InviteUserAsync(employeeId: headEmployee)),
        };
        var blocked = await admin.InviteUserAsync(Scenarios.Hr, blockedEmployee);
        var candidate = await scene.NewCandidateAsync();
        var raters = await scene.NewRatersAsync(2, 3);
        var application = await scene.SubmitForAdmissionAsync(candidate, raters);
        var assigned = raters[..2].Select(rater => rater.Employee).Concat(privileged.Select(rater => rater.Employee)).Append(blockedEmployee);
        var assignments = assigned.Select(employeeId => new { employeeId, email = (string?)null }).ToArray();
        (await head.PutAsync(
            $"/api/v1/promotion/applications/{application.Id}/raters", new { raters = assignments }, application.ETag)).Expect(HttpStatusCode.OK);

        var path = MessagePath(scene);
        (await head.PostAsync(path)).Expect(HttpStatusCode.Conflict);
        await scene.PutInStageAsync(3);
        (await admin.PostAsync($"/api/v1/users/{blocked.Id}/block", ifMatch: (await admin.GetUserAsync(blocked.Id)).ETag)).Expect(HttpStatusCode.OK);
        foreach (var rater in privileged)
        {
            await scene.Host.ExecuteAsync($"UPDATE users SET link_expires_at = now() - interval '1 second' WHERE id = '{rater.Account.Id}'");
        }

        foreach (var caller in new[] { admin, scene.Org.Hr.Client, raters[0].Client })
        {
            (await caller.PostAsync(path)).Expect(HttpStatusCode.NotFound);
            (await caller.PostAsync($"{path}/{adminEmployee}", ifMatch: privileged[0].Account.ETag)).Expect(HttpStatusCode.NotFound);
        }

        var unrelatedHead = scene.Org.SiblingHead.Client;
        Rows((await unrelatedHead.PostAsync(path)).Expect(HttpStatusCode.OK).Json!).Should().BeEmpty();
        (await unrelatedHead.PostAsync($"{path}/{adminEmployee}", ifMatch: privileged[0].Account.ETag)).Expect(HttpStatusCode.NotFound);

        var shown = Rows((await head.PostAsync(path)).Expect(HttpStatusCode.OK).Json!);
        var unavailable = shown.Single(row => Id(row) == blockedEmployee);
        Status(unavailable).Should().Be("Unavailable");
        unavailable["body"].Should().BeNull();
        var blockedTag = (await admin.GetUserAsync(blocked.Id)).ETag;
        (await head.PostAsync($"{path}/{blockedEmployee}", ifMatch: blockedTag)).Expect(HttpStatusCode.Conflict);
        (await admin.GetUserAsync(blocked.Id)).ETag.Should().Be(blockedTag);

        using var anonymous = scene.Host.Anonymous();
        foreach (var rater in privileged)
        {
            var ready = shown.Single(row => Id(row) == rater.Employee);
            Status(ready).Should().Be("Ready", "the assigned rater must be able to register: {0}", rater.Role);
            ready["recipient"]!.GetValue<string>().Should().Be(rater.Account.Email);
            var oldToken = Draft(ready).Token;
            var current = VersionETag.Format(ready["version"]!.GetValue<int>());
            var replacePath = $"{path}/{rater.Employee}";
            (await head.PostAsync(replacePath)).Expect(HttpStatusCode.PreconditionRequired);
            var replacement = (await head.PostAsync(replacePath, ifMatch: current)).Expect(HttpStatusCode.OK);
            (await head.PostAsync(replacePath, ifMatch: current)).Expect(HttpStatusCode.PreconditionFailed);
            (await anonymous.PostAsync(AcceptInvitation, new { token = oldToken, password = Password })).Expect(HttpStatusCode.BadRequest);

            var token = Draft(replacement.Json!).Token;
            (await anonymous.PostAsync(AcceptInvitation, new { token, password = Password })).Expect(HttpStatusCode.NoContent);
            (await anonymous.PostAsync(AcceptInvitation, new { token, password = Password })).Expect(HttpStatusCode.BadRequest);
            using var registered = await scene.Host.LoginAsync(rater.Account.Email, Password);
            var me = (await registered.GetAsync("/api/v1/auth/me")).Expect(HttpStatusCode.OK);
            me.Id.Should().Be(rater.Account.Id);
            me.Json!["roles"]!.AsArray().Select(role => role!.GetValue<string>()).Should().BeEquivalentTo(Scenarios.RolesOf(rater.Role));
            var ratings = Rows((await registered.GetAsync("/api/v1/promotion/ratings/mine")).Expect(HttpStatusCode.OK).Json!);
            ratings.Select(rating => rating["applicationId"]!.GetValue<Guid>()).Should().Contain(application.Id);
        }

        (await admin.GetUnitAsync(headedUnit.Id)).Json!["headEmployeeId"]!.GetValue<Guid>().Should().Be(headEmployee);
    }

    [Fact]
    public async Task Ac1_Ac9_SmtpSendsOneCombinedMessageToTheNewRater_AndAnEvaluationOnlyMessageToExistingRaters()
    {
        var scene = await smtp.NewSceneAsync();
        using var anonymous = scene.Host.Anonymous();
        (await anonymous.GetAsync("/api/v1/mail-settings")).Expect(HttpStatusCode.OK).Json!["smtpEnabled"]!.GetValue<bool>().Should().BeTrue();
        var (raters, _, pendingEmail, names) = await SubmitAssignmentsAsync(scene);
        await scene.PutInStageAsync(3);

        var mail = (await environment.Mail.WaitForContainingAsync(pendingEmail, "/promotion/ratings")).Should().ContainSingle().Subject;
        AssertVoluntaryAndTargeted(mail.Text, names);
        mail.Screen.Should().Be("accept-invitation");
        (await environment.Mail.FindAsync(pendingEmail)).Should().ContainSingle("the new rater gets both links in one message");
        var registered = (await environment.Mail.WaitForContainingAsync(raters[0].User.Email, "/promotion/ratings")).Should().ContainSingle().Subject;
        AssertVoluntaryAndTargeted(registered.Text, names);
        registered.Text.Should().NotContain("завершите регистрацию").And.NotContain("#token=");
        (await scene.Org.TeamHead.Client.PostAsync(MessagePath(scene))).Expect(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Ac10_TheCommissionFindsReviewAndFeedbackInTheSystem_WithFeedbackRestrictedToResponsibleRoles()
    {
        var scene = await PromotionScene.CreateAsync(manual.Host);
        var chair = scene.Org.TeamHead;
        var member = await scene.NewCandidateAsync();
        (await PromotionScene.SaveCommissionAsync(scene.Org.Hr.Client, scene.Org.Team.Id, [chair.Employee, member.Employee], chair.Employee))
            .Expect(HttpStatusCode.OK);
        var candidate = await scene.NewCandidateAsync();
        var raters = await scene.NewRatersAsync(3, 2);
        var application = await scene.SubmitForAdmissionAsync(candidate, raters);
        await scene.PutInStageAsync(3);
        await scene.RateAsync(raters, application.Id, 4, 4);
        await scene.PutInStageAsync(5);

        var work = Rows((await member.Client.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!);
        work.Should().ContainSingle();
        work[0]["applicationsForReview"]!.GetValue<int>().Should().Be(1);
        var reviewRoute = $"/api/v1/promotion/applications/{application.Id}/review";
        var review = (await chair.Client.GetAsync(reviewRoute)).Expect(HttpStatusCode.OK);
        (await chair.Client.PutAsync(reviewRoute, scene.ReviewBody(4, 4, "Meets"), review.ETag)).Expect(HttpStatusCode.OK);
        await scene.PutInStageAsync(6);

        var rankingRoute = $"/api/v1/promotion/waves/{scene.WaveId}/units/{scene.Org.Team.Id}/ranking";
        var feedback = Rows((await chair.Client.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!);
        feedback.Should().ContainSingle();
        feedback[0]["feedbackMissing"]!.GetValue<int>().Should().Be(1);
        Rows((await member.Client.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!).Should().BeEmpty();
        Rows((await member.Client.GetAsync(rankingRoute)).Expect(HttpStatusCode.OK).Json!).Single()["feedbackReceived"].Should().BeNull();
        Rows((await chair.Client.GetAsync(rankingRoute)).Expect(HttpStatusCode.OK).Json!).Single()["feedbackReceived"]!.GetValue<bool>().Should().BeFalse();
        var published = (await scene.GetApplicationAsync(candidate.Client, application.Id)).Expect(HttpStatusCode.OK);
        (await candidate.Client.PostAsync($"/api/v1/promotion/applications/{application.Id}/feedback", ifMatch: published.ETag)).Expect(HttpStatusCode.OK);
        Rows((await chair.Client.GetAsync(rankingRoute)).Expect(HttpStatusCode.OK).Json!).Single()["feedbackReceived"]!.GetValue<bool>().Should().BeTrue();
        Rows((await chair.Client.GetAsync(CommissionSessions)).Expect(HttpStatusCode.OK).Json!["items"]!).Should().BeEmpty();
    }

    private static async Task<(Member[] Raters, Guid PendingId, string Email, string[] Names)> SubmitAssignmentsAsync(PromotionScene scene)
    {
        var raters = await scene.NewRatersAsync(3, 2);
        var kept = raters[..^1];
        var pendingId = (await scene.Org.Admin.CreateEmployeeAsync(scene.Org.Sibling.Id)).Id;
        var email = $"{Scenarios.Unique("rating-draft")}@test.local";
        var names = new List<string>();
        for (var index = 0; index < 2; index++)
        {
            var candidate = await scene.NewCandidateAsync();
            var person = await scene.Org.Admin.GetEmployeeAsync(candidate.Employee);
            names.Add(person.Json!["fullName"]!.GetValue<string>());
            var application = await scene.SubmitForAdmissionAsync(candidate, raters);
            var assignments = kept.Select(rater => new { employeeId = rater.Employee, email = (string?)null })
                .Append(new { employeeId = pendingId, email = (string?)email }).ToArray();
            (await scene.Org.TeamHead.Client.PutAsync(
                $"/api/v1/promotion/applications/{application.Id}/raters", new { raters = assignments }, application.ETag)).Expect(HttpStatusCode.OK);
        }

        return (kept, pendingId, email, [.. names]);
    }

    private static string MessagePath(PromotionScene scene) => $"/api/v1/promotion/waves/{scene.WaveId}/head/rater-messages";
    private static JsonNode[] Rows(JsonNode data) => [.. data.AsArray().Select(row => row!)];
    private static Guid Id(JsonNode row) => row["employeeId"]!.GetValue<Guid>();
    private static string Status(JsonNode row) => row["status"]!.GetValue<string>();
    private static CapturedMail Draft(JsonNode row) => new(row["subject"]!.GetValue<string>(), row["body"]!.GetValue<string>());

    private static void AssertVoluntaryAndTargeted(string text, IEnumerable<string> names)
    {
        text.Should().Contain("Будем рады, если вы примете участие").And.Contain("Кандидаты, которых предлагаем оценить");
        foreach (var name in names)
        {
            text.Should().Contain(name);
        }
    }
}
