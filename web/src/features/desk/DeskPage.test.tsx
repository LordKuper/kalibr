import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "antd";
import { MemoryRouter, Outlet } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { queryClient } from "../../api/queryClient";
import { Providers } from "../../app/Providers";
import { deferred, fakeApi, problem } from "../../test/fakeApi";
import {
  findConfirmation,
  finishClosing,
  finishOpening,
  renderGuardedRoutes,
} from "../../test/guardedRoutes";
import { DeskPage } from "./DeskPage";
import type { Desk, DeskGroup, DeskItem, DeskKind } from "./deskApi";

const ACCOUNT = {
  id: "account",
  email: "user@test.local",
  roles: [] as string[],
  employeeId: null,
  employeeName: null,
  employeeLastName: null,
  employeeFirstName: null,
  employeeMiddleName: null,
};
const SHOW_MORE_STEP = 20;
const FIRST_ITEMS = 10;
const MAIL_SETTINGS = "GET /api/v1/mail-settings";
const LOADING_DELIVERY = "Уточняем режим доставки…";

function item(
  group: DeskGroup,
  kind: DeskKind,
  name: string,
  options: { isReference?: boolean; type?: DeskItem["object"]["type"] } = {},
): DeskItem {
  return {
    object: { type: options.type ?? "OrgUnit", id: `id-${name}`, name },
    group,
    isReference: options.isReference ?? false,
    reasons: [{ kind }],
  };
}

function manyItems(group: DeskGroup, count: number): DeskItem[] {
  return Array.from({ length: count }, (_, index) =>
    item(
      group,
      "UnitWithoutHead",
      `Отдел ${String(index + 1).padStart(4, "0")}`,
    ),
  );
}

const UNIT = { id: "unit", name: "Отдел" };

function answerWith(
  desk: Desk,
  roles: string[] = [],
  session: {
    headedUnits?: object[];
    hrUnits?: object[];
    employeeId?: string;
  } = {},
) {
  fakeApi.on("GET /api/v1/auth/me", () =>
    Response.json({
      ...ACCOUNT,
      roles,
      employeeId: session.employeeId ?? null,
    }),
  );
  fakeApi.on("GET /api/v1/career/me", () =>
    Response.json({
      headedUnits: session.headedUnits ?? [],
      hrUnits: session.hrUnits ?? [],
    }),
  );
  fakeApi.on("GET /api/v1/desk", () => Response.json(desk));
}

function renderDesk() {
  render(
    <Providers>
      <MemoryRouter>
        <DeskPage />
      </MemoryRouter>
    </Providers>,
  );
}

function WithIndependentDialog() {
  const { modal } = App.useApp();
  return (
    <>
      <button
        type="button"
        onClick={() =>
          modal.info({ title: "Независимый диалог", okText: "Понятно" })
        }
      >
        Открыть независимый диалог
      </button>
      <Outlet />
    </>
  );
}

beforeEach(() => {
  queryClient.clear();
  fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: true }));
});

