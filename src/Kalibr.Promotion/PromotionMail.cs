using System.Diagnostics;
using System.Globalization;
using Kalibr.CareerFramework;
using Kalibr.OrgStructure;
using Kalibr.Platform;
using Kalibr.UserManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kalibr.Promotion;

/// <summary>
/// The promotion letters: who is now expected to act when a wave is announced or a stage starts, and the letter that tells them, with a link built
/// from the configured public address. A rater on the exclusion list is not invited to the system. Call it only after the change has committed and released its locks: it reads the state after the change and
/// queues the letters, so the change never waits on the mail server. The letters name no rater and carry no rating.
/// </summary>
internal sealed class PromotionMail(
    AppDbContext context,
    IEmployeeDirectory employees,
    IUserDirectory users,
    ICareerModel career,
    CommissionReader commissions,
    RatingRecipients ratingRecipients,
    ICurrentActor actor,
    IOptions<AppOptions> app,
    PromotionMailQueue queue)
{
    private const string AnnouncedKind = "PromotionWaveAnnounced";
    private const string OpenedKind = "PromotionApplicationsOpened";
    private const string FormalStartedKind = "PromotionFormalCheckStarted";
    private const string FormalPassedKind = "PromotionFormalCheckPassed";
    private const string FormalRejectedKind = "PromotionFormalCheckRejected";
    private const string RatingStartedKind = "PromotionRatingStarted";
    private const string RatingReminderKind = "PromotionRatingReminder";
    private const string ReviewArrivedKind = "PromotionReviewArrived";
    private const string NoChairKind = "PromotionCommissionNoChair";
    private const string ResultsKind = "PromotionResultsPublished";
    private const string NoDecisionKind = "PromotionNoDecision";
    private const string FeedbackMissingKind = "PromotionFeedbackMissing";
    private const string Subject = "Карьерные переходы в системе «Калибр»";
    public const string RatingRegistrationSubject = "Регистрация и круговая оценка в системе «Калибр»";
    public const string RatingSubject = "Круговая оценка в системе «Калибр»";
    private const string DateFormat = "dd.MM.yyyy";
    private const string SignInLine = "Если вы ещё не вошли в систему, сначала откроется страница входа, а после входа —";
    private const string AutomaticLine = "Это автоматическое письмо, отвечать на него не нужно.";
    private const string ApplicationTarget = "эта заявка";
    private const string WaveTarget = "эта карьерная сессия";
    private const string CommissionTarget = "страница комиссии";
    private const string CommissionsTarget = "экран «Комиссии»";

    private static readonly ApplicationStatus[] ResultStatuses = [ApplicationStatus.Decided, ApplicationStatus.NoDecision];

    /// <summary>
    /// Tells the working employees of the units of a wave that it is announced and when applications are taken.
    /// </summary>
    /// <param name="wave">The wave as committed.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task WaveAnnouncedAsync(PromotionWave wave, CancellationToken cancellationToken) =>
        Enqueue(
            await EmployeeAccountsOfUnitsAsync(wave, cancellationToken),
            AnnouncedKind,
            Compose(
                $"объявлена карьерная сессия. Заявки на карьерный переход принимаются с {Day(wave.StartsOn)} по {Day(wave.EndsOn[0])}.",
                "Посмотреть карьерную сессию:",
                Link("promotion"),
                "раздел «Карьерные переходы»"));

    /// <summary>
    /// Tells the working employees of the units of a wave that applications are open.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task ApplicationsOpenedAsync(PromotionWave wave, CancellationToken cancellationToken) =>
        Enqueue(
            await EmployeeAccountsOfUnitsAsync(wave, cancellationToken),
            OpenedKind,
            Compose(
                $"начался приём заявок на карьерный переход, подать заявку можно до {Day(wave.EndsOn[0])}.",
                "Подать заявку:",
                Link($"promotion/apply/{wave.Id}"),
                "форма заявки"));

    /// <summary>
    /// Tells each responsible HR how many filed applications of their units wait for the formal check, which the dates they enter settle.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task FormalCheckStartedAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        var counts = await UnitCountsAsync(wave.Id, ApplicationStatus.Submitted, cancellationToken);
        var names = await employees.FindUnitsAsync([.. counts.Keys], cancellationToken);
        foreach (var (hrId, unitIds) in await HrOfUnitsAsync([.. counts.Keys], cancellationToken))
        {
            var lines = unitIds.OrderBy(unitId => names[unitId].Name, TextCollation.Comparer).Select(unitId => $"— «{names[unitId].Name}»: {counts[unitId]}");
            Enqueue(
                [hrId],
                FormalStartedKind,
                Compose(
                    $"начался этап «Формальная проверка». Заявки ждут проверки; если ещё не внесли дату приёма на работу или последнего перехода, внесите её. Заявки по подразделениям:\n{string.Join('\n', lines)}",
                    "Открыть карьерную сессию:",
                    Link($"promotion/waves/{wave.Id}"),
                    WaveTarget));
        }
    }

    /// <summary>
    /// Tells each candidate the result of the formal check, and invites the raters of the admitted applications to rate.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task FormalCheckFinishedAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        await TellCandidatesAsync(wave, [ApplicationStatus.Admitted], FormalPassedKind, "ваша заявка на карьерный переход прошла формальную проверку.", cancellationToken);
        var rejected = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == wave.Id && application.Status == ApplicationStatus.FormalRejected)
            .ToListAsync(cancellationToken);
        var accounts = await users.FindByEmployeeIdsAsync([.. rejected.Select(application => application.EmployeeId)], cancellationToken);
        foreach (var application in rejected.Where(application => accounts.ContainsKey(application.EmployeeId)))
        {
            Enqueue(
                [accounts[application.EmployeeId].Id],
                FormalRejectedKind,
                Compose(
                    $"ваша заявка на карьерный переход отклонена по формальным признакам: {string.Join("; ", application.FormalFailures.Select(FailureText))}.",
                    "Открыть заявку:",
                    Link($"promotion/applications/{application.Id}"),
                    ApplicationTarget));
        }

        await InviteAndAskRatersAsync(wave, cancellationToken);
    }

    /// <summary>
    /// Sends one invitation naming every assigned candidate. For a newly created account it includes the first registration link. For a pending
    /// account the rater keeps the registration link from their previous invitation.
    /// </summary>
    private async Task InviteAndAskRatersAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        var ratingsLink = Link("promotion/ratings");
        var created = await ratingRecipients.ProvisionAsync(wave, cancellationToken, smtpRatingLink: ratingsLink);
        var raters = await ratingRecipients.ReadAsync(wave.Id, [], cancellationToken);
        foreach (var rater in raters.Where(rater => rater.Account is not null && !created.Contains(rater.Employee.Id)))
        {
            var account = rater.Account!;
            var invitation = RatingInvitationText(wave, rater.Candidates);
            if (!account.IsRegistered)
            {
                invitation += "\n\nЕсли вы ещё не завершили регистрацию, задайте пароль по ссылке из предыдущего приглашения. Если письма нет или ссылка не открывается, попросите администратора отправить приглашение повторно.";
            }

            Enqueue(
                [account.Id],
                RatingStartedKind,
                Letter(invitation, "Открыть список кандидатов:", ratingsLink, "список кандидатов"),
                toInvited: !account.IsRegistered,
                subject: account.IsRegistered ? RatingSubject : RatingRegistrationSubject);
        }
    }

    public static string RatingInvitationText(PromotionWave wave, IReadOnlyList<string> candidates) => $"""
        Будем рады, если вы примете участие в круговой оценке кандидатов на карьерный переход. Оценку можно оставить до {Day(wave.EndsOn[PromotionStage.Rating - 1])}.

        Кандидаты, которых предлагаем оценить:
        {string.Join('\n', candidates.Select(name => $"— {name}"))}
        """;

    /// <summary>
    /// Reminds each rater who has not yet answered about a candidate that the rating stage is about to end.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task RatingReminderAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        var candidates = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == wave.Id && application.Status == ApplicationStatus.Admitted)
            .ToDictionaryAsync(application => application.Id, application => application.EmployeeId, cancellationToken);
        var admittedIds = candidates.Keys.ToArray();
        var asked = await context.Set<PromotionRater>()
            .AsNoTracking()
            .Where(rater => admittedIds.Contains(rater.ApplicationId))
            .Select(rater => new { rater.ApplicationId, rater.EmployeeId })
            .ToListAsync(cancellationToken);
        var answered = (await context.Set<PromotionRaterScore>()
                .AsNoTracking()
                .Where(answer => admittedIds.Contains(answer.ApplicationId))
                .Select(answer => new { answer.ApplicationId, answer.EmployeeId })
                .Distinct()
                .ToListAsync(cancellationToken))
            .ToHashSet();
        var pending = asked.Where(pair => !answered.Contains(pair))
            .GroupBy(pair => pair.EmployeeId)
            .ToDictionary(group => group.Key, group => group.Select(pair => candidates[pair.ApplicationId]).Distinct().ToArray());
        var accounts = await users.FindByEmployeeIdsAsync([.. pending.Keys], cancellationToken);
        var people = await employees.FindManyAsync([.. pending.Values.SelectMany(ids => ids).Distinct()], cancellationToken);
        foreach (var (employeeId, candidateIds) in pending.Where(pair => accounts.ContainsKey(pair.Key)))
        {
            var names = candidateIds.Where(people.ContainsKey).Select(id => people[id].FullName).Order(TextCollation.Comparer);
            Enqueue(
                [accounts[employeeId].Id],
                RatingReminderKind,
                Letter(
                    $"До конца этапа «Круговая оценка» ({Day(wave.EndsOn[2])}) осталось меньше двух суток. Будем рады, если вы захотите оставить оценку.\n\nКандидаты, которых предлагаем оценить:\n{string.Join('\n', names.Select(name => $"— {name}"))}",
                    "Открыть список кандидатов:",
                    Link("promotion/ratings"),
                    "список кандидатов"));
        }
    }

    /// <summary>
    /// Tells the members of each commission that applications have reached it, in one letter for all that arrived since the last.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="arrivals">The number of applications that arrived, by the unit whose commission reviews them.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task ReviewArrivedAsync(PromotionWave wave, IReadOnlyDictionary<Guid, int> arrivals, CancellationToken cancellationToken)
    {
        var rosters = await commissions.ReadAsync([.. arrivals.Keys], cancellationToken);
        foreach (var roster in rosters.Values)
        {
            Enqueue(
                await AccountsAsync(roster.Members.Where(member => member.IsActing).Select(member => member.EmployeeId), cancellationToken),
                ReviewArrivedKind,
                ReviewArrivedBody(wave.Id, roster.UnitId, roster.UnitName, arrivals[roster.UnitId]));
        }
    }

    /// <summary>
    /// Tells the members just added to a commission of the applications that are under its review already, as they were told of those that arrived.
    /// </summary>
    /// <param name="unitId">The unit.</param>
    /// <param name="unitName">The unit name.</param>
    /// <param name="employeeIds">The employees added to the commission.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task MembersAddedAsync(Guid unitId, string unitName, IReadOnlyCollection<Guid> employeeIds, CancellationToken cancellationToken)
    {
        var underReview = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.OrgUnitId == unitId
                && application.Status == ApplicationStatus.UnderReview
                && context.Set<PromotionWave>().Any(wave => wave.Id == application.WaveId && wave.ProcessedStage < PromotionWave.StageCount))
            .GroupBy(application => application.WaveId)
            .Select(group => new { WaveId = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);
        if (underReview.Count == 0)
        {
            return;
        }

        var accounts = await AccountsAsync(employeeIds, cancellationToken);
        foreach (var wave in underReview)
        {
            Enqueue(accounts, ReviewArrivedKind, ReviewArrivedBody(wave.WaveId, unitId, unitName, wave.Count));
        }
    }

    /// <summary>
    /// Tells the responsible HR of each unit that its commission has no chair, so that applications of the wave do not reach review; where the unit and the
    /// units above it have no responsible HR, the global administrators are told instead.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="held">The number of applications held, by unit; empty when there are none.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task NoChairAsync(PromotionWave wave, IReadOnlyDictionary<Guid, int> held, CancellationToken cancellationToken)
    {
        if (held.Count == 0)
        {
            return;
        }

        var units = await employees.FindUnitsAsync([.. held.Keys], cancellationToken);
        var responsible = await career.ResponsibleHrAsync([.. held.Keys], cancellationToken);
        var administrators = responsible.Count < held.Count ? await users.FindActiveAdministratorIdsAsync(cancellationToken) : [];
        foreach (var (unitId, count) in held.OrderBy(pair => units[pair.Key].Name, TextCollation.Comparer).ThenBy(pair => pair.Key))
        {
            Enqueue(
                responsible.TryGetValue(unitId, out var hr) ? [hr.UserId] : administrators,
                NoChairKind,
                Compose(
                    $"у комиссии подразделения «{units[unitId].Name}» нет председателя, поэтому заявки карьерной сессии с {Day(wave.StartsOn)} по {Day(wave.EndsOn[^1])} ({count}) не поступают на рассмотрение. Назначьте председателя.",
                    "Открыть комиссию подразделения:",
                    Link($"promotion/commissions?unit={unitId}"),
                    CommissionsTarget));
        }
    }

    private string ReviewArrivedBody(Guid waveId, Guid unitId, string unitName, int count) => Compose(
        $"на рассмотрение комиссии поступили заявки на карьерный переход по подразделению «{unitName}»: {count}.",
        "Открыть страницу комиссии:",
        Link($"promotion/commission/{waveId}/{unitId}"),
        CommissionTarget);

    /// <summary>
    /// Publishes the results as the commission stage ends: asks each candidate whose application reached a result to open it and mark the feedback once they
    /// have received it, and tells each responsible HR which applications of their units were left without a decision.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task ResultsPublishedAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        await TellCandidatesAsync(wave, ResultStatuses, ResultsKind, "результаты рассмотрения вашей заявки на карьерный переход опубликованы. Когда получите обратную связь по заявке, отметьте это в системе.", cancellationToken);
        var undecided = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == wave.Id && application.Status == ApplicationStatus.NoDecision)
            .ToListAsync(cancellationToken);
        var namesOfCandidates = await NamesByUnitAsync(undecided, cancellationToken);
        var units = await employees.FindUnitsAsync([.. namesOfCandidates.Keys], cancellationToken);
        foreach (var (hrId, unitIds) in await HrOfUnitsAsync([.. namesOfCandidates.Keys], cancellationToken))
        {
            var lines = unitIds.OrderBy(unitId => units[unitId].Name, TextCollation.Comparer).Select(unitId => $"— «{units[unitId].Name}»: {string.Join(", ", namesOfCandidates[unitId])}");
            Enqueue(
                [hrId],
                NoDecisionKind,
                Compose(
                    $"этап «Рассмотрение комиссией» закончился, по заявкам не принято решение:\n{string.Join('\n', lines)}",
                    "Открыть карьерную сессию:",
                    Link($"promotion/waves/{wave.Id}"),
                    WaveTarget));
        }
    }

    /// <summary>
    /// Tells the responsible HR, the chair and the head of each unit which candidates did not mark that they received the feedback.
    /// </summary>
    /// <param name="wave">The wave.</param>
    /// <param name="cancellationToken">Cancels the lookups.</param>
    public async Task FeedbackFinishedAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        var missing = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == wave.Id && ResultStatuses.Contains(application.Status) && application.FeedbackReceivedAt == null)
            .ToListAsync(cancellationToken);
        var namesOfCandidates = await NamesByUnitAsync(missing, cancellationToken);
        var rosters = await commissions.ReadAsync([.. namesOfCandidates.Keys], cancellationToken);
        foreach (var roster in rosters.Values)
        {
            var recipients = (await AccountsAsync(
                    new Guid?[] { roster.ChairEmployeeId, roster.Members.FirstOrDefault(member => member.IsHead)?.EmployeeId }.OfType<Guid>(),
                    cancellationToken))
                .Concat(roster.ResponsibleHrUserId is { } hrId ? [hrId] : []);
            Enqueue(
                recipients,
                FeedbackMissingKind,
                Compose(
                    $"этап «Обратная связь» закончился. Не отметили получение обратной связи по подразделению «{roster.UnitName}»: {string.Join(", ", namesOfCandidates[roster.UnitId])}.",
                    "Открыть страницу комиссии:",
                    Link($"promotion/commission/{wave.Id}/{roster.UnitId}"),
                    CommissionTarget));
        }
    }

    private static string FailureText(FormalFailure failure) => failure switch
    {
        FormalFailure.MissingDate => "не внесена дата приёма на работу или последнего перехода",
        FormalFailure.IntervalNotPassed => "не прошёл минимальный интервал между карьерными переходами",
        FormalFailure.EducationBelowRequired => "образование ниже требуемого для уровня",
        _ => throw new UnreachableException($"No letter names the failure {failure}."),
    };

    private static string Compose(string what, string openLine, string link, string target) => Letter($"Что ждёт вас: {what}", openLine, link, target);

    private static string Letter(string what, string openLine, string link, string target) => $"""
        Здравствуйте!

        {what}

        {openLine}
        {link}

        {SignInLine} {target}.

        {AutomaticLine}
        """;

    private static string Day(DateOnly day) => day.ToString(DateFormat, CultureInfo.InvariantCulture);

    private string Link(string route) => $"{app.Value.PublicBaseUrl.AbsoluteUri.TrimEnd('/')}/{route}";

    private void Enqueue(IEnumerable<Guid> recipientIds, string kind, string body, bool toInvited = false, string subject = Subject)
    {
        var recipients = recipientIds.Distinct().ToList();
        if (recipients.Count > 0)
        {
            queue.Enqueue(new PromotionMailQueue.Letter(recipients, kind, subject, body, actor.UserId?.ToString(), actor.Role, actor.RequestId, toInvited));
        }
    }

    private async Task<List<Guid>> AccountsAsync(IEnumerable<Guid> employeeIds, CancellationToken cancellationToken) =>
        [.. (await users.FindByEmployeeIdsAsync([.. employeeIds.Distinct()], cancellationToken)).Values.Select(account => account.Id)];

    private async Task<List<Guid>> EmployeeAccountsOfUnitsAsync(PromotionWave wave, CancellationToken cancellationToken)
    {
        var unitIds = await context.Set<PromotionWaveUnit>().AsNoTracking().Where(member => member.WaveId == wave.Id).Select(member => member.OrgUnitId).ToListAsync(cancellationToken);
        return await AccountsAsync(await employees.FindWorkingInUnitsAsync(unitIds, cancellationToken), cancellationToken);
    }

    private async Task TellCandidatesAsync(
        PromotionWave wave,
        IReadOnlyCollection<ApplicationStatus> statuses,
        string kind,
        string what,
        CancellationToken cancellationToken)
    {
        var applications = await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == wave.Id && statuses.Contains(application.Status))
            .ToListAsync(cancellationToken);
        var accounts = await users.FindByEmployeeIdsAsync([.. applications.Select(application => application.EmployeeId)], cancellationToken);
        foreach (var application in applications.Where(application => accounts.ContainsKey(application.EmployeeId)))
        {
            Enqueue([accounts[application.EmployeeId].Id], kind, Compose(what, "Открыть заявку:", Link($"promotion/applications/{application.Id}"), ApplicationTarget));
        }
    }

    private async Task<Dictionary<Guid, int>> UnitCountsAsync(Guid waveId, ApplicationStatus status, CancellationToken cancellationToken) =>
        await context.Set<PromotionApplication>()
            .AsNoTracking()
            .Where(application => application.WaveId == waveId && application.Status == status)
            .GroupBy(application => application.OrgUnitId)
            .Select(group => new { UnitId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(group => group.UnitId, group => group.Count, cancellationToken);

    private async Task<Dictionary<Guid, List<string>>> NamesByUnitAsync(IReadOnlyCollection<PromotionApplication> applications, CancellationToken cancellationToken)
    {
        var people = await employees.FindManyAsync([.. applications.Select(application => application.EmployeeId).Distinct()], cancellationToken);
        return applications
            .GroupBy(application => application.OrgUnitId)
            .ToDictionary(
                group => group.Key,
                group => group.Select(application => people[application.EmployeeId].FullName).Order(TextCollation.Comparer).ToList());
    }

    private async Task<IEnumerable<(Guid HrId, List<Guid> UnitIds)>> HrOfUnitsAsync(IReadOnlyCollection<Guid> unitIds, CancellationToken cancellationToken) =>
        (await career.ResponsibleHrAsync(unitIds, cancellationToken))
            .GroupBy(pair => pair.Value.UserId, pair => pair.Key)
            .Select(group => (group.Key, group.ToList()));
}
