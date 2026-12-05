import { App } from "antd";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { type Blocker, useBlocker } from "react-router";
import { LOGIN_PATH } from "./featureContract";

/** What a screen or dialog tells the guard about its edits. */
export interface LeaveEdits {
  /** Edits are not saved yet. */
  isUnsaved: boolean;
  /** A save is in flight: leaving waits for it. */
  isSaving?: boolean;
  /** Latest expiry of an uncopied one-time message on the screen. */
  mailExpiresAt?: number;
}

/** Edits of a screen with nothing to lose. */
export const NO_LEAVE_EDITS: LeaveEdits = { isUnsaved: false, isSaving: false };

interface LeaveGuard {
  setEdits: (id: string, edits: GuardEntry | undefined) => void;
  confirmLeave: (
    action: () => void,
    options?: { keepsPreparedMail?: boolean; isCurrent?: () => boolean },
  ) => void;
  leaveAfterSave: (action: () => void) => void;
  isPreparingMail: () => boolean;
}

type GuardEntry = LeaveEdits & { isPreparingMail?: boolean };
type RouterChoice = "proceed" | "reset";

/** A blocked location can reach the router before React commits its new blocker. */
interface BlockedNavigation {
  locationKey: string;
  previousBlocker: Blocker | undefined;
  choice?: RouterChoice;
}

const NO_GUARD: LeaveGuard = {
  setEdits: () => {},
  confirmLeave: (action, options) => {
    if (options?.isCurrent?.() !== false) action();
  },
  leaveAfterSave: (action) => action(),
  isPreparingMail: () => false,
};

const LeaveGuardContext = createContext<LeaveGuard>(NO_GUARD);

const DIALOG = {
  title: "Перейти без сохранения?",
  content:
    "Несохранённые правки будут потеряны. Чтобы их сохранить, останьтесь на экране.",
  leave: "Перейти без сохранения",
  stay: "Остаться",
};

const PREPARED_MAIL_DIALOG = {
  title: "Закрыть подготовленный текст?",
  content:
    "Текст с одноразовой ссылкой нельзя будет открыть снова. Если он вам ещё нужен, останьтесь и скопируйте его.",
  leave: "Уйти",
};

function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