describe("the desk page (AC-2…AC-9)", () => {
  it("shows the groups of expected actions with their full counts, and the count of actions apart from them", async () => {
    answerWith(
      {
        actionCount: 15,
        prerequisites: [],
        groups: [
          {
            group: "UnitsToConnect",
            isReference: false,
            total: 12,
            items: manyItems("UnitsToConnect", FIRST_ITEMS),
          },
          {
            group: "Invitations",
            isReference: false,
            total: 3,
            items: [
              item("Invitations", "InvitationNotAccepted", "a@test.local", {
                type: "UserAccount",
              }),
            ],
          },
        ],
      },
      ["GlobalAdmin"],
    );

    renderDesk();

    const heading = await screen.findByRole("heading", {
      name: "Подключить подразделения",
    });
    expect(
      within(heading.parentElement as HTMLElement).getByText("12"),
    ).toBeInTheDocument();
    const invitations = screen.getByRole("heading", {
      name: "Приглашения не приняты",
    });
    expect(
      within(invitations.parentElement as HTMLElement).getByText("3"),
    ).toBeInTheDocument();
    const expected = screen.getByRole("heading", {
      name: "Ожидают вашего действия",
    });
    expect(
      within(expected.parentElement as HTMLElement).getByText("15"),
    ).toBeInTheDocument();
    expect(screen.getByText("Показано 10 из 12")).toBeInTheDocument();
    expect(
      await screen.findAllByRole("link", { name: "Подключить" }),
    ).toHaveLength(FIRST_ITEMS);
    expect(screen.queryByText("Всё сделано")).not.toBeInTheDocument();
  });

  it("says everything is done when only groups for reference remain, and keeps them folded outside the count", async () => {
    answerWith({
      actionCount: 0,
      prerequisites: [],
      groups: [
        {
          group: "EmptyUnits",
          isReference: true,
          total: 3,
          items: [
            item("EmptyUnits", "EmptyUnit", "Пустой отдел", {
              isReference: true,
            }),
          ],
        },
      ],
    });
    const user = userEvent.setup();

    renderDesk();

    expect(await screen.findByText("Всё сделано")).toBeInTheDocument();
    expect(screen.queryByText(/Пустой отдел/)).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: /К сведению/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(await screen.findByText(/Пустой отдел/)).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("says everything is done on an empty desk", async () => {
    answerWith({ actionCount: 0, prerequisites: [], groups: [] });

    renderDesk();

    expect(await screen.findByText("Всё сделано")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /К сведению/ }),
    ).not.toBeInTheDocument();
  });

  it("reads more of a group from its start, twenty at a time, and offers no more once the group is shown", async () => {
    answerWith(
      {
        actionCount: 25,
        prerequisites: [],
        groups: [
          {
            group: "UnitsToConnect",
            isReference: false,
            total: 25,
            items: manyItems("UnitsToConnect", FIRST_ITEMS),
          },
        ],
      },
      ["GlobalAdmin"],
    );
    fakeApi.on("GET /api/v1/desk/items", (request) => {
      const limit = Number(new URL(request.url).searchParams.get("limit"));
      return Response.json({
        items: manyItems("UnitsToConnect", Math.min(limit, 25)),
        total: 25,
      });
    });
    const user = userEvent.setup();
    renderDesk();

    await user.click(
      await screen.findByRole("button", { name: "Показать ещё 15" }),
    );

    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: "Подключить" })).toHaveLength(
        25,
      ),
    );
    const request = fakeApi.calls("GET /api/v1/desk/items").at(-1);
    const query = new URL(request?.url ?? "").searchParams;
    expect(query.getAll("group")).toEqual(["UnitsToConnect"]);
    expect(query.get("limit")).toBe(String(FIRST_ITEMS + SHOW_MORE_STEP));
    expect(
      screen.queryByRole("button", { name: /Показать ещё/ }),
    ).not.toBeInTheDocument();
  });

  it("says a group is cut when the server returns fewer rows than the group has, and offers no more of it", async () => {
    answerWith(
      {
        actionCount: 2500,
        prerequisites: [],
        groups: [
          {
            group: "UnitsToConnect",
            isReference: false,
            total: 2500,
            items: manyItems("UnitsToConnect", FIRST_ITEMS),
          },
        ],
      },
      ["GlobalAdmin"],
    );
    fakeApi.on("GET /api/v1/desk/items", () =>
      Response.json({ items: manyItems("UnitsToConnect", 20), total: 2500 }),
    );
    const user = userEvent.setup();
    renderDesk();

    await user.click(
      await screen.findByRole("button", { name: "Показать ещё 20" }),
    );

    expect(
      await screen.findByText(/Показаны первые 20 из 2\s?500 пунктов/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Показать ещё/ }),
    ).not.toBeInTheDocument();
  });

  it("reports a failed read of the desk with a way to retry, keeping the cards that need no desk and no neutral text", async () => {
    answerWith({ actionCount: 0, prerequisites: [], groups: [] }, [], {
      headedUnits: [UNIT],
    });
    fakeApi.on("GET /api/v1/desk", () => problem(403));
    const user = userEvent.setup();
    renderDesk();

    expect(
      await screen.findByText("Не удалось загрузить ожидаемые действия"),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", {
        name: "Построить матрицу компетенций",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Сейчас начать нечего")).not.toBeInTheDocument();
    fakeApi.on("GET /api/v1/desk", () =>
      Response.json({ actionCount: 0, prerequisites: [], groups: [] }),
    );
    await user.click(screen.getByRole("button", { name: /Повторить/ }));
    expect(await screen.findByText("Всё сделано")).toBeInTheDocument();
  });
});

