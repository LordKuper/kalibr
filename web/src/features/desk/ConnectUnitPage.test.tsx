import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deskQueryKey, queryClient } from "../../api/queryClient";
import { deferred, fakeApi, problem } from "../../test/fakeApi";
import {
  dialogOf,
  findConfirmation,
  finishClosing,
  finishOpening,
  MAIL_LOSS,
  renderGuardedRoutes,
} from "../../test/guardedRoutes";
import { LONG_FLOW_TIMEOUT } from "../../test/timeouts";
import { ConnectUnitPage } from "./ConnectUnitPage";

const SETUP_ROUTE = "GET /api/v1/career/org-units/u1/setup";
const CREATE_ROUTE = "POST /api/v1/users";
const RESEND_ROUTE = "POST /api/v1/users/acc-head/resend-invitation";
const MAIL_SETTINGS = "GET /api/v1/mail-settings";
const CREATE_LABEL = "Создать и отправить приглашение";
const LOADING_DELIVERY = "Уточняем режим доставки…";
const SENDING_TEXT =
  "Пока идёт отправка письма, выбор подразделения и повторная отправка в других строках недоступны.";
const UNIT_NAME = "Команда";
const HEAD = { id: "e-head", fullName: "Иванов Иван Иванович" };
const HR = {
  employeeId: "e-hr",
  name: "Петрова Анна Сергеевна",
  orgUnitId: "u1",
  orgUnitName: UNIT_NAME,
};
const NO_ACCOUNT = { id: null, email: null, state: "None", version: null };
const INVITED_HEAD_ACCOUNT = {
  id: "acc-head",
  email: "head@test.local",
  state: "Invited",
  version: 2,
};

/** The part of the setup answer that differs between the arrangements of the tests. */
type SetupRows = Record<string, unknown>;

const BOTH_PRESENT: SetupRows = {
  head: HEAD,
  headAccount: NO_ACCOUNT,
  hr: { ...HR, account: NO_ACCOUNT },
  rows: [
    { row: "Head", status: "Ready" },
    { row: "HeadAccount", status: "Missing" },
    { row: "Hr", status: "Ready" },
    { row: "HrAccount", status: "Missing" },
    { row: "Positions", status: "Ready" },
  ],
};
const WITHOUT_HEAD: SetupRows = {
  ...BOTH_PRESENT,
  head: null,
  headAccount: null,
  rows: [
    { row: "Head", status: "Missing" },
    { row: "HeadAccount", status: "Waiting" },
    { row: "Hr", status: "Ready" },
    { row: "HrAccount", status: "Missing" },
    { row: "Positions", status: "Ready" },
  ],
};
const WITHOUT_HR: SetupRows = {
  ...BOTH_PRESENT,
  hr: null,
  rows: [
    { row: "Head", status: "Ready" },
    { row: "HeadAccount", status: "Missing" },
    { row: "Hr", status: "Missing" },
    { row: "HrAccount", status: "Waiting" },
    { row: "Positions", status: "Ready" },
  ],
};
const NEW_HEAD = { id: "e-head-new", fullName: "Сидоров Пётр Иванович" };
const NEW_HR = { ...HR, employeeId: "e-hr-new", name: "Кузнецова Анна" };

function refreshSetup(reply: () => Response | Promise<Response>) {
  fakeApi.on(SETUP_ROUTE, reply);
  return act(() => queryClient.invalidateQueries({ queryKey: deskQueryKey }));
}

function setupOf(rows: SetupRows) {
  return {
    unit: [{ id: "u1", name: UNIT_NAME }],
    employees: 3,
    positions: { own: [], inherited: [] },
    ...rows,
  };
}

function serve(rows: SetupRows = BOTH_PRESENT) {
  fakeApi.on("GET /api/v1/auth/me", () =>
    Response.json({ id: "a", email: "a@test.local", roles: ["GlobalAdmin"] }),
  );
  fakeApi.on("GET /api/v1/org-units/tree", () => Response.json([]));
  fakeApi.on(SETUP_ROUTE, () => Response.json(setupOf(rows)));
  fakeApi.on(CREATE_ROUTE, () =>
    Response.json({ id: "created", mailSent: true }),
  );
}

function renderUnitRoute() {
  return renderGuardedRoutes(
    [{ path: "/desk/connect-unit/:unitId", element: <ConnectUnitPage /> }],
    ["/desk/connect-unit/u1"],
  );
}

function renderPage() {
  renderUnitRoute();
  return userEvent.setup();
}

const HEAD_ACCOUNT_ROW = 0;
const HR_ACCOUNT_ROW = 1;

/** Opens the dialog of the account row at the given place among the rows that offer to create an account, in the order of the page. */
async function openAccountDialog(
  user: ReturnType<typeof userEvent.setup>,
  place: number,
) {
  const buttons = await screen.findAllByRole("button", { name: CREATE_LABEL });
  expect(buttons).toHaveLength(2);
  await user.click(buttons[place] as HTMLElement);
}

async function createdBody() {
  await waitFor(() => expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1));
  return fakeApi.calls(CREATE_ROUTE)[0]?.json();
}

beforeEach(() => {
  queryClient.clear();
  fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: true }));
});

