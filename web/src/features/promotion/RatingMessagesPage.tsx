import {
  Alert,
  App,
  Breadcrumb,
  Button,
  Empty,
  Flex,
  Skeleton,
  Table,
  type TableColumnsType,
  Typography,
  theme,
} from "antd";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../api/ApiError";
import { destructiveConfirm } from "../../app/destructiveConfirm";
import { ErrorAlert } from "../../app/ErrorAlert";
import { useMailPreparation } from "../../app/leaveGuard";
import { PreparedMail, usePreparedMailGuard } from "../../app/PreparedMail";
import { contentMaxWidth } from "../../app/theme";
import { useCurrentUser } from "../auth/useCurrentUser";
import { Panel } from "./Panel";
import {
  PROMOTION_PAGE_SIZE,
  prepareRatingMessages,
  type RatingMessage,
  readRatingMessageStatuses,
  replaceRatingMessage,
} from "./promotionApi";
import { promotionPaths } from "./routes";

const statusText = {
  PendingPreparation: "Действующей ссылки нет. Подготовьте новое приглашение.",
  PreviouslyIssued: "Предыдущая ссылка ещё действует.",
  MissingConfirmedAddress: "Подтвердите адрес сотрудника в списке оценивающих.",
  MissingAccount: "Учётная запись не создана. Обратитесь к администратору.",
  Excluded: "Сотрудник исключён из списка оценивающих.",
  Unavailable: "Приглашение недоступно. Проверьте состояние учётной записи.",
} satisfies Record<Exclude<RatingMessage["status"], "Ready">, string>;

/** Keeps a local invitation only while the server still reports that exact invitation and assignment. */
function retainIssued(
  fresh: readonly RatingMessage[],
  previous: readonly RatingMessage[] | null,
): RatingMessage[] {
  const issued = new Map(
    previous
      ?.filter((row) => row.status === "Ready" && row.expiresAt != null)
      .map((row) => [row.employeeId, row]),
  );
  return fresh.map((row) => {
    const old = issued.get(row.employeeId);
    if (
      row.status === "PreviouslyIssued" &&
      old &&
      old.version === row.version &&
      old.expiresAt === row.expiresAt &&
      old.recipient === row.recipient &&
      old.candidates.length === row.candidates.length &&
      row.candidates.every(
        (candidate, index) => candidate === old.candidates[index],
      )
    ) {
      return old;
    }
    return row;
  });
}

/** The head's consolidated view of the rater messages for a career session. */
export function RatingMessagesPage() {
  const { waveId } = useParams();
  const { data: user } = useCurrentUser();
  return (
    <Flex
      vertical
      gap="large"
      style={{ maxWidth: contentMaxWidth, marginInline: "auto" }}
    >
      <Breadcrumb
        items={[
          { title: <Link to={promotionPaths.home}>Карьерные переходы</Link> },
          { title: "Круговая оценка" },
        ]}
      />
      <Typography.Title level={1} style={{ margin: 0 }}>
        Круговая оценка
      </Typography.Title>
      {waveId && user && (
        <RaterMessages key={`${user.id}:${waveId}`} waveId={waveId} />
      )}
    </Flex>
  );
}