/**
 * The single guard against losing edits or one-time messages when leaving an app screen or closing the tab.
 */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const { modal } = App.useApp();
  const edits = useRef(new Map<string, GuardEntry>());
  const [, rerender] = useReducer((tick: number) => tick + 1, 0);
  const openDialog = useRef<{
    kind: "local" | "router";
    instance: ReturnType<typeof modal.confirm>;
  } | null>(null);
  const pendingLocalLeave = useRef<(() => void) | null>(null);
  const isPassed = useRef(false);
  const committedBlocker = useRef<Blocker>(undefined);
  const pendingNavigation = useRef<BlockedNavigation | null>(null);

  useLayoutEffect(
    () => () => {
      const dialog = openDialog.current;
      openDialog.current = null;
      pendingLocalLeave.current = null;
      dialog?.instance.destroy();
    },
    [],
  );

  const isUnsaved = useCallback(
    () => [...edits.current.values()].some((entry) => entry.isUnsaved),
    [],
  );
  const isSaving = useCallback(
    () => [...edits.current.values()].some((entry) => entry.isSaving),
    [],
  );
  const isPreparingMail = useCallback(
    () => [...edits.current.values()].some((entry) => entry.isPreparingMail),
    [],
  );
  const hasPreparedMail = useCallback(() => {
    const now = Date.now();
    return [...edits.current.values()].some(
      (entry) => (entry.mailExpiresAt ?? 0) > now,
    );
  }, []);
  const isSavingNow = isSaving();
  const isGuarded = isUnsaved() || isSavingNow || hasPreparedMail();

  const setEdits = useCallback((id: string, next: GuardEntry | undefined) => {
    if (next) edits.current.set(id, next);
    else edits.current.delete(id);
    rerender();
  }, []);

  const ask = useCallback(
    (onLeave: () => void, onStay?: () => void, keepsPreparedMail = false) => {
      const losesMail = !keepsPreparedMail && hasPreparedMail();
      const losesEdits = isUnsaved();
      if (!losesMail && !losesEdits) {
        onLeave();
        return;
      }
      if (openDialog.current) {
        if (openDialog.current.kind === "local") onStay?.();
        return;
      }
      const dialog = losesMail ? PREPARED_MAIL_DIALOG : DIALOG;
      const instance = modal.confirm({
        title: dialog.title,
        content:
          losesMail && losesEdits
            ? `${dialog.content} Несохранённые правки будут потеряны.`
            : dialog.content,
        okText: dialog.leave,
        okType: "default",
        cancelText: DIALOG.stay,
        cancelButtonProps: { type: "primary" },
        autoFocusButton: "cancel",
        maskClosable: true,
        footer: (_, { OkBtn, CancelBtn }) => (
          <>
            <OkBtn />
            <CancelBtn />
          </>
        ),
        onOk: () => {
          if (openDialog.current?.instance !== instance) return;
          openDialog.current = null;
          return onLeave();
        },
        onCancel: () => {
          if (openDialog.current?.instance !== instance) return;
          openDialog.current = null;
          return onStay?.();
        },
        afterClose: () => {
          if (openDialog.current?.instance === instance)
            openDialog.current = null;
        },
      });
      openDialog.current = { kind: onStay ? "router" : "local", instance };
    },
    [hasPreparedMail, isUnsaved, modal],
  );

  const confirmLeave: LeaveGuard["confirmLeave"] = useCallback(
    (action, options) => {
      const leave = () => {
        if (options?.isCurrent?.() !== false)
          ask(action, undefined, options?.keepsPreparedMail);
      };
      if (isPreparingMail()) {
        pendingLocalLeave.current = leave;
        return;
      }
      pendingLocalLeave.current = null;
      leave();
    },
    [ask, isPreparingMail],
  );

  const leaveAfterSave = useCallback((action: () => void) => {
    isPassed.current = true;
    action();
    setTimeout(() => {
      isPassed.current = false;
    });
  }, []);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const passed = isPassed.current;
    isPassed.current = false;
    if (nextLocation.pathname === LOGIN_PATH) return false;
    if (
      nextLocation.pathname === currentLocation.pathname &&
      nextLocation.search === currentLocation.search
    ) {
      return false;
    }
    const shouldBlock =
      hasPreparedMail() ||
      isPreparingMail() ||
      (!passed && (isUnsaved() || isSaving()));
    if (shouldBlock) {
      pendingNavigation.current = {
        locationKey: nextLocation.key,
        previousBlocker: committedBlocker.current,
      };
    }
    return shouldBlock;
  });
  useLayoutEffect(() => {
    committedBlocker.current = blocker;
  }, [blocker]);

  const latestBlock = useCallback(() => {
    const current = committedBlocker.current;
    const pending = pendingNavigation.current;
    if (
      current?.state === "blocked" &&
      pending &&
      current !== pending.previousBlocker &&
      current.location.key === pending.locationKey
    ) {
      return current;
    }
    return undefined;
  }, []);

  const choose = useCallback(
    (choice: RouterChoice) => {
      const pending = pendingNavigation.current;
      if (!pending) return;
      const latest = latestBlock();
      if (latest) {
        pendingNavigation.current = null;
        latest[choice]();
      } else {
        pending.choice = choice;
      }
    },
    [latestBlock],
  );

  useEffect(() => {
    if (isSavingNow || isSaving()) return;
    const leave = pendingLocalLeave.current;
    pendingLocalLeave.current = null;
    if (blocker.state === "blocked") {
      if (!latestBlock()) return;
      const choice = pendingNavigation.current?.choice;
      if (choice) choose(choice);
      else
        ask(
          () => choose("proceed"),
          () => choose("reset"),
        );
    } else leave?.();
  }, [ask, blocker, choose, isSaving, isSavingNow, latestBlock]);

  useLayoutEffect(() => {
    if (!isGuarded) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (isUnsaved() || isSaving() || hasPreparedMail())
        warnBeforeUnload(event);
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasPreparedMail, isGuarded, isSaving, isUnsaved]);

  const guard = useMemo(
    () => ({ setEdits, confirmLeave, leaveAfterSave, isPreparingMail }),
    [setEdits, confirmLeave, leaveAfterSave, isPreparingMail],
  );
  return (
    <LeaveGuardContext.Provider value={guard}>
      {children}
    </LeaveGuardContext.Provider>
  );
}

/**
 * Registers the caller's edits with the guard until it unmounts (nothing without an argument) and returns the ways to
 * leave: `confirmLeave` checks for edits or prepared mail, and `leaveAfterSave` skips the form's own warning.
 */
export function useLeaveGuard(registered?: LeaveEdits) {
  const guard = useContext(LeaveGuardContext);
  const id = useId();
  const isUnsaved = registered?.isUnsaved;
  const isSaving = registered?.isSaving;
  const mailExpiresAt = registered?.mailExpiresAt;
  const { setEdits } = guard;
  useLayoutEffect(() => {
    if (isUnsaved === undefined) return;
    setEdits(id, { isUnsaved, isSaving, mailExpiresAt });
    return () => setEdits(id, undefined);
  }, [id, isUnsaved, isSaving, mailExpiresAt, setEdits]);

  const { confirmLeave, leaveAfterSave, isPreparingMail } = guard;
  return { confirmLeave, leaveAfterSave, isPreparingMail };
}

/**
 * Holds navigation from the start of issuance until React commits the response or error. A component showing
 * the response can register its one-time mail before the blocker resumes the pending navigation.
 */
export function useMailPreparation() {
  const { setEdits } = useContext(LeaveGuardContext);
  const id = useId();
  const inFlight = useRef(0);
  const [completion, finish] = useReducer((current: number) => current + 1, 0);

  useLayoutEffect(() => {
    if (completion !== 0 && inFlight.current === 0) setEdits(id, undefined);
  }, [completion, id, setEdits]);
  useLayoutEffect(() => () => setEdits(id, undefined), [id, setEdits]);

  return useCallback(
    async (issue: () => Promise<unknown>) => {
      inFlight.current += 1;
      setEdits(id, { isUnsaved: false, isSaving: true, isPreparingMail: true });
      try {
        await issue();
      } finally {
        inFlight.current -= 1;
        if (inFlight.current === 0) finish();
      }
    },
    [id, setEdits],
  );
}