describe("the manual invitation survives a temporary setup refresh failure and respects loss of access (AC-3, AC-5)", () => {
  const defaults = queryClient.getDefaultOptions();
  const prepareLabel = "Создать и подготовить приглашение";
  const messageLabel = "Текст сообщения";
  const positionsAction = "Изменить перечень";
  const loadFailure = "Не удалось загрузить подразделение";
  const mail = {
    recipient: INVITED_HEAD_ACCOUNT.email,
    subject: "Приглашение",
    body: "https://kalibr.test/accept-invitation#token=test-only",
    expiresAt: "2099-12-01T10:00:00Z",
  };

  beforeEach(() => {
    serve();
    fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: false }));
    queryClient.setDefaultOptions({
      ...defaults,
      queries: { ...defaults.queries, retryDelay: 0 },
    });
  });
  afterEach(() => queryClient.setDefaultOptions(defaults));

  async function createWithRefresh(
    refresh: () => Response | Promise<Response>,
    place = HEAD_ACCOUNT_ROW,
  ) {
    fakeApi.on(CREATE_ROUTE, () => {
      fakeApi.on(SETUP_ROUTE, refresh);
      return Response.json({ ...INVITED_HEAD_ACCOUNT, preparedMail: mail });
    });
    const user = renderPage();
    const buttons = await screen.findAllByRole("button", {
      name: prepareLabel,
    });
    await user.click(buttons[place] as HTMLElement);
    await user.type(await screen.findByLabelText("E-mail"), mail.recipient);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: prepareLabel,
      }),
    );
    return user;
  }

  it("keeps the invitation copyable and suspends the stale actions when the post-create setup refresh returns 500", async () => {
    const user = await createWithRefresh(() => problem(500));

    expect(await screen.findByText(/ошибки сервиса/)).toBeVisible();
    expect(screen.getByLabelText(messageLabel)).toHaveValue(mail.body);
    expect(
      screen.getByText("Не удалось обновить данные подразделения"),
    ).toBeVisible();
    expect(screen.getByText(HEAD.fullName)).toBeVisible();
    expect(screen.queryByRole("button", { name: positionsAction })).toBeNull();
    expect(screen.queryByRole("button", { name: prepareLabel })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Копировать текст" }));
    expect(await navigator.clipboard.readText()).toBe(mail.body);
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);
  });

  it("waits for the first invitation to be handled before issuing another (AC-3, AC-5)", async () => {
    const pending = deferred<Response>();
    const replacementMail = {
      ...mail,
      recipient: "replacement@test.local",
      body: "https://kalibr.test/accept-invitation#token=replacement",
    };
    fakeApi.on(CREATE_ROUTE, () => pending.promise);
    const user = renderPage();
    const openHeadForm = async () => {
      const buttons = await screen.findAllByRole("button", {
        name: prepareLabel,
      });
      await user.click(buttons[HEAD_ACCOUNT_ROW] as HTMLElement);
      return within(await screen.findByRole("dialog"));
    };

    const original = await openHeadForm();
    await user.type(original.getByLabelText("E-mail"), mail.recipient);
    await user.click(original.getByRole("button", { name: prepareLabel }));
    expect(await createdBody()).toMatchObject({ employeeId: HEAD.id });

    fakeApi.on(CREATE_ROUTE, () =>
      Response.json({ id: "replacement", preparedMail: replacementMail }),
    );
    await refreshSetup(() =>
      Response.json(setupOf({ ...BOTH_PRESENT, head: NEW_HEAD })),
    );
    expect(await screen.findByText(NEW_HEAD.fullName)).toBeVisible();
    expect(original.getByLabelText("E-mail")).toHaveValue(mail.recipient);
    const pendingSubmit = original.getByRole("button", {
      name: new RegExp(prepareLabel),
    });
    expect(pendingSubmit).toBeDisabled();
    await user.click(pendingSubmit);
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);

    await act(async () => {
      pending.resolve(
        Response.json({ ...INVITED_HEAD_ACCOUNT, preparedMail: mail }),
      );
    });
    const firstMessage = await screen.findByLabelText(messageLabel);
    expect(firstMessage).toHaveValue(mail.body);
    const invitation = within(dialogOf(firstMessage));
    await user.click(
      invitation.getByRole("button", { name: "Копировать текст" }),
    );
    expect(await navigator.clipboard.readText()).toBe(mail.body);
    await user.click(invitation.getByText("Закрыть", { exact: true }));
    const confirmClose = await waitFor(() => {
      if (!screen.queryByLabelText(messageLabel)) return null;
      return screen.getByRole("button", { name: "Перейти без сохранения" });
    });
    if (confirmClose) await user.click(confirmClose);
    await waitFor(() =>
      expect(screen.queryByLabelText(messageLabel)).toBeNull(),
    );

    const replacement = await openHeadForm();
    expect(replacement.getByLabelText("E-mail")).toHaveValue("");
    await user.type(
      replacement.getByLabelText("E-mail"),
      replacementMail.recipient,
    );
    await user.click(replacement.getByRole("button", { name: prepareLabel }));
    expect(await screen.findByLabelText(messageLabel)).toHaveValue(
      replacementMail.body,
    );
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(2);
    expect(await fakeApi.calls(CREATE_ROUTE)[1]?.json()).toMatchObject({
      email: replacementMail.recipient,
      employeeId: NEW_HEAD.id,
    });
  });

  it("holds a resend until the expired creation result is closed (AC-3, AC-5)", async () => {
    serve({ ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT });
    const pending = deferred<Response>();
    fakeApi.on(CREATE_ROUTE, () => pending.promise);
    fakeApi.on(RESEND_ROUTE, () =>
      Response.json({ ...INVITED_HEAD_ACCOUNT, preparedMail: mail }),
    );
    const user = renderPage();
    await user.click(await screen.findByRole("button", { name: prepareLabel }));
    const form = within(await screen.findByRole("dialog"));
    const hrEmail = "hr@test.local";
    await user.type(form.getByLabelText("E-mail"), hrEmail);
    await user.click(form.getByRole("button", { name: prepareLabel }));
    expect(await createdBody()).toMatchObject({
      email: hrEmail,
      employeeId: HR.employeeId,
    });

    await refreshSetup(() =>
      Response.json(
        setupOf({ ...WITHOUT_HR, headAccount: INVITED_HEAD_ACCOUNT }),
      ),
    );
    expect(form.getByLabelText("E-mail")).toHaveValue(hrEmail);
    expect(
      form.getByRole("button", { name: new RegExp(prepareLabel) }),
    ).toBeDisabled();
    const resend = screen.getByRole("button", { name: "Создать приглашение" });
    expect(resend).toBeDisabled();
    await user.click(resend);
    expect(screen.queryByText("Создать новое приглашение?")).toBeNull();
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    await act(async () => {
      pending.resolve(
        Response.json({
          id: "created-hr",
          preparedMail: {
            ...mail,
            recipient: hrEmail,
            expiresAt: "2000-01-01T00:00:00Z",
          },
        }),
      );
    });
    const expired = await screen.findByText("Ссылка истекла");
    expect(resend).toBeDisabled();
    await user.click(within(dialogOf(expired)).getByText("Закрыть"));
    await waitFor(() => expect(resend).toBeEnabled());

    await user.click(resend);
    const confirm = await findConfirmation("Создать новое приглашение?");
    await user.click(
      within(confirm).getByRole("button", { name: "Создать ссылку" }),
    );
    expect(await screen.findByLabelText(messageLabel)).toHaveValue(mail.body);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(1);
    expect(fakeApi.calls(RESEND_ROUTE)[0]?.headers.get("If-Match")).toBe(
      `"${INVITED_HEAD_ACCOUNT.version}"`,
    );
  });

  it("asks before a deferred close discards the original dialog's prepared mail (AC-3, AC-5)", async () => {
    const pending = deferred<Response>();
    fakeApi.on(CREATE_ROUTE, () => pending.promise);
    const user = renderPage();
    const buttons = await screen.findAllByRole("button", {
      name: prepareLabel,
    });
    await user.click(buttons[HEAD_ACCOUNT_ROW] as HTMLElement);
    const original = within(await screen.findByRole("dialog"));
    await user.type(original.getByLabelText("E-mail"), mail.recipient);
    await user.click(original.getByRole("button", { name: prepareLabel }));
    await createdBody();
    await user.click(original.getByRole("button", { name: "Закрыть" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    pending.resolve(
      Response.json({ ...INVITED_HEAD_ACCOUNT, preparedMail: mail }),
    );
    expect(await screen.findByLabelText(messageLabel)).toHaveValue(mail.body);
    const warning = await findConfirmation(MAIL_LOSS);
    await user.click(within(warning).getByRole("button", { name: "Остаться" }));
    await finishClosing(warning);
    expect(screen.getByLabelText(messageLabel)).toHaveValue(mail.body);

    await user.click(screen.getByText("Закрыть", { exact: true }));
    const closingWarning = await findConfirmation(MAIL_LOSS);
    await user.click(
      within(closingWarning).getByRole("button", { name: "Уйти" }),
    );
    expect(screen.queryByLabelText(messageLabel)).toBeNull();
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);
  });

  it("blocks a draft and stale actions on a background 404 before POST, including after a failed reread (AC-3, AC-5)", async () => {
    const rows = { ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT };
    serve(rows);
    const user = renderPage();
    await user.click(await screen.findByRole("button", { name: prepareLabel }));
    await finishOpening(await screen.findByRole("dialog"));
    const email = "original-hr@test.local";
    await user.type(await screen.findByLabelText("E-mail"), email);

    await refreshSetup(() => problem(404));
    expect(await screen.findByText("Страница не найдена")).toBeVisible();
    expect(screen.getByLabelText("E-mail")).toHaveValue(email);
    expect(
      screen.queryByRole("button", { name: "Создать приглашение" }),
    ).toBeNull();

    await refreshSetup(() => problem(500));
    expect(await screen.findByText(/ошибки сервиса/)).toBeVisible();
    expect(screen.queryByText(HEAD.fullName)).toBeNull();
    expect(screen.queryByText(UNIT_NAME)).toBeNull();
    expect(
      screen.getByText(`Черновик для сотрудника ${HR.name}.`),
    ).toBeVisible();
    expect(screen.getByLabelText("E-mail")).toHaveValue(email);
    const submit = screen.getByRole("button", { name: prepareLabel });
    expect(submit).toBeDisabled();
    await user.click(submit);

    await refreshSetup(() =>
      Response.json(
        setupOf({ ...rows, hr: { ...NEW_HR, account: NO_ACCOUNT } }),
      ),
    );
    expect(await screen.findByText(NEW_HR.name)).toBeVisible();
    expect(screen.getByLabelText("E-mail")).toHaveValue(email);
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(0);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
  });

  it.each([
    [
      "head disappears",
      HEAD_ACCOUNT_ROW,
      WITHOUT_HEAD,
      "Назначить руководителя",
    ],
    ["HR disappears", HR_ACCOUNT_ROW, WITHOUT_HR, "Закрепить HR"],
    [
      "HR changes",
      HR_ACCOUNT_ROW,
      {
        ...BOTH_PRESENT,
        hr: { ...NEW_HR, account: NO_ACCOUNT },
      },
      NEW_HR.name,
    ],
  ] as const)(
    "keeps the same copyable text when the %s on a successful refresh (AC-3)",
    async (_, place, rows, refreshedText) => {
      const refresh = deferred<Response>();
      const user = await createWithRefresh(() => refresh.promise, place);
      expect(await screen.findByLabelText(messageLabel)).toHaveValue(mail.body);

      refresh.resolve(Response.json(setupOf(rows)));

      expect(await screen.findByText(refreshedText)).toBeVisible();
      expect(screen.getByLabelText(messageLabel)).toHaveValue(mail.body);
      await user.click(
        screen.getByRole("button", { name: "Копировать текст" }),
      );
      expect(await navigator.clipboard.readText()).toBe(mail.body);
      expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);
    },
  );

  it.each([
    [401, loadFailure],
    [403, loadFailure],
    [404, "Страница не найдена"],
  ] as const)(
    "hides the invitation and setup after %s until a successful read",
    async (status, notice) => {
      const refresh = deferred<Response>();
      await createWithRefresh(() => refresh.promise);
      expect(await screen.findByLabelText(messageLabel)).toHaveValue(mail.body);
      expect(screen.getByText(UNIT_NAME)).toBeVisible();
      refresh.resolve(problem(status));

      expect(await screen.findByText(notice)).toBeVisible();
      expect(screen.queryByLabelText(messageLabel)).toBeNull();
      expect(screen.queryByText(HEAD.fullName)).toBeNull();
      expect(screen.queryByText(UNIT_NAME)).toBeNull();

      fakeApi.on(SETUP_ROUTE, () => problem(500));
      await act(() =>
        queryClient.invalidateQueries({ queryKey: deskQueryKey }),
      );
      expect(await screen.findByText(/ошибки сервиса/)).toBeVisible();
      expect(screen.queryByText(HEAD.fullName)).toBeNull();
      expect(screen.queryByText(UNIT_NAME)).toBeNull();
      expect(screen.queryByLabelText(messageLabel)).toBeNull();

      fakeApi.on(SETUP_ROUTE, () =>
        Response.json(
          setupOf({ ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT }),
        ),
      );
      await act(() =>
        queryClient.invalidateQueries({ queryKey: deskQueryKey }),
      );
      expect(await screen.findByText(HEAD.fullName)).toBeVisible();
      expect(screen.getByText(UNIT_NAME)).toBeVisible();
      expect(
        screen.getByText((text) => text.startsWith(mail.recipient)),
      ).toBeVisible();
      expect(
        screen.getByRole("button", { name: positionsAction }),
      ).toBeEnabled();
      expect(screen.queryByLabelText(messageLabel)).toBeNull();
    },
  );
});