describe("the scenario cards follow the session roles (AC-204…AC-208)", () => {
  const WAITING_VERSION: DeskItem = {
    object: { type: "Matrix", id: "matrix", name: "Матрица" },
    group: "VersionsToApprove",
    isReference: false,
    reasons: [{ kind: "VersionAwaitsHeadApproval" }],
    target: { type: "MatrixVersion", id: "version", name: "Версия" },
  };
  const WAITING_DRAFT: DeskItem = {
    object: { type: "Competency", id: "draft", name: "Черновик" },
    group: "DraftsToApprove",
    isReference: false,
    reasons: [{ kind: "DraftAwaitsApproval" }],
  };
  const deskWith = (...waiting: DeskItem[]): Desk => ({
    actionCount: waiting.length,
    prerequisites: [],
    groups: waiting.map((one) => ({
      group: one.group,
      isReference: false,
      total: 1,
      items: [one],
    })),
  });
  const card = (name: string) => screen.findByRole("link", { name });
  const expectNoCard = (name: string) =>
    expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();

  it("gives a head of a unit the card to build a matrix", async () => {
    answerWith(deskWith(WAITING_VERSION), [], { headedUnits: [UNIT] });

    renderDesk();

    expect(await card("Построить матрицу компетенций")).toBeInTheDocument();
    expect(await card("Согласовать версию")).toBeInTheDocument();
  });

  it("gives an HR of a unit the review, and not the card to build a matrix that a head has", async () => {
    answerWith(deskWith(WAITING_VERSION), [], { hrUnits: [UNIT] });

    renderDesk();

    expect(await card("Согласовать версию")).toBeInTheDocument();
    expectNoCard("Построить матрицу компетенций");
  });

  it("gives an account bound to an employee the card of their place in the company", async () => {
    answerWith(deskWith(), [], { employeeId: "employee" });

    renderDesk();

    expect(await card("Моё место в компании")).toBeInTheDocument();
  });

  it("gives the HR role the queue of drafts and none of the cards of an administrator", async () => {
    answerWith(deskWith(WAITING_DRAFT), ["Hr"]);

    renderDesk();

    expect(await card("Утвердить черновые записи")).toBeInTheDocument();
    expectNoCard("Принять сотрудника");
    expectNoCard("Подключить подразделение");
  });
});

