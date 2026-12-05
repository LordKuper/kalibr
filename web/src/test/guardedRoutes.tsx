import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryRouter,
  Outlet,
  type RouteObject,
  RouterProvider,
} from "react-router";
import { expect } from "vitest";
import { LeaveGuardProvider } from "../app/leaveGuard";
import { Providers } from "../app/Providers";

export const MAIL_LOSS = "Закрыть подготовленный текст?";

export function renderGuardedRoutes(
  routes: RouteObject[],
  initialEntries: string[],
) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <LeaveGuardProvider>
            <Outlet />
          </LeaveGuardProvider>
        ),
        children: routes,
      },
    ],
    { initialEntries },
  );
  const view = render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, ...view };
}

export function browserWouldWarn() {
  const event = new Event("beforeunload", { cancelable: true });
  return !window.dispatchEvent(event);
}

export function dialogOf(element: HTMLElement) {
  const dialog = element.closest<HTMLElement>('[role="dialog"]');
  if (!dialog) throw new Error("Expected an element inside a dialog");
  return dialog;
}

export async function findConfirmation(title: string) {
  return dialogOf(
    await screen.findByText(title, { selector: ".ant-modal-confirm-title" }),
  );
}

function finishAnimation(dialog: HTMLElement) {
  fireEvent.animationEnd(dialog);
  fireEvent.transitionEnd(dialog);
}

export async function finishOpening(dialog: HTMLElement) {
  await waitFor(() => {
    finishAnimation(dialog);
    expect(dialog).toBeVisible();
  });
}

export async function finishClosing(dialog: HTMLElement) {
  await waitFor(() => {
    finishAnimation(dialog);
    expect(screen.queryAllByRole("dialog")).not.toContain(dialog);
  });
}