const ACCOUNT_ROWS = [
  {
    who: "head",
    place: HEAD_ACCOUNT_ROW,
    title: "Учётная запись руководителя",
    intro: `У ${HEAD.fullName} нет учётной записи. Она будет создана с приглашением и привязана к сотруднику.`,
    sent: { roles: [], employeeId: HEAD.id },
    replacement: { ...BOTH_PRESENT, head: NEW_HEAD },
    next: { name: NEW_HEAD.fullName, id: NEW_HEAD.id },
    previousName: HEAD.fullName,
  },
  {
    who: "HR",
    place: HR_ACCOUNT_ROW,
    title: "Учётная запись HR",
    intro: `У ${HR.name} нет учётной записи. Она будет создана с ролью «HR» и с приглашением и привязана к сотруднику.`,
    sent: { roles: ["Hr"], employeeId: HR.employeeId },
    replacement: { ...BOTH_PRESENT, hr: { ...NEW_HR, account: NO_ACCOUNT } },
    next: { name: NEW_HR.name, id: NEW_HR.employeeId },
    previousName: HR.name,
  },
] as const;

describe("a gap in the account of the unit's head or HR is closed on the spot for the person the row is about (AC-83)", {
  timeout: LONG_FLOW_TIMEOUT,
}, () => {
  it.each(ACCOUNT_ROWS)(
    "names the $who in the dialog opened from the row of their account",
    async ({ place, title, intro }) => {
      serve();
      const user = renderPage();

      await openAccountDialog(user, place);

      expect(
        await screen.findByText(title, { selector: ".ant-modal-title" }),
      ).toBeInTheDocument();
      expect(screen.getByText(intro)).toBeInTheDocument();
    },
  );

  it.each(ACCOUNT_ROWS)(
    "creates the account of the $who with the roles of the row, bound to them",
    async ({ place, sent }) => {
      serve();
      const user = renderPage();
      await openAccountDialog(user, place);
      await user.type(await screen.findByLabelText("E-mail"), "who@test.local");

      await user.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: CREATE_LABEL,
        }),
      );

      expect(await createdBody()).toEqual({ email: "who@test.local", ...sent });
      const [request] = fakeApi.calls(CREATE_ROUTE);
      expect.assert(request, "Expected a create request");
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({
        unitId: "u1",
        row: place === HEAD_ACCOUNT_ROW ? "Head" : "Hr",
      });
    },
  );

  it.each(ACCOUNT_ROWS)(
    "reloads setup after a rejected $who invitation and keeps the stale address (AC-3, AC-5)",
    async ({ place, sent, replacement, next, previousName }) => {
      const inheritedHr = {
        ...HR,
        orgUnitId: "u-grandparent",
        orgUnitName: "Дирекция",
        account: NO_ACCOUNT,
      };
      serve({ ...BOTH_PRESENT, hr: inheritedHr });
      const user = renderPage();
      await openAccountDialog(user, place);
      const dialog = await screen.findByRole("dialog");
      await finishOpening(dialog);
      const form = within(dialog);
      const address = form.getByLabelText("E-mail");
      await user.type(address, "stale@test.local");
      const reads = fakeApi.calls(SETUP_ROUTE).length;
      const reread = deferred<Response>();
      fakeApi.on(SETUP_ROUTE, () => reread.promise);
      fakeApi.on(CREATE_ROUTE, () => problem(412));
      const submit = form.getByRole("button", { name: CREATE_LABEL });
      await user.click(submit);

      expect(await createdBody()).toEqual({
        email: "stale@test.local",
        ...sent,
      });
      await waitFor(() =>
        expect(fakeApi.calls(SETUP_ROUTE)).toHaveLength(reads + 1),
      );
      expect(
        await form.findByText(/Получатель приглашения изменился/),
      ).toBeVisible();
      expect(address).toHaveValue("stale@test.local");
      expect(submit).toBeDisabled();
      const [request] = fakeApi.calls(CREATE_ROUTE);
      expect.assert(request, "Expected a create request");
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual(
        place === HEAD_ACCOUNT_ROW
          ? { unitId: "u1", row: "Head" }
          : { unitId: "u1", row: "Hr", sourceUnitId: "u-grandparent" },
      );

      reread.resolve(Response.json(setupOf(replacement)));
      expect(await screen.findByText(next.name)).toBeVisible();
      expect(form.getByText(new RegExp(previousName))).toBeVisible();
      expect(address).toHaveValue("stale@test.local");
      expect(submit).toBeDisabled();
      await user.click(submit);
      expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);
    },
  );

  it.each(ACCOUNT_ROWS)(
    "keeps the $who draft after 412 and a deleted-unit reread (AC-3, AC-5, AC-47)",
    async ({ place, previousName, sent }) => {
      serve();
      fakeApi.on("GET /api/v1/career/org-units/u2/setup", () =>
        Response.json({
          ...setupOf(BOTH_PRESENT),
          unit: [{ id: "u2", name: "Соседняя команда" }],
        }),
      );
      const { router } = renderUnitRoute();
      const user = userEvent.setup();
      await openAccountDialog(user, place);
      const dialog = await screen.findByRole("dialog");
      await finishOpening(dialog);
      const form = within(dialog);
      const email = "original@test.local";
      await user.type(form.getByLabelText("E-mail"), email);
      const reads = fakeApi.calls(SETUP_ROUTE).length;
      fakeApi.on(CREATE_ROUTE, () => {
        fakeApi.on(SETUP_ROUTE, () => problem(404));
        return problem(412);
      });
      await user.click(form.getByRole("button", { name: CREATE_LABEL }));

      expect(await createdBody()).toEqual({ email, ...sent });
      expect(await screen.findByText("Страница не найдена")).toBeVisible();
      expect(fakeApi.calls(SETUP_ROUTE)).toHaveLength(reads + 1);
      const address = screen.getByLabelText("E-mail");
      expect(address).toHaveValue(email);
      expect(
        form.getByText(`Черновик для сотрудника ${previousName}.`),
      ).toBeVisible();
      expect(
        form.getByText("Подразделение удалено. Приглашение выдать нельзя."),
      ).toBeVisible();
      const submit = form.getByRole("button", { name: CREATE_LABEL });
      expect(submit).toBeDisabled();
      await user.click(submit);
      expect(screen.queryByText(UNIT_NAME)).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Изменить перечень" }),
      ).toBeNull();
      expect(screen.queryByLabelText("Текст сообщения")).toBeNull();

      const stay = async () => {
        const warning = await findConfirmation("Перейти без сохранения?");
        await user.click(
          within(warning).getByRole("button", { name: "Остаться" }),
        );
        await finishClosing(warning);
        await waitFor(() => expect(warning).not.toBeInTheDocument());
        expect(address).toHaveValue(email);
        expect(address).toBeVisible();
      };
      if (place === HEAD_ACCOUNT_ROW) {
        await user.click(form.getByRole("button", { name: "Закрыть" }));
      } else {
        await user.click(address);
        await user.keyboard("{Escape}");
      }
      await stay();
      const navigate = () =>
        act(() => router.navigate("/desk/connect-unit/u2"));
      await navigate();
      await stay();
      expect(screen.queryByText("Соседняя команда")).toBeNull();

      if (place === HEAD_ACCOUNT_ROW) {
        await user.click(form.getByRole("button", { name: "Отмена" }));
        await finishClosing(dialog);
        expect(screen.queryByText("Перейти без сохранения?")).toBeNull();
        await navigate();
      } else {
        await navigate();
        const warning = await findConfirmation("Перейти без сохранения?");
        await user.click(
          within(warning).getByRole("button", {
            name: "Перейти без сохранения",
          }),
        );
      }
      expect(await screen.findByText("Соседняя команда")).toBeVisible();
      await openAccountDialog(user, place);
      expect(await screen.findByLabelText("E-mail")).toHaveValue("");
      expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);
    },
  );

  it.each(ACCOUNT_ROWS)(
    "guards closing the stale $who draft and honors explicit Cancel (AC-3, AC-5, AC-47)",
    async ({ place, sent, replacement, next, previousName }) => {
      serve();
      const user = renderPage();
      await openAccountDialog(user, place);
      const staleDialog = await screen.findByRole("dialog");
      await finishOpening(staleDialog);
      const previousAddress = "previous@test.local";
      await user.type(await screen.findByLabelText("E-mail"), previousAddress);

      await refreshSetup(() => problem(500));

      expect(
        await screen.findByText("Не удалось обновить данные подразделения"),
      ).toBeVisible();
      expect(screen.getByLabelText("E-mail")).toHaveValue(previousAddress);

      await refreshSetup(() => Response.json(setupOf(replacement)));
      expect(await screen.findByText(next.name)).toBeVisible();
      const stale = within(staleDialog);
      expect(stale.getByText(new RegExp(previousName))).toBeVisible();
      expect(stale.getByLabelText("E-mail")).toHaveValue(previousAddress);
      const staleSubmit = stale.getByRole("button", { name: CREATE_LABEL });
      expect(staleSubmit).toBeDisabled();
      await user.click(staleSubmit);
      expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(0);
      expect(stale.getByText(/Получатель приглашения изменился/)).toBeVisible();

      await user.click(stale.getByRole("button", { name: "Закрыть" }));
      const warning = await findConfirmation("Перейти без сохранения?");
      await user.click(
        within(warning).getByRole("button", { name: "Остаться" }),
      );
      await finishClosing(warning);
      expect(stale.getByLabelText("E-mail")).toHaveValue(previousAddress);

      await user.click(stale.getByRole("button", { name: "Отмена" }));
      await finishClosing(staleDialog);
      expect(screen.queryByText("Перейти без сохранения?")).toBeNull();

      await openAccountDialog(user, place);
      const dialog = within(await screen.findByRole("dialog"));
      expect(dialog.getByText(new RegExp(next.name))).toBeInTheDocument();
      expect(dialog.getByLabelText("E-mail")).toHaveValue("");
      await user.type(dialog.getByLabelText("E-mail"), "current@test.local");
      await user.click(dialog.getByRole("button", { name: CREATE_LABEL }));
      expect(await createdBody()).toEqual({
        email: "current@test.local",
        roles: sent.roles,
        employeeId: next.id,
      });
    },
  );
});

