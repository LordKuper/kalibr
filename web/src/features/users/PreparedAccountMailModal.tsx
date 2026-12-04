import { Button, Flex, Typography } from "antd";
import { AppModal } from "../../app/AppModal";
import { PreparedMail } from "../../app/PreparedMail";
import type { PreparedAccountMail } from "./usersApi";

export function PreparedAccountMailModal({
  mail,
  kind,
  onClose,
}: {
  mail: PreparedAccountMail;
  kind: "invitation" | "reset";
  onClose: () => void;
}) {
  return (
    <AppModal
      open
      title={
        kind === "invitation"
          ? "Приглашение пользователя"
          : "Восстановление доступа"
      }
      onCancel={onClose}
      footer={<Button onClick={onClose}>Закрыть</Button>}
    >
      <Flex vertical gap="middle">
        <Typography.Text>
          Проверьте личность получателя и передайте ссылку по доверенному
          каналу.
        </Typography.Text>
        <PreparedMail mail={mail} />
      </Flex>
    </AppModal>
  );
}
