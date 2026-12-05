# План тестирования — спринт 009, запись 12

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5 · Первое приглашение руководителю или HR из подразделения | Между чтением строки и созданием аккаунта может измениться назначение или источник HR. | HTTP с PostgreSQL и SMTP-приёмником | none | Два случая `ACreateWaitingForAUnitAssignmentChange` воспроизводят смену назначения под блокировкой дерева и проверяют 412, отсутствие аккаунта, токена и письма. `CreateForTheCurrentUnitAssignment_IssuesAUsableLink` проверяет верный и неверный источник HR и погашение новой ручной ссылки. Fail-first зафиксирован в записи 11. |
| AC-3, AC-5 · Контекст создания и ответ 412 в форме | Неполный контекст или неверная роль могут пройти проверку. После отказа форма может потерять адрес или позволить повторить запрос для прежнего получателя. | HTTP-контракт и компонентный тест | none | `UnitCreateValidatesContextRolesAndAdministratorAccess` проверяет роли, доступ и неполный контекст. Варианты `reloads setup after a rejected $who invitation and keeps the stale address` проверяют query, повторное чтение, сохранение адреса и блокировку повторной отправки. Прежнее создание без query покрыто в `UnitInvitationRaceTests`, в разделе «Пользователи» и в сценарии приёма сотрудника. |
| AC-3, AC-5, user-management AC-47 · Удаление подразделения при открытой форме | Адрес и имя сотрудника теряются после 404 или остаётся доступной выдача для прежней строки. | Компонентный тест | add | Моки ответов различают 404 при перечитывании после 412 и 404 до POST. Проверяются заблокированные действия, подтверждение выхода и сохранение черновика после ошибки повторного чтения. Сценарий 401/403 проверяет очистку адреса и пустую форму после восстановления. Существующая матрица 401/403/404 проверяет очистку подготовленной ссылки и отсутствие старых данных без черновика. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `ConnectUnitPage.test.tsx: keeps the $who draft after 412 and a deleted-unit reread` | `412\|404` в `ConnectUnitPage.test.tsx`: прежние тесты перечитывали успешный ответ после 412 или проверяли 404 после подготовки текста. Последовательность 412 → 404 с открытым черновиком не проверялась. | fail-first на `e370658c`: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'deleted-unit reread\|background 404 before POST'` → exit 1. Варианты руководителя и HR оба упали на отсутствии поля E-mail после 404. Запусков: 2 для общего фильтра. |
| `ConnectUnitPage.test.tsx: blocks a draft and stale actions on a background 404 before POST` | `404` в `ConnectUnitPage.test.tsx`: не было случая фонового ответа 404 до отправки с последующей ошибкой чтения и изменением получателя. | fail-first на `e370658c`: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'deleted-unit reread\|background 404 before POST'` → exit 1. Повторный запуск упал на отсутствии поля E-mail после фонового 404. Первый запуск исчерпал лимит ожидания сетевых повторов 500. Запусков: 2 для общего фильтра. |