it("keeps the original address while the POST and deferred close are pending (AC-3, AC-5)", async () => {
  serve();
  const pending = deferred<Response>();
  const { replacement, next } = ACCOUNT_ROWS[HEAD_ACCOUNT_ROW];
  fakeApi.on(CREATE_ROUTE, () => pending.promise);
  const user = renderPage();
  await openAccountDialog(user, HEAD_ACCOUNT_ROW);
  const originalDialog = await screen.findByRole("dialog");
  const original = within(originalDialog);
  await user.type(original.getByLabelText("E-mail"), "original@test.local");
  await user.click(original.getByRole("button", { name: CREATE_LABEL }));
  expect(await createdBody()).toEqual({
    email: "original@test.local",
    roles: [],
    employeeId: HEAD.id,
  });
  await user.click(original.getByRole("button", { name: "Закрыть" }));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);

  await refreshSetup(() => Response.json(setupOf(replacement)));
  expect(await screen.findByText(next.name)).toBeVisible();
  expect(original.getByLabelText("E-mail")).toHaveValue("original@test.local");
  expect(
    original.getByRole("button", { name: new RegExp(CREATE_LABEL) }),
  ).toBeDisabled();

  await act(async () => {
    pending.resolve(Response.json({ id: "acc-original", mailSent: true }));
  });
  await finishClosing(originalDialog);
  expect(screen.queryAllByText("Перейти без сохранения?")).toHaveLength(0);
  expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);

  fakeApi.on(CREATE_ROUTE, () =>
    Response.json({ id: "acc-current", mailSent: true }),
  );
  await openAccountDialog(user, HEAD_ACCOUNT_ROW);
  const current = within(await screen.findByRole("dialog"));
  expect(current.getByText(new RegExp(next.name))).toBeInTheDocument();
  await user.type(current.getByLabelText("E-mail"), "current@test.local");
  expect(current.getByLabelText("E-mail")).toHaveValue("current@test.local");
  await user.click(current.getByRole("button", { name: CREATE_LABEL }));
  await waitFor(() => expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(2));
  expect(await fakeApi.calls(CREATE_ROUTE)[1]?.json()).toMatchObject({
    email: "current@test.local",
    employeeId: next.id,
  });
});

