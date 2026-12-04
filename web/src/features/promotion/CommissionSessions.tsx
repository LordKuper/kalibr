import { useQuery } from "@tanstack/react-query";
import { Flex, Table, type TableColumnsType } from "antd";
import { useState } from "react";
import { Link } from "react-router";
import { ErrorAlert } from "../../app/ErrorAlert";
import { Panel } from "./Panel";
import {
  type CommissionSession,
  myCommissionSessionsQuery,
  PROMOTION_PAGE_SIZE,
} from "./promotionApi";
import { formatDate, stageLabel } from "./promotionTexts";
import { promotionPaths } from "./routes";

const columns: TableColumnsType<CommissionSession> = [
  { title: "Подразделение", dataIndex: "unitName" },
  {
    title: "Карьерная сессия",
    key: "session",
    render: (_, { session }) => (
      <Flex vertical>
        <span>С {formatDate(session.startsOn)}</span>
        <span>{stageLabel(session.stage)}</span>
      </Flex>
    ),
  },
  {
    title: "Действия",
    key: "actions",
    render: (_, row) => (
      <Flex vertical gap="small">
        {row.canPrepareRaterMessages && (
          <Link to={promotionPaths.ratingMessages(row.waveId)}>
            Приглашения на круговую оценку
          </Link>
        )}
        {(row.applicationsForReview > 0 || row.feedbackMissing > 0) && (
          <Link to={promotionPaths.commission(row.waveId, row.unitId)}>
            Рейтинг кандидатов
          </Link>
        )}
        {row.applicationsForReview > 0 && (
          <span>Заявок на рассмотрении: {row.applicationsForReview}</span>
        )}
        {row.feedbackMissing > 0 && (
          <span>
            Не подтвердили получение обратной связи: {row.feedbackMissing}
          </span>
        )}
      </Flex>
    ),
  },
];

/** Discovers commission and head actions for a viewer who has no mail notifications. */
export function CommissionSessions() {
  const [page, setPage] = useState(1);
  const { data, error, isFetching, refetch } = useQuery(
    myCommissionSessionsQuery(page),
  );

  if (error) {
    return (
      <ErrorAlert
        title="Не удалось загрузить действия по карьерным сессиям"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!data || data.total === 0) return null;

  return (
    <Panel title="Работа в карьерных сессиях">
      <Table
        columns={columns}
        dataSource={data.items}
        rowKey={(row) => `${row.waveId}:${row.unitId}`}
        loading={isFetching}
        scroll={{ x: "max-content" }}
        pagination={{
          current: page,
          pageSize: PROMOTION_PAGE_SIZE,
          total: data.total,
          showSizeChanger: false,
          onChange: setPage,
        }}
      />
    </Panel>
  );
}
