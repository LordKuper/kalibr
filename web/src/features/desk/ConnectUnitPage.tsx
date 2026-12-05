import { useQuery } from "@tanstack/react-query";
import {
  theme as antdTheme,
  Button,
  Card,
  Flex,
  Skeleton,
  Tag,
  Typography,
} from "antd";
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../../api/ApiError";
import { ErrorAlert } from "../../app/ErrorAlert";
import { useLeaveGuard, useMailPreparation } from "../../app/leaveGuard";
import { OrgUnitSelect } from "../org-structure/OrgUnitSelect";
import { UnitHrModal } from "../org-structure/UnitHrModal";
import { UnitPositionsModal } from "../org-structure/UnitPositionsModal";
import { PreparedAccountMailModal } from "../users/PreparedAccountMailModal";
import { useBlockUser } from "../users/useBlockUser";
import type { PreparedAccountMail } from "../users/usersApi";
import { AccountModal } from "./AccountModal";
import { AssignHeadModal } from "./AssignHeadModal";
import { type UnitSetup, unitSetupQuery } from "./deskApi";
import { deskPaths, INVITATION_RECIPIENT_CHANGED } from "./deskTexts";
import { LinkButton } from "./LinkButton";
import { CompactAlert, ContextLine } from "./ScenarioContext";
import { LoadFailure, ScenarioPage } from "./ScenarioPage";
import {
  type InvitationResend,
  type UnitInvitationQuery,
  useResendInvitation,
} from "./useResendInvitation";

type Row = UnitSetup["rows"][number];
type Account = NonNullable<UnitSetup["headAccount"]>;
type AccountRow = "HeadAccount" | "HrAccount";
type Dialog = "head" | "hr" | "positions" | null;

interface AccountRecipient {
  assignment: UnitInvitationQuery;
  employee: { id: string; fullName: string };
}

interface AccountDialog {
  recipient: AccountRecipient;
  isPrepared: boolean;
}

function accountTarget(data: UnitSetup, row: AccountRow) {
  if (row === "HeadAccount") {
    return {
      employee: data.head,
      account: data.headAccount,
      hrUnitId: undefined,
    };
  }
  const { hr } = data;
  return {
    employee: hr && { id: hr.employeeId, fullName: hr.name },
    account: hr?.account,
    hrUnitId: hr?.orgUnitId,
  };
}

interface RowContent {
  value: ReactNode;
  note?: string;
  action?: ReactNode;
}

const ROW_TITLES: Record<Row["row"], string> = {
  Head: "Руководитель",
  HeadAccount: "Учётная запись руководителя",
  Hr: "Ответственный HR",
  HrAccount: "Учётная запись HR",
  Positions: "Перечень должностей",
};

const WAITING_TAGS: Partial<Record<Row["row"], string>> = {
  HeadAccount: "Ждёт руководителя",
  HrAccount: "Ждёт HR",
};

const WAITING_TEXTS: Partial<Record<Row["row"], string>> = {
  HeadAccount: "Появится после назначения руководителя.",
  HrAccount: "Появится после закрепления HR.",
};

const MISSING_TEXTS: Record<Row["row"], string> = {
  Head: "руководителя",
  HeadAccount: "учётной записи руководителя",
  Hr: "ответственного HR",
  HrAccount: "учётной записи HR",
  Positions: "перечня должностей",
};

/** «Нет руководителя, ответственного HR и перечня должностей.» for the rows that lack something. */
function missingText(rows: readonly Row[]): string {
  const names = rows
    .filter((row) => row.status === "Missing")
    .map((row) => MISSING_TEXTS[row.row]);
  const last = names.pop();
  return `Нет ${names.length > 0 ? `${names.join(", ")} и ` : ""}${last}.`;
}

const NO_CANDIDATES_NOTE =
  "некого закрепить: нужен работающий сотрудник с действующей учётной записью и ролью «HR». Выдайте роль в разделе «Пользователи», проверив привязку записи к сотруднику.";

const HR_INACTIVE_CAUSES: Record<Account["state"], string> = {
  None: "у него нет учётной записи",
  Invited: "его учётная запись не приняла приглашение",
  Blocked: "его учётная запись заблокирована",
  NoHrRole: "у его учётной записи нет роли «HR»",
  Active: "его учётная запись не может действовать",
};