it.each([401, 403])(
  "keeps a stale address when issuance fails and clears it on setup %s (AC-3, AC-5)",
  async (status) => {
    serve();
    const pending = deferred<Response>();
    const { replacement, next } = ACCOUNT_ROWS[HEAD_ACCOUNT_ROW];
    fakeApi.on(CREATE_ROUTE, () => pending.promise);
    const user = renderPage();
    await openAccountDialog(user, HEAD_ACCOUNT_ROW);
    const dialog = await screen.findByRole("dialog");
    await finishOpening(dialog);
    const form = within(dialog);
    await user.type(form.getByLabelText("E-mail"), "original@test.local");
    await user.click(form.getByRole("button", { name: CREATE_LABEL }));
    expect(await createdBody()).toMatchObject({ employeeId: HEAD.id });

    await refreshSetup(() => Response.json(setupOf(replacement)));
    expect(await screen.findByText(next.name)).toBeVisible();
    pending.resolve(problem(409));
    expect(await form.findByText("Учётная запись не создана")).toBeVisible();
    await waitFor(() => expect(form.getByLabelText("E-mail")).toBeEnabled());
    expect(form.getByLabelText("E-mail")).toHaveValue("original@test.local");
    expect(
      form.getByRole("button", { name: new RegExp(CREATE_LABEL) }),
    ).toBeDisabled();

    await refreshSetup(() => problem(status));
    expect(
      await screen.findByText("Не удалось загрузить подразделение"),
    ).toBeVisible();
    await finishClosing(dialog);
    expect(screen.queryByLabelText("E-mail")).toBeNull();
    expect(screen.queryByText(next.name)).toBeNull();
    expect(fakeApi.calls(CREATE_ROUTE)).toHaveLength(1);

    await refreshSetup(() => Response.json(setupOf(replacement)));
    await openAccountDialog(user, HEAD_ACCOUNT_ROW);
    expect(await screen.findByLabelText("E-mail")).toHaveValue("");
  },
);

