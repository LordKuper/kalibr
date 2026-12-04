import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../api/queryClient";
import { LeaveGuardProvider } from "../../app/leaveGuard";
import { Providers } from "../../app/Providers";
import { deferred, fakeApi, problem } from "../../test/fakeApi";
import {
  browserWouldWarn,
  findConfirmation,
  finishClosing,
  MAIL_LOSS,
} from "../../test/guardedRoutes";
import { currentUserQueryKey } from "../auth/useCurrentUser";
import { CommissionSessions } from "./CommissionSessions";
import { PROMOTION_PAGE_SIZE, type RatingMessage } from "./promotionApi";
import { RatingMessagesPage } from "./RatingMessagesPage";

const WAVE = "wave-1";
const BASE = `/api/v1/promotion/waves/${WAVE}/head/rater-messages`;
const PREPARE = `POST ${BASE}`;
const READ = `GET ${BASE}`;
const COMMISSIONS = "GET /api/v1/promotion/commission-sessions/mine";
const MESSAGE_PATH = `/promotion/rating-messages/${WAVE}`;
const EXPIRY = "2099-12-01T10:00:00Z";
const USER = { id: "team-head", roles: [], email: "head@example.test" };
const READY = {
  employeeId: "rater-1",
  employeeName: "Смирнова Софья",
  candidates: ["Иванов Семён", "Соколова Анна"],
  status: "Ready",
  recipient: "sofia+rating@example.test",
  subject: "Регистрация и круговая оценка",
  body: "Кандидаты: Иванов Семён, Соколова Анна.\nhttps://kalibr.test/accept-invitation#token=test-only",
  expiresAt: EXPIRY,
  version: 3,
} satisfies RatingMessage;
const WITHOUT_TEXT: RatingMessage = {
  employeeId: READY.employeeId,
  employeeName: READY.employeeName,
  candidates: READY.candidates,
  status: "PreviouslyIssued",
  recipient: READY.recipient,
  expiresAt: READY.expiresAt,
  version: READY.version,
};

function openPage(address = MESSAGE_PATH) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <LeaveGuardProvider>
            <Outlet />
          </LeaveGuardProvider>
        ),
        children: [
          {
            path: "/promotion/rating-messages/:waveId",
            element: <RatingMessagesPage />,
          },
          { path: "/promotion", element: <CommissionSessions /> },
        ],
      },
    ],
    {
      initialEntries:
        address === MESSAGE_PATH ? ["/promotion", address] : [address],
    },
  );
  render(
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  );
  return router;
}

beforeEach(() => {
  queryClient.clear();
  queryClient.setQueryData(currentUserQueryKey, USER);
  fakeApi.on("GET /api/v1/auth/me", () => Response.json(USER));
});