const ACCOUNT_STATES: Record<Account["state"], string> = {
  None: "нет учётной записи",
  Invited: "Приглашена: пароль не задан, вход невозможен",
  Blocked: "Заблокирована: вход невозможен",
  NoHrRole: "Нет роли «HR»: закрепление не действует",
  Active: "Действует",
};

/** «Подключить подразделение»: what the unit lacks to work, row by row, and the action that closes each gap on the spot. */
export function ConnectUnitPage() {
  const { unitId } = useParams();
  return <ConnectUnit key={unitId} unitId={unitId} />;
}

function ConnectUnit({ unitId }: { unitId?: string }) {
  const setup = useQuery({
    ...unitSetupQuery(unitId ?? ""),
    enabled: unitId !== undefined,
  });
  const [lastAvailability, setLastAvailability] = useState<
    "available" | "missing" | "denied"
  >();
  const [accountDialog, setAccountDialog] = useState<AccountDialog>();
  const status = setup.error instanceof ApiError ? setup.error.status : null;
  let availability = lastAvailability;
  if (setup.isSuccess) availability = "available";
  if (status === 404) availability = "missing";
  if (status === 401 || status === 403) availability = "denied";
  if (availability !== lastAvailability) setLastAvailability(availability);

  const isUnitMissing = availability === "missing";
  const hasDraft = accountDialog?.isPrepared === false;
  const resetView = availability === "denied" || (isUnitMissing && !hasDraft);
  if (resetView && accountDialog) setAccountDialog(undefined);

  return (
    <ConnectUnitView
      key={resetView ? "unavailable" : "available"}
      unitId={unitId}
      data={availability === "available" ? setup.data : undefined}
      error={setup.error}
      isUnitMissing={isUnitMissing}
      accountDialog={accountDialog}
      setAccountDialog={setAccountDialog}
      readSetup={async () => {
        const result = await setup.refetch();
        return result.isSuccess && result.fetchStatus === "idle"
          ? result.data
          : undefined;
      }}
    />
  );
}

interface ConnectUnitViewProps {
  unitId?: string;
  data?: UnitSetup;
  error: Error | null;
  isUnitMissing: boolean;
  accountDialog?: AccountDialog;
  setAccountDialog: Dispatch<SetStateAction<AccountDialog | undefined>>;
  readSetup: () => Promise<UnitSetup | undefined>;
}