const ONE_PRESENT = [
  {
    who: "HR when the unit has no head",
    rows: WITHOUT_HEAD,
    title: "Учётная запись HR",
  },
  {
    who: "head when the unit has no HR",
    rows: WITHOUT_HR,
    title: "Учётная запись руководителя",
  },
];

describe("the account of the one who is assigned is offered whether or not the other is (AC-83)", () => {
  it.each(ONE_PRESENT)(
    "offers to create the account of the $who, and only that one",
    async ({ rows, title }) => {
      serve(rows);
      const user = renderPage();
      const buttons = await screen.findAllByRole("button", {
        name: CREATE_LABEL,
      });
      expect(buttons).toHaveLength(1);

      await user.click(buttons[0] as HTMLElement);

      expect(
        await screen.findByText(title, { selector: ".ant-modal-title" }),
      ).toBeInTheDocument();
    },
  );
});

describe("the unit page says why its choices are off while an invitation is being sent (AC-83)", () => {
  it("explains the loading delivery mode and locks the unit choice until the letter is sent", async () => {
    serve({ ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT });
    const settings = deferred<Response>();
    fakeApi.on(MAIL_SETTINGS, () => settings.promise);
    const sent = deferred<Response>();
    fakeApi.on(RESEND_ROUTE, () => sent.promise);
    const user = renderPage();
    const loading = await screen.findByText(LOADING_DELIVERY, {
      selector: '[role="status"]',
    });
    expect(loading).toBeVisible();
    const unavailable = screen.getByRole("button", { name: LOADING_DELIVERY });
    expect(unavailable).toBeDisabled();
    await user.click(unavailable);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    settings.resolve(Response.json({ smtpEnabled: true }));
    const resend = await screen.findByRole("button", {
      name: "Отправить приглашение повторно",
    });
    expect(loading).not.toBeInTheDocument();
    await user.click(resend);
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Отправить",
      }),
    );

    expect(await screen.findByText(SENDING_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toBeDisabled();
    sent.resolve(
      Response.json({
        id: "acc-head",
        email: "head@test.local",
        mailSent: true,
      }),
    );
    await waitFor(() => expect(screen.queryByText(SENDING_TEXT)).toBeNull());
    expect(screen.getByRole("combobox")).toBeEnabled();
  });
});

