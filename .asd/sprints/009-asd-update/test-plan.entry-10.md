# План тестирования — спринт 009, запись 10

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5 · Актуальность получателя перевыпуска | Назначение может измениться между чтением строки и перевыпуском. | Компонентный и интеграционный через HTTP и PostgreSQL | none | Существующие варианты `requires a new confirmation after the recipient/version changes` проверяют ID, версию и контекст в POST. `UnitInvitationRaceTests` проверяет очередь на блокировке дерева для руководителя и наследуемого HR, неизменную версию аккаунта и возможность погасить прежнюю ссылку. |
| AC-3, AC-5 · Параметры перевыпуска из подразделения | Частичный контекст или изменение общих параметров может нарушить проверку назначения и обычный перевыпуск. | Интеграционный HTTP и сверка схемы | none | `Ac3_Ac5_UnitInvitationContextRequiresACompleteAssignmentAndAdministratorAccess` проверяет обязательное сочетание полей, права и перевыпуск без контекста. `ContractTests`, `OptimisticConcurrencyTests`, прямые потребители в `userMail.test.tsx`, сборка OpenAPI и `check:api` проверяют смежный контракт. |
| AC-3, AC-5 и `user-management` AC-47 · Закрытие устаревшего черновика | Фоновая смена назначения может сбросить адрес или оставить доступной отправку. Явная «Отмена» может ошибочно потребовать второго подтверждения. | Компонентный через клиент API | add | Два варианта действующей проверки теперь сохраняют адрес после «Остаться» на предупреждении от «×» и проверяют согласованную работу явной «Отмены». D-3 воспроизведён для руководителя и HR. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `ConnectUnitPage.test.tsx: guards closing the stale head/HR draft and honors explicit Cancel (AC-3, AC-5, AC-47)` | Прошлый набор прошёл 896 из 896. Предыдущий вариант `keeps the stale $who draft until the administrator confirms discarding it` для HR проверял закрытие через «×». Для руководителя он ошибочно ожидал предупреждение при явной «Отмене». | `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'honors explicit Cancel'` на изменённой проверке и реализации `e02fe867` → exit 1, 2 сбоя, 27 тестов вне фильтра. `guards closing the stale head draft and honors explicit Cancel (AC-3, AC-5, AC-47)` и `guards closing the stale HR draft and honors explicit Cancel (AC-3, AC-5, AC-47)` не закрыли окно после «Отмена». |
