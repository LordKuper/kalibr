import { Typography } from "antd";
import type { ComponentProps } from "react";
import { AppModal } from "../../app/AppModal";
import { useLeaveGuard, type useMailPreparation } from "../../app/leaveGuard";
import { useMailSettings } from "../../app/useMailSettings";
import type { PreparedAccountMail } from "../users/usersApi";
import { useMailReport } from "../users/useSendUserMail";
import { CreateAccountForm } from "./CreateAccountForm";

/** Whose account the dialog creates: the unit's head, or its assigned HR. */
export type AccountAddressee = "head" | "hr";

const TITLES: Record<AccountAddressee, string> = {
  head: "Учётная запись руководителя",
  hr: "Учётная запись HR",
};

interface AccountModalProps {
  /** The employee the account is created for and bound to. */
  employee: { id: string; fullName: string };
  /** An HR's account gets the role «HR», without which the assignment does not act. */
  addressee: AccountAddressee;
  recipientChanged: boolean;
  prepareMail: ReturnType<typeof useMailPreparation>;
  submitAvailability: ComponentProps<
    typeof CreateAccountForm
  >["submitAvailability"];
  onPrepared: (mail: PreparedAccountMail) => void;
  isCloseCurrent: () => boolean;
  onClose: () => void;
}

/** Dialog that creates the account of a unit's head or HR with an invitation. Mount it only while it is shown. */
export function AccountModal({
  employee,
  addressee,
  recipientChanged,
  prepareMail,
  submitAvailability,
  onPrepared,
  isCloseCurrent,
  onClose,
}: AccountModalProps) {
  const reportMail = useMailReport();
  const { confirmLeave } = useLeaveGuard();
  const { data: settings } = useMailSettings();
  const isHr = addressee === "hr";

  return (
    <AppModal
      open
      title={TITLES[addressee]}
      isCloseCurrent={isCloseCurrent}
      onCancel={onClose}
      footer={null}
    >
      <Typography.Paragraph>
        {recipientChanged
          ? `Черновик для сотрудника ${employee.fullName}.`
          : `У ${employee.fullName} нет учётной записи. Она будет создана ${isHr ? "с ролью «HR» и " : ""}с приглашением и привязана к сотруднику.`}
      </Typography.Paragraph>
      <CreateAccountForm
        employeeId={employee.id}
        roles={isHr ? ["Hr"] : undefined}
        prepareMail={prepareMail}
        submitAvailability={submitAvailability}
        submitLabel={
          settings?.smtpEnabled === false
            ? "Создать и подготовить приглашение"
            : "Создать и отправить приглашение"
        }
        onCreated={(account) => {
          if (account.preparedMail) {
            onPrepared(account.preparedMail);
            return;
          }
          onClose();
          reportMail(
            account.mailSent,
            "Учётная запись создана, приглашение отправлено",
          );
        }}
        onCancel={() => {
          if (recipientChanged)
            confirmLeave(onClose, { isCurrent: isCloseCurrent });
          else onClose();
        }}
      />
    </AppModal>
  );
}