function ConnectUnitView({
  unitId,
  data,
  error,
  isUnitMissing,
  accountDialog,
  setAccountDialog,
  readSetup,
}: ConnectUnitViewProps) {
  const navigate = useNavigate();
  const onRetry = () => void readSetup();
  const { isPreparingMail } = useLeaveGuard();
  const prepareMail = useMailPreparation();
  const canIssueOnScreen = useRef(false);
  const canIssueInvitation = () =>
    canIssueOnScreen.current && !isPreparingMail();
  const [creatingFor, setCreatingFor] = useState<AccountRecipient>();
  const [prepared, setPrepared] = useState<{
    recipient: AccountRecipient;
    mail: PreparedAccountMail;
  }>();
  const dialogRecipient = accountDialog?.recipient;
  const activeRecipient = useRef<AccountRecipient>(undefined);
  const resend = useResendInvitation(
    () => !activeRecipient.current && canIssueInvitation(),
  );
  useLayoutEffect(() => {
    activeRecipient.current = dialogRecipient;
    return () => {
      activeRecipient.current = undefined;
    };
  }, [dialogRecipient]);

  const mail = prepared?.mail ?? resend.prepared;
  const canIssue = !!data && !error && !mail;
  useLayoutEffect(() => {
    canIssueOnScreen.current = canIssue;
    return () => {
      canIssueOnScreen.current = false;
    };
  }, [canIssue]);
  const invitationStatus = mail
    ? "Чтобы выдать новое приглашение, закройте окно с предыдущим."
    : creatingFor || resend.sendingAccountId !== null
      ? "Дождитесь завершения выдачи предыдущего приглашения."
      : undefined;
  const recipient = accountDialog?.isPrepared ? undefined : dialogRecipient;
  const currentEmployeeId =
    recipient?.assignment.row === "Head"
      ? data?.head?.id
      : data?.hr?.employeeId;
  const recipientChanged =
    !!recipient &&
    !!data &&
    (recipient.employee.id !== currentEmployeeId ||
      (recipient.assignment.row === "Hr" &&
        (recipient.assignment.sourceUnitId ?? recipient.assignment.unitId) !==
          data.hr?.orgUnitId));

  function closeAccount(target: AccountRecipient) {
    setAccountDialog((current) =>
      current?.recipient === target ? undefined : current,
    );
    setPrepared((current) =>
      current?.recipient === target ? undefined : current,
    );
  }

  return (
    <ScenarioPage title="Подключить подразделение">
      <ContextLine>
        <Typography.Text strong id="connect-unit-label">
          Подразделение
        </Typography.Text>
        <div className="context-select">
          <OrgUnitSelect
            value={isUnitMissing ? undefined : unitId}
            excludedSubtreeRoot={isUnitMissing ? unitId : undefined}
            placeholder="Выберите подразделение"
            disabled={resend.sendingAccountId !== null}
            onChange={(id) => id && void navigate(deskPaths.connectUnitOf(id))}
          />
        </div>
        {data && (
          <Typography.Text type="secondary">
            {data.unit.map((part) => part.name).join(" → ")}
          </Typography.Text>
        )}
      </ContextLine>
      {resend.sendingAccountId !== null && (
        <Typography.Text type="secondary">
          {resend.isManual
            ? "Пока ссылка готовится, выбрать другое подразделение или создать другое приглашение нельзя."
            : "Пока идёт отправка письма, выбор подразделения и повторная отправка в других строках недоступны."}
        </Typography.Text>
      )}
      {invitationStatus && resend.sendingAccountId === null && (
        <Typography.Text type="secondary" role="status">
          {invitationStatus}
        </Typography.Text>
      )}
      {!unitId && (
        <Typography.Text type="secondary">
          Выберите подразделение, чтобы увидеть, чего ему не хватает.
        </Typography.Text>
      )}
      {unitId &&
        !data &&
        (error ? (
          <LoadFailure
            title="Не удалось загрузить подразделение"
            error={error}
            onRetry={onRetry}
          />
        ) : (
          <Skeleton active />
        ))}
      {unitId && data && (
        <>
          {error && (
            <ErrorAlert
              title="Не удалось обновить данные подразделения"
              error={error}
              onRetry={onRetry}
            />
          )}
          <SetupRows
            unitId={unitId}
            data={data}
            readSetup={readSetup}
            resend={resend}
            isCurrent={!error}
            isInvitationBlocked={invitationStatus !== undefined || !!recipient}
            onOpenAccount={(next) => {
              if (!activeRecipient.current && canIssueInvitation())
                setAccountDialog({ recipient: next, isPrepared: false });
            }}
          />
        </>
      )}
      {recipient && (
        <AccountModal
          key={recipient.employee.id}
          {...recipient}
          isUnitMissing={isUnitMissing}
          recipientChanged={recipientChanged}
          submitAvailability={{
            disabledReason: recipientChanged
              ? INVITATION_RECIPIENT_CHANGED
              : error
                ? "Обновите данные подразделения, чтобы выдать приглашение."
                : creatingFor !== recipient
                  ? invitationStatus
                  : undefined,
            canSubmit: () =>
              !recipientChanged &&
              activeRecipient.current === recipient &&
              canIssueInvitation(),
          }}
          prepareMail={async (issue) => {
            setCreatingFor(recipient);
            try {
              await prepareMail(issue);
            } finally {
              setCreatingFor(undefined);
            }
          }}
          isCloseCurrent={() => activeRecipient.current === recipient}
          onPrepared={(issued) => {
            if (activeRecipient.current !== recipient) return;
            setAccountDialog((current) =>
              current?.recipient === recipient
                ? { recipient, isPrepared: true }
                : current,
            );
            setPrepared({ recipient, mail: issued });
          }}
          onClose={() => closeAccount(recipient)}
        />
      )}
      {mail && (
        <PreparedAccountMailModal
          mail={mail}
          kind="invitation"
          onClose={
            prepared
              ? () => closeAccount(prepared.recipient)
              : resend.closePrepared
          }
        />
      )}
    </ScenarioPage>
  );
}

