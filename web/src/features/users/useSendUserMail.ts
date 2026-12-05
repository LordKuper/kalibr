import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App } from "antd";
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { ifMatchOf } from "../../api/ifMatch";
import { unwrap } from "../../api/unwrap";
import { describeApiError } from "../../app/apiErrors";
import { destructiveConfirm } from "../../app/destructiveConfirm";
import { useMailPreparation } from "../../app/leaveGuard";
import { useMailSettings } from "../../app/useMailSettings";
import {
  type PreparedAccountMail,
  type UserResponse,
  usersQueryKey,
} from "./usersApi";

/**
 * Returns what tells the administrator whether an account e-mail went out. A failed send leaves the saved change in
 * place and has to be repeated, so it stays on screen until closed rather than in a passing toast.
 */
export function useMailReport() {
  const { message, modal } = App.useApp();
  return (mailSent: boolean | null, sentText: string) => {
    if (mailSent === false) {
      modal.warning({
        title: "Письмо не отправлено",
        content:
          "Почтовый сервер не принял письмо. Отправьте письмо повторно позже из меню пользователя.",
      });
    } else if (mailSent === true) {
      message.success(sentText);
    }
  };
}

const SENDING_KEY = "send-user-mail";

/**
 * Issues a replacement invitation or password-reset link. The server checks the account version.
 * The prepared text stays with the open screen because its link is returned only at issuance.
 */
export function useSendUserMail() {
  const { message, modal } = App.useApp();
  const prepareMail = useMailPreparation();
  const reportMail = useMailReport();
  const mailSettings = useMailSettings();
  const isManual = mailSettings.data?.smtpEnabled === false;
  const canSend = mailSettings.isSuccess && !mailSettings.isFetching;
  const confirmation = useRef<ReturnType<typeof modal.confirm> | null>(null);
  const [prepared, setPrepared] = useState<{
    mail: PreparedAccountMail;
    kind: "invitation" | "reset";
  }>();
  const queryClient = useQueryClient();
  useLayoutEffect(
    () => () => {
      const dialog = confirmation.current;
      confirmation.current = null;
      dialog?.destroy();
    },
    [],
  );
  const send = useMutation({
    mutationFn: async (user: UserResponse) => {
      const params = {
        path: { id: user.id },
        header: { "If-Match": ifMatchOf(user.version) },
      };
      const sent = unwrap(
        user.isInvited
          ? await api.POST("/api/v1/users/{id}/resend-invitation", { params })
          : await api.POST("/api/v1/users/{id}/send-password-reset", {
              params,
            }),
      );
      if (sent.preparedMail) {
        setPrepared({
          mail: sent.preparedMail,
          kind: user.isInvited ? "invitation" : "reset",
        });
      } else {
        reportMail(
          sent.mailSent,
          user.isInvited
            ? "Приглашение отправлено повторно"
            : "Ссылка для сброса пароля отправлена",
        );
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
    },
    onSettled: () => {
      message.destroy(SENDING_KEY);
      return queryClient.invalidateQueries({ queryKey: usersQueryKey });
    },
  });

  return {
    sendMail: (user: UserResponse) => {
      if (!canSend || send.isPending || prepared || confirmation.current)
        return;
      const dialog = modal.confirm({
        title: user.isInvited
          ? isManual
            ? "Создать новое приглашение?"
            : "Отправить приглашение повторно?"
          : isManual
            ? "Создать ссылку для сброса пароля?"
            : "Отправить ссылку для сброса пароля?",
        content: "Если прежняя ссылка ещё действует, она перестанет работать.",
        okText: isManual ? "Создать ссылку" : "Отправить",
        cancelText: "Отмена",
        ...destructiveConfirm(false, {}, true),
        onOk: () => {
          if (confirmation.current !== dialog) return;
          return prepareMail(() => send.mutateAsync(user)).catch(
            () => undefined,
          );
        },
        afterClose: () => {
          if (confirmation.current === dialog) confirmation.current = null;
        },
      });
      confirmation.current = dialog;
    },
    isSending: send.isPending,
    isManual,
    canSend,
    mailSettings,
    prepared,
    closePrepared: () => setPrepared(undefined),
  };
}