describe("manual rating messages (sprint 009 AC-4, AC-5, AC-10)", () => {
  it("prepares the message once on first display, supports delivery, and drops the draft after leaving", async () => {
    let first = true;
    fakeApi.on(PREPARE, () => {
      const row = first ? READY : WITHOUT_TEXT;
      first = false;
      return Response.json([row]);
    });
    fakeApi.on(COMMISSIONS, () => Response.json({ items: [], total: 0 }));
    openPage();
    const user = userEvent.setup();
    const field = await screen.findByRole("textbox", {
      name: "Текст сообщения",
    });
    expect(field).toHaveValue(READY.body);
    expect(fakeApi.calls(PREPARE)).toHaveLength(1);
    expect(fakeApi.calls(READ)).toHaveLength(0);

    const mailto = screen.getByRole("link", { name: "Подготовить письмо" });
    const url = new URL((mailto as HTMLAnchorElement).href);
    expect(url.protocol).toBe("mailto:");
    expect(decodeURIComponent(url.pathname)).toBe(READY.recipient);
    expect(url.searchParams.get("subject")).toBe(READY.subject);
    expect(url.searchParams.get("body")).toBe(
      READY.body.replaceAll("\n", "\r\n"),
    );
    expect(screen.queryByText(/письмо отправлено/i)).not.toBeInTheDocument();

    const copy = vi.spyOn(navigator.clipboard, "writeText");
    const copyButton = screen.getByRole("button", { name: "Копировать текст" });
    await user.click(copyButton);
    expect(copy).toHaveBeenCalledWith(READY.body);
    copy.mockRejectedValueOnce(new Error("Clipboard unavailable"));
    await user.click(copyButton);
    expect(
      await screen.findByText("Скопируйте выделенный текст вручную"),
    ).toBeInTheDocument();
    expect(field).toHaveFocus();
    expect((field as HTMLTextAreaElement).selectionEnd).toBe(READY.body.length);
    copy.mockRestore();

    await user.click(screen.getByRole("link", { name: "Карьерные переходы" }));
    expect(
      screen.queryByRole("textbox", { name: "Текст сообщения" }),
    ).not.toBeInTheDocument();
    openPage();
    expect(
      await screen.findByText("Предыдущая ссылка ещё действует."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Подготовить письмо" }),
    ).not.toBeInTheDocument();
    expect(fakeApi.calls(PREPARE)).toHaveLength(2);
  });

  it("asks before replacing a live link and refreshes only by GET after a 412", async () => {
    const absent: RatingMessage = {
      ...WITHOUT_TEXT,
      employeeId: "rater-2",
      employeeName: "Иванова Полина",
    };
    const replace = `POST ${BASE}/${absent.employeeId}`;
    fakeApi.on(PREPARE, () => Response.json([READY, absent]));
    fakeApi.on(replace, () => problem(412));
    fakeApi.on(READ, () =>
      Response.json([WITHOUT_TEXT, { ...absent, version: 4 }]),
    );
    openPage();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Создать новое приглашение" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Прежняя ссылка перестанет действовать/),
    ).toBeInTheDocument();
    expect(fakeApi.calls(replace)).toHaveLength(0);
    await user.click(
      within(dialog).getByRole("button", { name: "Создать приглашение" }),
    );

    expect(
      await screen.findByText(/Приглашение изменилось/),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Предыдущая ссылка ещё действует."),
    ).toBeInTheDocument();
    expect(fakeApi.calls(replace)[0]?.headers.get("If-Match")).toBe('"3"');
    expect(fakeApi.calls(READ)).toHaveLength(1);
    expect(fakeApi.calls(PREPARE)).toHaveLength(1);
    expect(
      screen.getByRole("textbox", { name: "Текст сообщения" }),
    ).toHaveValue(READY.body);
  });

  it("holds Back until the first preparation returns and protects uncopied messages across pages", async () => {
    const later = {
      ...READY,
      employeeId: "last",
      employeeName: "Другой оценивающий",
      body: "https://kalibr.test/accept-invitation#token=another-test-only",
    };
    const filler = Array.from(
      { length: PROMOTION_PAGE_SIZE - 1 },
      (_, index): RatingMessage => ({
        ...WITHOUT_TEXT,
        employeeId: `excluded-${index}`,
        employeeName: `Исключённый сотрудник ${index}`,
        status: "Excluded",
      }),
    );
    const response = deferred<Response>();
    fakeApi.on(PREPARE, () => response.promise);
    fakeApi.on(COMMISSIONS, () => Response.json({ items: [], total: 0 }));
    const router = openPage();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Круговая оценка" });
    await act(() => router.navigate(-1));
    expect(
      screen.getByRole("heading", { name: "Круговая оценка" }),
    ).toBeVisible();
    expect(screen.queryByRole("dialog", { name: MAIL_LOSS })).toBeNull();
    expect(browserWouldWarn()).toBe(true);

    await act(async () =>
      response.resolve(Response.json([READY, ...filler, later])),
    );
    const warning = await findConfirmation(MAIL_LOSS);
    await user.click(within(warning).getByRole("button", { name: "Остаться" }));
    await finishClosing(warning);
    expect(screen.getByLabelText("Текст сообщения")).toHaveValue(READY.body);
    expect(screen.queryByText(later.employeeName)).toBeNull();
    const copy = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Копировать текст" }));
    expect(copy).toHaveBeenLastCalledWith(READY.body);
    expect(browserWouldWarn()).toBe(true);

    await user.click(screen.getByTitle("2"));
    expect(await screen.findByText(later.employeeName)).toBeVisible();
    const mailto = screen.getByRole("link", { name: "Подготовить письмо" });
    mailto.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    });
    await user.click(mailto);
    expect(browserWouldWarn()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Копировать текст" }));
    expect(copy).toHaveBeenLastCalledWith(later.body);
    expect(browserWouldWarn()).toBe(false);
    await act(() => router.navigate(-1));
    expect(screen.queryByRole("dialog", { name: MAIL_LOSS })).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Круговая оценка" }),
    ).toBeNull();
    expect(fakeApi.calls(PREPARE)).toHaveLength(1);
    copy.mockRestore();
  });

  it.each(["registered", "expired"] as const)(
    "allows leaving a %s message without a temporary link that still works",
    async (kind) => {
      const expired = kind === "expired";
      const row = {
        ...READY,
        body: expired
          ? READY.body
          : "Оцените кандидатов: https://kalibr.test/promotion",
        expiresAt: expired ? "2000-01-01T10:00:00Z" : null,
      };
      fakeApi.on(PREPARE, () => Response.json([row]));
      fakeApi.on(COMMISSIONS, () => Response.json({ items: [], total: 0 }));
      const router = openPage();
      expect(await screen.findByText(READY.employeeName)).toBeVisible();
      if (expired) {
        expect(
          screen.queryByRole("button", { name: "Копировать текст" }),
        ).toBeNull();
      } else {
        expect(screen.getByLabelText("Текст сообщения")).toHaveValue(row.body);
      }
      expect(browserWouldWarn()).toBe(false);

      await act(() => router.navigate(-1));
      expect(screen.queryByRole("dialog", { name: MAIL_LOSS })).toBeNull();
      expect(
        screen.queryByRole("heading", { name: "Круговая оценка" }),
      ).toBeNull();
    },
  );

  it("exposes draft, review and missing-feedback actions through commission discovery", async () => {
    fakeApi.on(COMMISSIONS, () =>
      Response.json({
        items: [
          {
            unitId: "team",
            unitName: "Лаборатория",
            waveId: WAVE,
            session: { startsOn: "2026-03-01", stage: 3 },
            canPrepareRaterMessages: true,
            applicationsForReview: 0,
            feedbackMissing: 0,
          },
          {
            unitId: "team",
            unitName: "Лаборатория",
            waveId: "prior",
            session: { startsOn: "2025-03-01", stage: 6 },
            canPrepareRaterMessages: false,
            applicationsForReview: 0,
            feedbackMissing: 2,
          },
          {
            unitId: "team",
            unitName: "Лаборатория",
            waveId: "review",
            session: { startsOn: "2024-03-01", stage: 5 },
            canPrepareRaterMessages: false,
            applicationsForReview: 1,
            feedbackMissing: 0,
          },
        ],
        total: 3,
      }),
    );
    openPage("/promotion");

    expect(
      await screen.findByRole("link", {
        name: "Приглашения на круговую оценку",
      }),
    ).toHaveAttribute("href", MESSAGE_PATH);
    expect(
      screen
        .getAllByRole("link", { name: "Рейтинг кандидатов" })
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/promotion/commission/prior/team",
      "/promotion/commission/review/team",
    ]);
    expect(screen.getByText("Заявок на рассмотрении: 1")).toBeInTheDocument();
    expect(
      screen.getByText("Не подтвердили получение обратной связи: 2"),
    ).toBeInTheDocument();
  });
});