interface SetupRowsProps {
  unitId: string;
  data: UnitSetup;
  readSetup: () => Promise<UnitSetup | undefined>;
  resend: InvitationResend;
  isCurrent: boolean;
  isInvitationBlocked: boolean;
  onOpenAccount: (recipient: AccountRecipient) => void;
}

function SetupRows({
  unitId,
  data,
  readSetup,
  resend,
  isCurrent,
  isInvitationBlocked,
  onOpenAccount,
}: SetupRowsProps) {
  const { token } = antdTheme.useToken();
  const [dialog, setDialog] = useState<Dialog>(null);
  const confirmBlock = useBlockUser();
  const unit = { id: unitId, name: data.unit.at(-1)?.name ?? "" };
  const gaps = data.rows.filter((row) => row.status === "Missing").length;
  const hasInvitedAccount =
    data.headAccount?.state === "Invited" ||
    data.hr?.account?.state === "Invited";
  const close = () => setDialog(null);
  const open = (target: Dialog, label: string) => (
    <Button onClick={() => setDialog(target)}>{label}</Button>
  );

  function accountAction(
    row: AccountRow,
    { employee, account, hrUnitId }: ReturnType<typeof accountTarget>,
  ): ReactNode {
    if (!account) return null;
    const assignment: UnitInvitationQuery = {
      unitId,
      row: row === "HeadAccount" ? "Head" : "Hr",
      sourceUnitId: hrUnitId === unitId ? undefined : hrUnitId,
    };
    if (account.state === "None") {
      return (
        employee && (
          <Button onClick={() => onOpenAccount({ assignment, employee })}>
            {resend.isManual
              ? "Создать и подготовить приглашение"
              : "Создать и отправить приглашение"}
          </Button>
        )
      );
    }
    if (account.id === null || account.version === null) return null;
    const { id, email, version } = account;
    if (account.state === "Invited" && employee) {
      return (
        <Button
          disabled={!resend.canSend || isInvitationBlocked}
          loading={resend.sendingAccountId === id}
          onClick={() =>
            resend.send(
              { accountId: id, version },
              {
                query: assignment,
                isCurrent: async () => {
                  const latest = await readSetup();
                  if (!latest) return false;
                  const current = accountTarget(latest, row);
                  return (
                    current.employee?.id === employee.id &&
                    current.hrUnitId === hrUnitId &&
                    current.account?.state === "Invited" &&
                    current.account.id === id &&
                    current.account.version === version
                  );
                },
              },
            )
          }
        >
          {resend.resendLabel}
        </Button>
      );
    }
    if (account.state === "Blocked") {
      return (
        <Button
          onClick={() =>
            confirmBlock({ id, email: email ?? "", version, isBlocked: true })
          }
        >
          Разблокировать
        </Button>
      );
    }
    if (account.state === "NoHrRole") {
      return <LinkButton to={deskPaths.users}>Пользователи</LinkButton>;
    }
    return null;
  }

  function describeHr(row: Row): RowContent {
    const { hr } = data;
    if (!hr) {
      if (row.reason === "NoHrCandidates") {
        return {
          value: "Не назначен",
          note: NO_CANDIDATES_NOTE,
          action: <LinkButton to={deskPaths.users}>Пользователи</LinkButton>,
        };
      }
      return {
        value: "Не назначен: ни своего, ни унаследованного закрепления",
        action: open("hr", "Закрепить HR"),
      };
    }
    const value =
      hr.orgUnitId === unitId
        ? hr.name
        : `${hr.name} (унаследован из «${hr.orgUnitName}»)`;
    if (row.status === "Ready") return { value };
    const why = HR_INACTIVE_CAUSES[hr.account?.state ?? "None"];
    return {
      value: `Закреплён: ${value}, но ${why} и действовать не может, поэтому ответственного HR нет`,
      action: open("hr", "Закрепить другого HR"),
    };
  }

  function describePositions(row: Row): RowContent {
    const { own, inherited } = data.positions;
    if (row.status === "Ready") {
      return {
        value: `Своих: ${own.length} (${own.map((position) => position.name).join(", ") || "—"}) · унаследованных: ${inherited.length}`,
        action: open("positions", "Изменить перечень"),
      };
    }
    return {
      value: `Пуст: ни своих, ни унаследованных должностей, а сотрудников ${data.employees}`,
      note:
        data.employees === 0
          ? "В подразделении нет сотрудников, поэтому на рабочем столе этого пункта нет."
          : undefined,
      action: open("positions", "Добавить должность"),
    };
  }

  function describe(row: Row): RowContent {
    switch (row.row) {
      case "Head":
        return data.head
          ? { value: data.head.fullName }
          : {
              value: "Не назначен",
              note: `Руководителем может быть только работающий сотрудник этого подразделения. Сотрудников: ${data.employees}.`,
              action: open("head", "Назначить руководителя"),
            };
      case "HeadAccount":
      case "HrAccount": {
        const target = accountTarget(data, row.row);
        const { account } = target;
        return {
          value: account?.email
            ? `${account.email} — ${ACCOUNT_STATES[account.state]}`
            : "Нет учётной записи",
          action: accountAction(row.row, target),
        };
      }
      case "Hr":
        return describeHr(row);
      case "Positions":
        return describePositions(row);
    }
  }

  return (
    <Flex vertical gap="middle">
      {gaps === 0 ? (
        <CompactAlert
          type="success"
          lead="Подразделение подключено."
          text="Пробелов нет: руководитель, ответственный HR, должности и действующие учётные записи на месте."
        />
      ) : (
        <CompactAlert
          type="warning"
          lead={`Не хватает: ${gaps} из ${data.rows.length}.`}
          text={missingText(data.rows)}
        />
      )}
      {resend.mailSettings.error && hasInvitedAccount && (
        <ErrorAlert
          title="Не удалось загрузить параметры доставки"
          error={resend.mailSettings.error}
          onRetry={() => void resend.mailSettings.refetch()}
        />
      )}
      {!resend.canSend && !resend.mailSettings.isError && hasInvitedAccount && (
        <Typography.Text
          role="status"
          style={{
            color: token.colorTextTertiary,
            fontSize: token.fontSizeSM,
            lineHeight: token.lineHeightSM,
          }}
        >
          {resend.resendLabel}
        </Typography.Text>
      )}
      <Card size="small" data-tour="connect-rows">
        <Flex vertical>
          {data.rows.map((row, index) => {
            const { value, note, action } = describe(row);
            const isWaiting = row.status === "Waiting";
            return (
              <Flex
                key={row.row}
                vertical
                gap="small"
                style={{
                  paddingBlock: "var(--ant-padding-xs)",
                  borderTop:
                    index === 0
                      ? undefined
                      : "var(--ant-line-width) var(--ant-line-type) var(--ant-color-border-secondary)",
                }}
              >
                <Flex justify="space-between" align="center" gap="small" wrap>
                  <Flex align="center" gap="small" wrap>
                    <Typography.Text strong>
                      {ROW_TITLES[row.row]}
                    </Typography.Text>
                    <StatusTag row={row} />
                  </Flex>
                  {isCurrent && !isWaiting && action}
                </Flex>
                <Typography.Text>
                  {isWaiting
                    ? WAITING_TEXTS[row.row]
                    : [value, note].filter(Boolean).join(" · ")}
                </Typography.Text>
              </Flex>
            );
          })}
        </Flex>
      </Card>
      {dialog === "head" && <AssignHeadModal unitId={unitId} onClose={close} />}
      {dialog === "hr" && <UnitHrModal unit={unit} onClose={close} />}
      {dialog === "positions" && (
        <UnitPositionsModal unit={unit} onClose={close} />
      )}
    </Flex>
  );
}

function StatusTag({ row }: { row: Row }) {
  switch (row.status) {
    case "Ready":
      return <Tag color="success">Готово</Tag>;
    case "Missing":
      return <Tag color="warning">Не хватает</Tag>;
    case "Waiting":
      return <Tag>{WAITING_TAGS[row.row] ?? "Ждёт"}</Tag>;
  }
}
