import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../api/queryClient";
import { Providers } from "../../app/Providers";
import { fakeApi, problem } from "../../test/fakeApi";
import { currentUserQueryKey } from "../auth/useCurrentUser";
import { CommissionSessions } from "./CommissionSessions";
import type { RatingMessage } from "./promotionApi";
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
  return render(
    <StrictMode>
      <Providers>
        <MemoryRouter initialEntries={[address]}>
          <Routes>
            <Route
              path="/promotion/rating-messages/:waveId"
              element={<RatingMessagesPage />}
            />
            <Route path="/promotion" element={<CommissionSessions />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    </StrictMode>,
  );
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
