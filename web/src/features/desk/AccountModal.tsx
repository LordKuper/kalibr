import { Typography } from "antd";
import type { ComponentProps } from "react";
import { AppModal } from "../../app/AppModal";
import type { useMailPreparation } from "../../app/leaveGuard";
import { useMailSettings } from "../../app/useMailSettings";
import type { PreparedAccountMail } from "../users/usersApi";
import { useMailReport } from "../users/useSendUserMail";
import { CreateAccountForm } from "./CreateAccountForm";
import type { UnitInvitationQuery } from "./useResendInvitation";

const TITLES: Record<UnitInvitationQuery["row"], string> = {
  Head: "Учётная запись руководителя",
  Hr: "Учётная запись HR",
};

interface AccountModalProps {
  /** The employee the account is created for and bound to. */
  employee: { id: string; fullName: string };
  assignment: UnitInvitationQuery;
  isUnitMissing: boolean;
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
  assignment,
  isUnitMissing,
  recipientChanged,
  prepareMail,
  submitAvailability,
  onPrepared,
  isCloseCurrent,
  onClose,
}: AccountModalProps) {
  const reportMail = useMailReport();
  const { data: settings } = useMailSettings();
  const isHr = assignment.row === "Hr";

  return (
    <AppModal
      open
      title={TITLES[assignment.row]}
      isCloseCurrent={isCloseCurrent}
      onCancel={onClose}
      footer={null}
    >
      <Typography.Paragraph>
        {isUnitMissing || recipientChanged
          ? `Черновик для сотрудника ${employee.fullName}.`
          : `У ${employee.fullName} нет учётной записи. Она будет создана ${isHr ? "с ролью «HR» и " : ""}с приглашением и привязана к сотруднику.`}
      </Typography.Paragraph>
      <CreateAccountForm
        employeeId={employee.id}
        roles={isHr ? ["Hr"] : undefined}
        assignment={assignment}
        isUnitMissing={isUnitMissing}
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
        onCancel={onClose}
      />
    </AppModal>
  );
}