function RaterMessages({ waveId }: { waveId: string }) {
  const { modal } = App.useApp();
  const { token } = theme.useToken();
  const prepareMail = useMailPreparation();
  const [prepared, setPrepared] = useState<RatingMessage[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inFlight = useRef(false);
  const initialRequest = useRef<Promise<RatingMessage[]> | null>(null);
  const confirmation = useRef<ReturnType<typeof modal.confirm> | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [stale, setStale] = useState(false);
  const { markCopied } = usePreparedMailGuard(
    prepared?.filter(
      (row) =>
        row.status === "Ready" && row.recipient && row.subject && row.body,
    ) ?? [],
  );

  useEffect(() => {
    let active = true;
    void prepareMail(async () => {
      try {
        initialRequest.current ??= prepareRatingMessages(waveId);
        const rows = await initialRequest.current;
        if (active) setPrepared(rows);
      } catch (error) {
        if (active) setActionError(error);
      } finally {
        initialRequest.current = null;
      }
    });
    return () => {
      active = false;
    };
  }, [prepareMail, waveId]);

  useLayoutEffect(
    () => () => {
      const dialog = confirmation.current;
      confirmation.current = null;
      dialog?.destroy();
    },
    [],
  );

  async function refresh() {
    try {
      const fresh = await readRatingMessageStatuses(waveId);
      setPrepared((previous) => retainIssued(fresh, previous));
    } catch (error) {
      setActionError(error);
      if (listUnavailable(error)) {
        setPrepared([]);
      }
    }
  }

  async function run(action: string, operation: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(action);
    setActionError(null);
    setStale(false);
    try {
      await operation();
    } catch (error) {
      if (error instanceof ApiError && error.status === 412) {
        setStale(true);
        setPrepared(
          (previous) =>
            previous?.filter((row) => row.employeeId !== action) ?? null,
        );
        await refresh();
      } else {
        setActionError(error);
        if (action !== "load" && listUnavailable(error)) {
          await refresh();
        }
      }
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  function confirmReplacement(row: RatingMessage) {
    const { employeeId, version } = row;
    if (version == null || confirmation.current) return;
    const dialog = modal.confirm({
      title: `Создать новое приглашение для сотрудника «${row.employeeName}»?`,
      content:
        row.status === "PreviouslyIssued"
          ? "Прежняя ссылка перестанет действовать. Передайте сотруднику новую."
          : "Передайте сотруднику ссылку по доверенному каналу.",
      okText: "Создать приглашение",
      cancelText: "Отмена",
      ...destructiveConfirm(false, {}, true),
      onOk: () => {
        if (confirmation.current !== dialog) return;
        return prepareMail(() =>
          run(employeeId, async () => {
            const fresh = await replaceRatingMessage(
              waveId,
              employeeId,
              version,
            );
            setPrepared(
              (previous) =>
                previous?.map((item) =>
                  item.employeeId === employeeId ? fresh : item,
                ) ?? null,
            );
          }),
        );
      },
      afterClose: () => {
        if (confirmation.current === dialog) confirmation.current = null;
      },
    });
    confirmation.current = dialog;
  }

  if (prepared === null && actionError != null) {
    return (
      <ErrorAlert
        title="Не удалось подготовить список оценивающих"
        error={actionError}
        onRetry={() =>
          void prepareMail(() =>
            run("load", async () => {
              setPrepared(await prepareRatingMessages(waveId));
            }),
          )
        }
      />
    );
  }
  if (prepared === null) return <Skeleton active />;

  const columns: TableColumnsType<RatingMessage> = [
    { title: "Сотрудник", dataIndex: "employeeName", width: "25%" },
    {
      title: "Кандидаты для оценки",
      key: "candidates",
      width: "25%",
      render: (_, row) => row.candidates.join(", "),
    },
    {
      title: "Информация для передачи",
      key: "message",
      render: (_, row) => {
        const { recipient, subject, body, expiresAt, status, version } = row;
        if (status === "Ready") {
          return recipient && subject && body ? (
            <PreparedMail
              mail={{ recipient, subject, body, expiresAt }}
              inTable
              onCopied={() => markCopied(row)}
            />
          ) : (
            <Typography.Text type="secondary">
              Сообщение недоступно.
            </Typography.Text>
          );
        }
        return (
          <Flex vertical align="start" gap="small">
            {recipient && <Typography.Text>{recipient}</Typography.Text>}
            <Typography.Text type="secondary">
              {statusText[status]}
            </Typography.Text>
            {(status === "PreviouslyIssued" ||
              status === "PendingPreparation") &&
              version != null && (
                <Button
                  type="link"
                  disabled={busy !== null && busy !== row.employeeId}
                  loading={busy === row.employeeId}
                  onClick={() => confirmReplacement(row)}
                >
                  Создать новое приглашение
                </Button>
              )}
          </Flex>
        );
      },
    },
  ];

  return (
    <Panel title="Оценивающие сотрудники">
      <Flex vertical gap="middle">
        <Flex wrap gap="small" align="center">
          <Button
            disabled={busy !== null && busy !== "refresh"}
            loading={busy === "refresh"}
            onClick={() => void run("refresh", refresh)}
          >
            Обновить список
          </Button>
          {busy !== null && (
            <Typography.Text type="secondary">
              Обновляем список…
            </Typography.Text>
          )}
        </Flex>
        {stale && (
          <Alert
            type="warning"
            showIcon
            title="Приглашение изменилось. Проверьте обновлённый список."
          />
        )}
        {actionError != null && (
          <ErrorAlert
            title="Не удалось подготовить приглашение"
            error={actionError}
          />
        )}
        {prepared.some((row) => row.status === "Ready") && (
          <Alert
            type="info"
            showIcon
            title="Скопируйте текст для передачи или откройте черновик в своей почтовой программе."
          />
        )}
        {(!listUnavailable(actionError) || prepared.length > 0) && (
          <Table<RatingMessage>
            columns={columns}
            dataSource={prepared}
            rowKey="employeeId"
            scroll={{ x: token.screenSM }}
            pagination={{
              defaultPageSize: PROMOTION_PAGE_SIZE,
              hideOnSinglePage: true,
              showSizeChanger: false,
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="В этой сессии пока нет оценивающих сотрудников."
                />
              ),
            }}
          />
        )}
      </Flex>
    </Panel>
  );
}

function listUnavailable(error: unknown): boolean {
  return (
    error instanceof ApiError && [401, 403, 404, 409].includes(error.status)
  );
}
