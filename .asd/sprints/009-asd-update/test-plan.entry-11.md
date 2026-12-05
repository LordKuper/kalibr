# План тестирования — спринт 009, запись 11

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5 и `user-management` AC-47 · Явная отмена при смене получателя | Повторный запрос подтверждения оставляет форму открытой после явной отмены. | Компонентный через клиент API | none | Два варианта `guards closing the stale $who draft and honors explicit Cancel` в `ConnectUnitPage.test.tsx` воспроизвели D-3 до исправления (запись 10, exit 1), а после исправления проходят. Они проверяют закрытие кнопкой «Отмена» без предупреждения, сохранение адреса после «Остаться» на предупреждении от «×» и чистое поле при открытии формы для нового получателя. |
| AC-3, AC-5 · Первое приглашение из подразделения, находка 1 ревью 07 | Смена руководителя или ближайшего источника HR перед созданием оставляет прежнего получателя в открытой форме. | HTTP с реальным PostgreSQL и SMTP-приёмником, компонентный тест с отложенным чтением setup | add | Два ожидающих HTTP-запроса занимают места в очереди PostgreSQL через существующий `RowLock`. Проверяются отказ без записи, токена и письма, допустимое назначение, прежнее создание без query и сохранение адреса после 412. В существующем веб-тесте создания добавлена проверка query для руководителя и собственного HR. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `UnitInvitationRaceTests.cs:Ac3_Ac5_ACreateWaitingForAUnitAssignmentChange_DoesNotIssueAnInvitation` | Поиск `StartWaitingAsync` и `PostAsync` в `UnitInvitationRaceTests.cs`: очередь смены назначения проверялась только для перевыпуска. | Fail-first на `7c26a874`: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-method '*ACreateWaitingForAUnitAssignmentChange*'` → exit 2. `Ac3_Ac5_ACreateWaitingForAUnitAssignmentChange_DoesNotIssueAnInvitation` для Head и Hr получил 201 вместо 412. Runs: 1. |
| `UnitInvitationRaceTests.cs:Ac3_Ac5_CreateForTheCurrentUnitAssignment_IssuesAUsableLink` | Поиск `sourceUnitId` в `UnitInvitationRaceTests.cs` и `preparedMail` в `NoSmtpTests.cs`: проверка источника покрывала перевыпуск, принятие первой ручной ссылки покрывало создание без query. | Fail-first на `7c26a874`: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-method '*UnitCreateValidatesContextRolesAndAdministratorAccess' --filter-method '*CreateForTheCurrentUnitAssignment_IssuesAUsableLink'` → exit 2. `Ac3_Ac5_CreateForTheCurrentUnitAssignment_IssuesAUsableLink` для своего и унаследованного Hr получил 201 с неверным источником. Head прошёл как контроль. Runs: 1, общий с проверкой контекста. |
| `UnitInvitationRaceTests.cs:Ac3_Ac5_UnitCreateValidatesContextRolesAndAdministratorAccess` | Поиск `unitId=` в `UnitInvitationRaceTests.cs`: проверки доступа и неполного query относились к перевыпуску. Новые поля POST создания требуют своего контрактного теста. | Тот же fail-first на `7c26a874`, exit 2. `Ac3_Ac5_UnitCreateValidatesContextRolesAndAdministratorAccess` получил 201 вместо 400 при неполном контексте. Runs: 1, общий с проверкой источника. |
| `ConnectUnitPage.test.tsx:reloads setup after a rejected $who invitation and keeps the stale address` | Поиск `problem(412)` и `refreshSetup` в `ConnectUnitPage.test.tsx`: прежние проверки первого приглашения обновляли setup напрямую, без отказа POST с 412. | Fail-first на `7c26a874`: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'reloads setup after a rejected\|creates the account of the'` → exit 1. Оба варианта `reloads setup after a rejected $who invitation and keeps the stale address` не вызвали повторный GET, оба расширенных `creates the account of the $who with the roles of the row, bound to them` отправили пустой query. Runs: 1. |
