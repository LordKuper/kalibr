# План тестирования — спринт 009, запись 6

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5 · Истечение сессии с открытым предупреждением | Предупреждение старой страницы остаётся доступным над формой входа | Компонентный через маршрутизатор | none | Действующий сценарий в `authFlow.test.tsx` завершался сбоем до исправления D-1 (доказательство в записи 5). Теперь после 401 видна форма входа, а предупреждение закрывается. |
| AC-3, AC-5, AC-10 и обычные несохранённые формы | Закрытие своего подтверждения затрагивает другое окно, отмену или ожидающий переход | Компонентный и сверка вызова | none | Удаление провайдера вызывает `destroy()` только у своего экземпляра окна. В `DeskPage.test.tsx` отдельно проверяется сохранение независимого окна при уходе из подтверждения выдачи. `leaveGuard.test.tsx` проверяет отмену и повторное открытие, обычный уход и переход после завершения сохранения. `userMail.test.tsx` проверяет Back и локальное закрытие во время выдачи. Связанный сценарий в `RatingMessagesPage.test.tsx` проходит под StrictMode. |
| AC-3, AC-5, AC-10 · Повторный переход по истории | После «Назад» и «Вперёд» открывается первая цель, хотя пользователь выбрал последнюю | Компонентный через маршрутизатор | add | История с начальной страницей между двумя целями позволяет проверить обе кнопки одного предупреждения под StrictMode. |
| AC-3, AC-5 · Обновление подключения при выдаче приглашения | При 500 теряется выданный текст. При отказе в доступе видны данные из кэша | Компонентный через кэш и клиент API приложения | add | Мокированный HTTP-ответ воспроизводит штатное обновление после успешной мутации. Перепроверка после 500 подтверждает, что данные становятся видимыми после успешного чтения. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `leaveGuard.test.tsx: uses the last history target when deciding whether to lose prepared text (AC-3, AC-5, AC-10)` | снимок `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx` → exit 0, 21 из 21 прежних проверок. | Fail-first для замечания 1, `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx -t 'last history target\|post-create setup refresh\|until a successful read'` → exit 1. После «Уйти» видна «Предыдущая страница» вместо «Другая страница»; runs: 1. |
| `ConnectUnitPage.test.tsx: keeps the invitation copyable and suspends the stale actions when the post-create setup refresh returns 500` | снимок `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx` → exit 0, 21 из 21 прежних проверок. | Fail-first для замечания 2, `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx -t 'last history target\|post-create setup refresh\|until a successful read'` → exit 1. После 500 поле «Текст сообщения» отсутствовало; runs: 1. |
| `ConnectUnitPage.test.tsx: hides the invitation and setup after %s until a successful read` (401, 403, 404) | снимок `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx` → exit 0, 21 из 21 прежних проверок. | Fail-first для замечания 2, `c7d60140`: `npm --prefix .asd/tmp/009-fix4-red/web test -- src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx -t 'last history target\|post-create setup refresh\|until a successful read'` → exit 1. Во всех трёх случаях сохранилось название подразделения; runs: 1. |