it("offers retry after a delivery settings error and confirms the manual invitation replacement (AC-3, AC-5, AC-8)", async () => {
  serve({ ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT });
  fakeApi.on(MAIL_SETTINGS, () => problem(503));
  const body = "https://kalibr.test/accept-invitation#token=prepared";
  fakeApi.on(RESEND_ROUTE, () =>
    Response.json({
      ...INVITED_HEAD_ACCOUNT,
      preparedMail: {
        recipient: INVITED_HEAD_ACCOUNT.email,
        subject: "Приглашение",
        body,
      },
    }),
  );
  const user = renderPage();

  const unavailable = await screen.findByRole("button", {
    name: /Выдача ссылки недоступна|Отправить приглашение повторно/,
  });
  await user.click(unavailable);
  expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
  expect(unavailable).toBeDisabled();

  fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: false }));
  await user.click(screen.getByRole("button", { name: "Повторить" }));
  await user.click(
    await screen.findByRole("button", { name: "Создать приглашение" }),
  );
  const confirm = within(await screen.findByRole("dialog"));
  expect(
    confirm.getByText(/прежняя ссылка.*перестанет работать/),
  ).toBeInTheDocument();
  expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
  await user.click(confirm.getByRole("button", { name: "Создать ссылку" }));

  expect(await screen.findByLabelText("Текст сообщения")).toHaveValue(body);
  expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(1);
  expect(fakeApi.calls(RESEND_ROUTE)[0]?.headers.get("If-Match")).toBe(
    `"${INVITED_HEAD_ACCOUNT.version}"`,
  );
});