describe("the columns of a group (AC-7, AC-8, AC-160)", () => {
  const AGO = new Date(Date.now() - 5.5 * 24 * 3_600_000).toISOString();
  const IN_TWO_DAYS = new Date(Date.now() + 2 * 24 * 3_600_000).toISOString();

  function deskOf(...groups: Desk["groups"]): Desk {
    return { actionCount: groups.length, prerequisites: [], groups };
  }

  function returnedItem(name: string, occurredAt?: string): DeskItem {
    return {
      object: { type: "Matrix", id: `id-${name}`, name },
      group: "ReturnedVersions",
      isReference: false,
      reasons: [{ kind: "VersionReturned", occurredAt }],
      target: { type: "MatrixVersion", id: "version", name },
    };
  }

  const rowOf = (text: string) =>
    screen.getByText(text).closest("tr")?.textContent ?? "";

  it("shows how long ago it was in a dated group, only for the item that has a date", async () => {
    answerWith(
      deskOf({
        group: "ReturnedVersions",
        isReference: false,
        total: 2,
        items: [returnedItem("Датированная", AGO), returnedItem("Без даты")],
      }),
    );

    renderDesk();

    await screen.findByText(/Датированная/);
    expect(
      screen.getByRole("columnheader", { name: "Давность" }),
    ).toBeInTheDocument();
    expect(rowOf("Матрица «Датированная»")).toContain("назад");
    expect(rowOf("Матрица «Без даты»")).not.toContain("назад");
  });

  it("shows no age in a group whose items are not dated events, even when the reason has a moment", async () => {
    answerWith(
      deskOf({
        group: "UnitsToConnect",
        isReference: false,
        total: 1,
        items: [
          {
            ...item("UnitsToConnect", "UnitWithoutHead", "Отдел"),
            reasons: [{ kind: "UnitWithoutHead", occurredAt: AGO }],
          },
        ],
      }),
    );

    renderDesk();

    await screen.findByText(/Отдел/);
    expect(
      screen.queryByRole("columnheader", { name: "Давность" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/назад/)).not.toBeInTheDocument();
  });

  it("shows an invitation link that is about to end and one that has ended, in a column of their own", async () => {
    const invited = (name: string, linkState: "ExpiringSoon" | "Expired") => ({
      ...item("Invitations", "InvitationNotAccepted", name, {
        type: "UserAccount" as const,
      }),
      reasons: [
        {
          kind: "InvitationNotAccepted" as const,
          occurredAt: linkState === "Expired" ? AGO : IN_TWO_DAYS,
          details: { linkState },
        },
      ],
    });
    answerWith(
      deskOf({
        group: "Invitations",
        isReference: false,
        total: 2,
        items: [
          invited("soon@test.local", "ExpiringSoon"),
          invited("gone@test.local", "Expired"),
        ],
      }),
    );

    renderDesk();

    await screen.findByText("soon@test.local");
    expect(
      screen.getByRole("columnheader", { name: "Срок ссылки" }),
    ).toBeInTheDocument();
    expect(rowOf("soon@test.local")).toContain("Скоро истечёт");
    expect(rowOf("gone@test.local")).toContain("Истекла");
    expect(rowOf("gone@test.local")).not.toContain("Скоро истечёт");
  });

  it("keeps the link to the scenario and the button to send the invitation again on an item with two reasons", async () => {
    answerWith(
      deskOf({
        group: "UnitsToConnect",
        isReference: false,
        total: 1,
        items: [
          {
            ...item("UnitsToConnect", "UnitWithoutHead", "Отдел"),
            reasons: [
              { kind: "UnitWithoutHead" },
              {
                kind: "InvitationNotAccepted",
                details: { linkState: "Expired" },
              },
            ],
            invitation: { accountId: "account-1", version: 2 },
          },
        ],
      }),
      ["GlobalAdmin"],
    );

    renderDesk();

    const row = (await screen.findByText(/Отдел/)).closest("tr") as HTMLElement;
    expect(
      within(row).getByRole("link", { name: "Подключить" }),
    ).toHaveAttribute("href", "/desk/connect-unit/id-Отдел");
    expect(
      within(row).getByRole("button", {
        name: "Отправить приглашение повторно",
      }),
    ).toBeInTheDocument();
  });

  it("leads HR, who cannot open the administrators' scenario, from a unit with a gap to the unit card, by the name and by the action", async () => {
    answerWith(
      deskOf({
        group: "UnitsToConnect",
        isReference: false,
        total: 1,
        items: [item("UnitsToConnect", "UnitWithoutHead", "Отдел")],
      }),
      ["Hr"],
    );

    renderDesk();

    const row = (await screen.findByText(/Отдел/)).closest("tr") as HTMLElement;
    const card = "/org-structure?unit=id-%D0%9E%D1%82%D0%B4%D0%B5%D0%BB";
    expect(
      within(row).getByRole("link", { name: "Открыть карточку" }),
    ).toHaveAttribute("href", card);
    expect(within(row).getByRole("link", { name: /Отдел/ })).toHaveAttribute(
      "href",
      card,
    );
    expect(
      within(row).queryByRole("link", { name: "Подключить" }),
    ).not.toBeInTheDocument();
  });
});

describe("an invitation sent again from the desk (AC-39, AC-40)", () => {
  const RESEND_ROUTE = "POST /api/v1/users/account-1/resend-invitation";
  const RESEND_LABEL = "Отправить приглашение повторно";
  const INVITED: DeskItem = {
    object: {
      type: "UserAccount",
      id: "account-1",
      name: "invited@test.local",
    },
    group: "Invitations",
    isReference: false,
    reasons: [
      { kind: "InvitationNotAccepted", details: { linkState: "Expired" } },
    ],
    invitation: { accountId: "account-1", version: 7 },
  };
  const DESK: Desk = {
    actionCount: 1,
    prerequisites: [],
    groups: [
      { group: "Invitations", isReference: false, total: 1, items: [INVITED] },
    ],
  };

  async function openResend(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: RESEND_LABEL }));
  }

  async function confirmResend(user: ReturnType<typeof userEvent.setup>) {
    const confirm = within(await screen.findByRole("dialog"));
    await user.click(confirm.getByRole("button", { name: "Отправить" }));
  }

  it("restores manual invitation preparation when delivery settings are retried (AC-3, AC-5)", async () => {
    answerWith(DESK, ["GlobalAdmin"]);
    fakeApi.on(MAIL_SETTINGS, () => problem(503));
    const user = userEvent.setup();
    renderDesk();

    const unavailable = await screen.findByRole("button", {
      name: "Выдача ссылки недоступна",
    });
    expect(unavailable).toBeDisabled();
    await user.click(unavailable);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: false }));
    await user.click(screen.getByRole("button", { name: "Повторить" }));
    expect(
      await screen.findByRole("button", { name: "Создать приглашение" }),
    ).toBeEnabled();
  });

  it("explains the loading delivery mode, then sends with the account version and reports delivery", async () => {
    answerWith(DESK, ["GlobalAdmin"]);
    const settings = deferred<Response>();
    fakeApi.on(MAIL_SETTINGS, () => settings.promise);
    fakeApi.on(RESEND_ROUTE, () =>
      Response.json({
        id: "account-1",
        email: "invited@test.local",
        mailSent: true,
      }),
    );
    const user = userEvent.setup();
    renderDesk();

    const loading = await screen.findByText(LOADING_DELIVERY, {
      selector: '[role="status"]',
    });
    expect(loading).toBeVisible();
    const unavailable = screen.getByRole("button", { name: LOADING_DELIVERY });
    expect(unavailable).toBeDisabled();
    await user.click(unavailable);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    settings.resolve(Response.json({ smtpEnabled: true }));
    await openResend(user);
    expect(loading).not.toBeInTheDocument();
    await confirmResend(user);

    expect(
      await screen.findByText(
        "Приглашение отправлено повторно: invited@test.local",
      ),
    ).toBeInTheDocument();
    const sent = fakeApi.calls(RESEND_ROUTE);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.headers.get("If-Match")).toBe('"7"');
  });

  it("confirms and handles a manual response with cached SMTP enabled (AC-3, AC-5, AC-8)", async () => {
    answerWith(DESK, ["GlobalAdmin"]);
    queryClient.setQueryData(["mail-settings"], { smtpEnabled: true });
    fakeApi.on(MAIL_SETTINGS, () => Response.json({ smtpEnabled: false }));
    const body = "https://kalibr.test/accept-invitation#token=prepared";
    fakeApi.on(RESEND_ROUTE, () =>
      Response.json({
        id: INVITED.object.id,
        email: INVITED.object.name,
        mailSent: null,
        preparedMail: {
          recipient: INVITED.object.name,
          subject: "Приглашение",
          body,
        },
      }),
    );
    const user = userEvent.setup();
    const { router } = renderGuardedRoutes(
      [
        {
          element: <WithIndependentDialog />,
          children: [
            { path: "/", element: <h1>Предыдущая страница</h1> },
            { path: "/desk", element: <DeskPage /> },
          ],
        },
      ],
      ["/", "/desk"],
    );

    await openResend(user);
    expect(fakeApi.calls(MAIL_SETTINGS)).toHaveLength(0);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog);
    expect(
      confirm.getByText(/прежняя ссылка.*перестанет работать/),
    ).toBeInTheDocument();
    await user.click(confirm.getByRole("button", { name: "Отмена" }));
    await waitFor(() => {
      fireEvent.animationEnd(dialog);
      fireEvent.transitionEnd(dialog);
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);

    await openResend(user);
    const abandoned = await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: "Открыть независимый диалог" }),
    );
    const independent = await findConfirmation("Независимый диалог");
    await act(() => router.navigate(-1));
    expect(
      screen.getByRole("heading", { name: "Предыдущая страница" }),
    ).toBeVisible();
    await finishClosing(abandoned);
    await finishOpening(independent);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
    await user.click(
      within(independent).getByRole("button", { name: "Понятно" }),
    );
    await finishClosing(independent);

    await act(() => router.navigate(1));
    await openResend(user);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(0);
    await confirmResend(user);

    expect(await screen.findByLabelText("Текст сообщения")).toHaveValue(body);
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(1);
  });

  it("tells that the letter did not go, in a window that stays until closed", async () => {
    answerWith(DESK, ["GlobalAdmin"]);
    fakeApi.on(RESEND_ROUTE, () =>
      Response.json({
        id: "account-1",
        email: "invited@test.local",
        mailSent: false,
      }),
    );
    const user = userEvent.setup();
    renderDesk();

    await openResend(user);
    await confirmResend(user);

    expect(
      (await screen.findAllByText("Письмо не отправлено"))[0],
    ).toBeInTheDocument();
  });

  it("rereads the desk after the request is refused, and does not retry by itself", async () => {
    answerWith(DESK, ["GlobalAdmin"]);
    fakeApi.on(RESEND_ROUTE, () => problem(412));
    const user = userEvent.setup();
    renderDesk();
    await screen.findByRole("button", { name: RESEND_LABEL });
    const readsBefore = fakeApi.calls("GET /api/v1/desk").length;

    await openResend(user);
    await confirmResend(user);

    await waitFor(() =>
      expect(fakeApi.calls("GET /api/v1/desk").length).toBeGreaterThan(
        readsBefore,
      ),
    );
    expect(fakeApi.calls(RESEND_ROUTE)).toHaveLength(1);
  });
});
