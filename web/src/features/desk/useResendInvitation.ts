import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App } from "antd";
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { ifMatchOf } from "../../api/ifMatch";
import { deskQueryKey } from "../../api/queryClient";
import type { components } from "../../api/schema";
import { unwrap } from "../../api/unwrap";
import { describeApiError } from "../../app/apiErrors";
import { destructiveConfirm } from "../../app/destructiveConfirm";
import { useMailPreparation } from "../../app/leaveGuard";
import { useMailSettings } from "../../app/useMailSettings";
import { type PreparedAccountMail, usersQueryKey } from "../users/usersApi";

type DeskInvitation = components["schemas"]["DeskInvitation"];

export interface UnitInvitationQuery {
  unitId: string;
  row: NonNullable<components["schemas"]["InvitationAssignmentRow"]>;
  sourceUnitId?: string;
}

interface UnitInvitationAssignment {
  query: UnitInvitationQuery;
  isCurrent: () => Promise<boolean>;
}

const SENDING_KEY = "desk-resend-invitation";

/** What the desk needs to send invitations again. */
export interface InvitationResend {
  /** Confirm a replacement, checking the assignment as well when opened from a unit. */
  send: (
    invitation: DeskInvitation,
    assignment?: UnitInvitationAssignment,
  ) => void;
  /** The account a send is running for; every other send waits until it ends. */
  sendingAccountId: string | null;
  isManual: boolean;
  canSend: boolean;
  resendLabel: string;
  mailSettings: ReturnType<typeof useMailSettings>;
  prepared: PreparedAccountMail | undefined;
  closePrepared: () => void;
}

/**
 * Sends an invitation again from the desk with the account version the desk read. The new link is issued whether or
 * not the mail server accepts the letter, so the item leaves the desk either way; a refused letter stays on screen
 * until closed because a passing toast is easy to miss. A refusal (stale version, blocked account) is reported and the
 * desk reread; nothing is retried by itself. One send at a time: the server answers only after the mail server does.
 */
export function useResendInvitation(
  canIssue?: () => boolean,
): InvitationResend {
  const { message, modal } = App.useApp();
  const prepareMail = useMailPreparation();
  const mailSettings = useMailSettings();
  const isManual = mailSettings.data?.smtpEnabled === false;
  const canSend = mailSettings.isSuccess && !mailSettings.isFetching;
  const unavailableLabel = mailSettings.isError
    ? "Выдача ссылки недоступна"
    : "Уточняем режим доставки…";
  const confirmation = useRef<ReturnType<typeof modal.confirm> | null>(null);
  const [prepared, setPrepared] = useState<PreparedAccountMail>();
  const queryClient = useQueryClient();
  useLayoutEffect(
    () => () => {
      const dialog = confirmation.current;
      confirmation.current = null;
      dialog?.destroy();
    },
    [],
  );
  const resend = useMutation({
    mutationFn: async ({
      invitation,
      query,
    }: {
      invitation: DeskInvitation;
      query?: UnitInvitationQuery;
    }) => {
      const account = unwrap(
        await api.POST("/api/v1/users/{id}/resend-invitation", {
          params: {
            path: { id: invitation.accountId },
            query,
            header: { "If-Match": ifMatchOf(invitation.version) },
          },
        }),
      );
      if (account.preparedMail) {
        setPrepared(account.preparedMail);
      } else if (account.mailSent === false) {
        modal.warning({
          title: "Письмо не отправлено",
          content: `Почтовый сервер не принял письмо, поэтому ${account.email} приглашения не получит. Отправьте приглашение повторно позже из раздела «Администрирование → Пользователи» (меню «⋮» в строке учётной записи).`,
        });
      } else if (account.mailSent === true) {
        message.success(`Приглашение отправлено повторно: ${account.email}`);
      }
    },
    onMutate: () => {
      message.loading({
        key: SENDING_KEY,
        content: isManual ? "Подготовка ссылки…" : "Отправка письма…",
        duration: 0,
      });
    },
    onError: (error) => {
      message.error(describeApiError(error));
      void queryClient.invalidateQueries({ queryKey: deskQueryKey });
    },
    onSettled: () => {
      message.destroy(SENDING_KEY);
      return queryClient.invalidateQueries({ queryKey: usersQueryKey });
    },
  });

  return {
    send: (invitation, assignment) => {
      if (
        !canSend ||
        resend.isPending ||
        prepared ||
        confirmation.current ||
        canIssue?.() === false
      )
        return;
      const releaseConfirmation = () => {
        if (confirmation.current === dialog) confirmation.current = null;
      };
      const dialog = modal.confirm({
        title: isManual
          ? "Создать новое приглашение?"
          : "Отправить приглашение повторно?",
        content: "Если прежняя ссылка ещё действует, она перестанет работать.",
        okText: isManual ? "Создать ссылку" : "Отправить",
        cancelText: "Отмена",
        ...destructiveConfirm(false, {}, true),
        onOk: async () => {
          if (confirmation.current !== dialog || canIssue?.() === false) return;
          if (assignment) {
            const current = await assignment.isCurrent();
            if (confirmation.current !== dialog || canIssue?.() === false)
              return;
            if (!current) {
              message.warning(
                "Проверьте текущего получателя и откройте приглашение заново из нужной строки.",
              );
              return;
            }
          }
          return prepareMail(() =>
            resend.mutateAsync({ invitation, query: assignment?.query }),
          ).catch(() => undefined);
        },
        onCancel: releaseConfirmation,
        afterClose: releaseConfirmation,
      });
      confirmation.current = dialog;
    },
    sendingAccountId: resend.isPending
      ? (resend.variables?.invitation.accountId ?? null)
      : null,
    isManual,
    canSend,
    resendLabel: !canSend
      ? unavailableLabel
      : isManual
        ? "Создать приглашение"
        : "Отправить приглашение повторно",
    mailSettings,
    prepared,
    closePrepared: () => setPrepared(undefined),
  };
}