describe.each(["head", "HR"] as const)(
  "resend for the unit's %s (AC-3, AC-5)",
  (who) => {
    function withAccount(
      account: typeof INVITED_HEAD_ACCOUNT,
      changed = false,
    ) {
      return who === "head"
        ? {
            ...BOTH_PRESENT,
            head: changed ? NEW_HEAD : HEAD,
            headAccount: account,
          }
        : {
            ...BOTH_PRESENT,
            hr: { ...(changed ? NEW_HR : HR), orgUnitId: "u-parent", account },
          };
    }

    it.each(["recipient", "version"] as const)(
      "requires a new confirmation after the %s changes",
      async (change) => {
        const old = INVITED_HEAD_ACCOUNT;
        const next = {
          ...old,
          id: change === "recipient" ? "acc-current" : old.id,
          version: old.version + 1,
        };
        const route = `POST /api/v1/users/${next.id}/resend-invitation`;
        serve(withAccount(old));
        fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: false }));
        fakeApi.on(route, () => Response.json({ ...next, mailSent: true }));
        const user = renderPage();
        const openConfirmation = async () => {
          await user.click(
            await screen.findByRole("button", { name: "Создать приглашение" }),
          );
          return findConfirmation("Создать новое приглашение?");
        };
        const confirm = await openConfirmation();
        const refresh = deferred<Response>();
        fakeApi.on(SETUP_ROUTE, () => refresh.promise);
        const reads = fakeApi.calls(SETUP_ROUTE).length;
        await user.click(
          within(confirm).getByRole("button", { name: "Создать ссылку" }),
        );
        expect(fakeApi.calls(SETUP_ROUTE)).toHaveLength(reads + 1);
        expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
        expect(fakeApi.calls(route)).toHaveLength(0);

        const refreshed = withAccount(next, change === "recipient");
        refresh.resolve(Response.json(setupOf(refreshed)));
        expect(
          await screen.findByText(/Проверьте текущего получателя/),
        ).toBeInTheDocument();
        await finishClosing(confirm);
        expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
        expect(fakeApi.calls(route)).toHaveLength(0);

        fakeApi.on(SETUP_ROUTE, () => Response.json(setupOf(refreshed)));
        const current = await openConfirmation();
        await user.click(
          within(current).getByRole("button", { name: "Создать ссылку" }),
        );
        await waitFor(() => expect(fakeApi.calls(route)).toHaveLength(1));
        const [request] = fakeApi.calls(route);
        expect.assert(request, "Expected a resend request");
        expect(request.headers.get("If-Match")).toBe(`"${next.version}"`);
        const query = new URL(request.url).searchParams;
        expect(Object.fromEntries(query)).toEqual(
          who === "head"
            ? { unitId: "u1", row: "Head" }
            : { unitId: "u1", row: "Hr", sourceUnitId: "u-parent" },
        );
      },
    );
  },
);

it.each(["cancel", "unmount"] as const)(
  "does not resend after %s during the setup recheck (AC-3, AC-5)",
  async (exit) => {
    const rows = { ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT };
    serve(rows);
    const { unmount } = renderUnitRoute();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", {
        name: "Отправить приглашение повторно",
      }),
    );
    const confirm = await findConfirmation("Отправить приглашение повторно?");
    const refresh = deferred<Response>();
    fakeApi.on(SETUP_ROUTE, () => refresh.promise);
    const reads = fakeApi.calls(SETUP_ROUTE).length;
    await user.click(
      within(confirm).getByRole("button", { name: "Отправить" }),
    );
    expect(fakeApi.calls(SETUP_ROUTE)).toHaveLength(reads + 1);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    if (exit === "cancel") {
      await user.click(within(confirm).getByRole("button", { name: "Отмена" }));
    } else {
      unmount();
    }
    await act(async () => refresh.resolve(Response.json(setupOf(rows))));
    await finishClosing(confirm);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
  },
);

it("closes confirmation on unit change and guards a live invitation when changing units (AC-3, AC-5)", async () => {
  serve({ ...BOTH_PRESENT, headAccount: INVITED_HEAD_ACCOUNT });
  fakeApi.on("GET /api/v1/career/org-units/u2/setup", () =>
    Response.json({
      ...setupOf(BOTH_PRESENT),
      unit: [{ id: "u2", name: "Соседняя команда" }],
    }),
  );
  const body = "https://kalibr.test/accept-invitation#token=test-only";
  fakeApi.on(RESEND_ROUTE, () =>
    Response.json({
      ...INVITED_HEAD_ACCOUNT,
      preparedMail: {
        recipient: INVITED_HEAD_ACCOUNT.email,
        subject: "Приглашение",
        body,
        expiresAt: "2099-12-01T10:00:00Z",
      },
    }),
  );
  const { router } = renderUnitRoute();
  const user = userEvent.setup();
  const resend = () =>
    screen.findByRole("button", { name: "Отправить приглашение повторно" });
  await user.click(await resend());
  const abandoned = await screen.findByRole("dialog");
  await act(() => router.navigate("/desk/connect-unit/u2"));
  expect(await screen.findByText("Соседняя команда")).toBeVisible();
  await finishClosing(abandoned);
  expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

  await act(() => router.navigate(-1));
  await user.click(await resend());
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", {
      name: "Отправить",
    }),
  );
  expect(await screen.findByLabelText("Текст сообщения")).toHaveValue(body);
  await act(() => router.navigate("/desk/connect-unit/u2"));
  await findConfirmation(MAIL_LOSS);
  expect(screen.queryByText("Соседняя команда")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Уйти" }));
  expect(await screen.findByText("Соседняя команда")).toBeVisible();
  expect(screen.queryByLabelText("Текст сообщения")).toBeNull();
  expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(1);
});
