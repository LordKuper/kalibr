import { Alert, App, Button, Flex, Input, Typography } from "antd";
import { useEffect, useId, useState } from "react";

const DATE_TIME = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "short",
});
const MAX_TIMEOUT = 2_147_483_647;

export interface PreparedMessage {
  recipient: string;
  subject: string;
  body: string;
  expiresAt?: string | null;
}

function mailtoOf({ recipient, subject, body }: PreparedMessage) {
  const at = recipient.lastIndexOf("@");
  const address =
    at < 0
      ? encodeURIComponent(recipient)
      : `${encodeURIComponent(recipient.slice(0, at))}@${encodeURIComponent(recipient.slice(at + 1))}`;
  const header = encodeURIComponent(subject.replace(/[\r\n]+/g, " "));
  const text = encodeURIComponent(body.replace(/\r\n|\r|\n/g, "\r\n"));
  return `mailto:${address}?subject=${header}&body=${text}`;
}

/** Displays the one text used for both clipboard and the draft in the user's mail client. */
export function PreparedMail({
  mail,
  inTable = false,
}: {
  mail: PreparedMessage;
  inTable?: boolean;
}) {
  const fieldId = useId();
  const { message } = App.useApp();
  const expiresAt = Date.parse(mail.expiresAt ?? "");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!(expiresAt > now)) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(expiresAt - Date.now(), MAX_TIMEOUT),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, now]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(mail.body);
      void message.success("Текст скопирован");
    } catch {
      const field = document.getElementById(fieldId);
      if (field instanceof HTMLTextAreaElement) {
        field.focus();
        field.select();
      }
      void message.info("Скопируйте выделенный текст вручную");
    }
  }

  if (expiresAt <= now) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Ссылка истекла"
        description="Подготовьте новую ссылку, чтобы передать её получателю."
      />
    );
  }

  return (
    <Flex vertical gap="small">
      <Typography.Text>Кому: {mail.recipient}</Typography.Text>
      <Typography.Text>Тема: {mail.subject}</Typography.Text>
      <Flex vertical gap="small">
        <label htmlFor={fieldId}>Текст сообщения</label>
        <Input.TextArea id={fieldId} value={mail.body} readOnly rows={5} />
      </Flex>
      {Number.isFinite(expiresAt) && (
        <Typography.Text type="secondary">
          Ссылка действует до {DATE_TIME.format(expiresAt)}
        </Typography.Text>
      )}
      {!inTable && (
        <Alert
          type="info"
          showIcon
          title="Скопируйте текст для передачи или откройте черновик в своей почтовой программе."
        />
      )}
      <Flex wrap gap="small">
        <Button
          type={inTable ? "link" : "default"}
          size={inTable ? "small" : undefined}
          onClick={() => void copy()}
        >
          Копировать текст
        </Button>
        <Button
          type={inTable ? "link" : "primary"}
          size={inTable ? "small" : undefined}
          href={mailtoOf(mail)}
        >
          Подготовить письмо
        </Button>
      </Flex>
    </Flex>
  );
}
