---
responsibility:
  owns: стратегия проверки, результаты прогонов и найденные дефекты спринта
  delegates_to: plan.md (задачи), sprint.md (критерии)
---

# План тестирования — спринт 009

## Entry log

| Entry | HEAD analysed | Scope |
|---|---|---|
| 1 | e918f936 | full change surface |
| 2 | e240c3f3 | delta since entry 1 |
| 3 | faed1825 | delta since entry 2 |
| 4 | 046b2295 | delta since entry 3 |
| 5 | 8c5a8f4a | delta since entry 4 |
| 6 | c06302c6 | delta since entry 5 |
| 7 | ab36d8d7 | delta since entry 6 |
| 8 | 6498ea00 | delta since entry 7 |
| 9 | cd405240 | delta since entry 8 |
| 10 | b5095c70 | delta since entry 9 |
| 11 | e4527747 | delta since entry 10 |
| 12 | fb566130 | delta since entry 11 |
| 13 | dc5cc521 | delta since entry 12 |

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

До выбора новой проверки в записи 2 на чистых путях к коду, тестам и заглушкам на `10e21ad4928a03077df8c907f28a63301ef35d6c` серверный impacted-набор прошёл 326 из 326, веб-набор — 338 из 338 в 32 файлах. Оба раннера завершились с кодом 0. Первая попытка запуска сервера завершилась до исполнения тестов с кодом 5 из-за недопустимых внутренних подстановок в фильтре класса xUnit. Повтор с фильтрами по префиксам классов прошёл.

В записи 3 предварительный прогон на `d9ce9aeb84c7cd3ac39ad220387797a99dc432c3` выявил устаревшее ожидание `RequiresAdministrator` для HR в `PromotionRatingMessageTests.Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent`. Получен `PreviouslyIssued`. Сервер: 154 прошло, 1 сбой, 0 пропусков, exit 2. Веб: 19 из 19 в 6 файлах, exit 0.

В записи 4 предварительный прогон `npm --prefix web test -- src/features/users src/features/desk` на `004e5040ea0e1f7faea883027e06598c5da3932d` прошёл: 298 из 298 в 24 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам и заглушкам были чисты. Семь ожидаемых сбоев на прежнем коде описаны в записи 3 и в адресной перепроверке после ревью ниже.

В записи 5 предварительный прогон `npm --prefix web test -- src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `4097865ba2f57d0d3bf12d59ffb45e81ee77cd9e` охватил 84 веб-файла, 869 из 872 тестов прошли, exit 1. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты до и после. Три сценария в `userMail.test.tsx` исчерпали 5000 мс, сбоев утверждений не было.

В записи 6 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `6428aae815655fff8e18559edf4f02f744471df1` прошёл: 873 из 873 в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Повтор исправил запись кода завершения раннера.

В записи 7 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `e13c2b2a5d03a0d40a0ab856f3db6e2c63df3958` прошёл: 878 из 878 в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Потребители общего guard и тесты подключения вошли в набор. Раннер вывел сообщения jsdom о `getComputedStyle` с псевдоэлементами.

В записи 8 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `031630469e9667456568a98df247a7c2a3caa7c6` прошёл, 887 из 887 тестов в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Использован Node 24.15.0. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.

В записи 9 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `4f9acc8b917c6151f6f781f19d729b0edcd97dd3` прошёл, 888 из 888 тестов в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Использован Node 24.15.0.

В записи 10 до изменения тестов на `e02fe867a55317fc07ed377703b8969e58a46c7e` прошли 896 из 896 веб-тестов в 84 файлах и 745 из 745 серверных тестов в двух непересекающихся выборках (719 и 26). Все три запуска завершились с кодом 0. Веб-набор покрыл рабочий стол, управление пользователями и потребителей общего механизма ухода. Серверный набор покрыл HTTP-контракт, авторизацию, повторную выдачу и погашение приглашений, оргструктуру и назначение HR, почту, MyPlace и CSRF. `npm --prefix web run check:api` завершился с кодом 0. Node 24.15.0.

В записи 11 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `7d77183c2f98caebf7039bbc38b0ab823ebb33c5` прошёл, 896 из 896 тестов в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Дельта затронула явную отмену в `AccountModal`. В набор вошли тесты `ConnectUnitPage`, рабочий стол, управление пользователями и общие механизмы закрытия окна и ухода. Использован Node 24.15.0. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.

В записи 12 предварительный прогон на `921dbcf5a78d424f42d1bf5165a7b91a48064f8b` прошёл, 342 из 342 серверных тестов и 638 из 638 веб-тестов в 61 файле. Оба раннера завершились с кодом 0. Серверный набор включал первое создание и перевыпуск, активацию ссылки, права и HTTP-контракт, операции с аккаунтами, оргдерево и HR. Веб-набор `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/desk src/features/org-import src/features/org-structure src/features/promotion src/features/users` запущен на Node 24.15.0. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами. HEAD совпал до и после обоих прогонов. Пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов.

В записи 13 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `0ba0700688245a7265d742bfd4aec9ded428b191` прошёл, 902 из 902 тестов в 84 файлах, exit 0. HEAD совпал до и после прогона. Пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Использован Node 24.15.0. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5, user-management AC-47 · Удаление подразделения при открытой форме | Потеря введённого адреса после 404 или выдача по прежней строке. | Существующие компонентные проверки | none | В `ConnectUnitPage.test.tsx` два варианта `keeps the $who draft after 412 and a deleted-unit reread` покрывают сохранение адреса, блокировку отправки, подтверждение выхода и сброс формы после перехода. `blocks a draft and stale actions on a background 404 before POST` покрывает фоновый 404 и последующую ошибку чтения. Три случая упали до исправления с кодом 1, доказательства в записи 12. Сценарии 401/403 проверяют очистку черновика и пустую форму после восстановления. Матрица 401/403/404 проверяет очистку готового приглашения. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|

## Suite run

Контрольный прогон записи 13. `suite-git-check` подтвердил ожидаемый HEAD; тестовый набор запускался с Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: проверены оболочка и все затронутые области SPA. Изменения `ConnectUnitPage` и `AccountModal` охватывают черновик письма и сохранение введённого адреса при удалении подразделения; соответствующие компонентные сценарии входят в `src/features/desk`. Сервер и его тесты не затронуты.
- Result: pass — 902 из 902 тестов в 84 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. .NET: 0 предупреждений, 0 ошибок.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: существующие проверки `keeps the $who draft after 412 and a deleted-unit reread` для руководителя и HR покрывают сохранение адреса, запрет отправки по старому назначению, подтверждение выхода и сброс формы после перехода. Проверки фонового 404/ошибки чтения и очистки приглашения после 401/403 также вошли в прогон (AC-3, AC-5, user-management AC-47).
- HEAD: 07c4865681642cdb841d2774c7c86839465bf050
- Line delta since entry 12: tests +168/−30; other +58/−20.

Проверка находки 1 ревью 08 после исправления `b0be38da`.

- Command: `npm --prefix web test -- --maxWorkers=4 src/app/leaveGuard.test.tsx src/app/AppModalLeave.test.tsx src/app/AppModal.test.tsx src/app/authFlow.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/OnboardEmployeePage.test.tsx src/features/desk/DeskPage.test.tsx src/features/users/userMail.test.tsx src/features/promotion/RatingMessagesPage.test.tsx` и `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj -c Release --no-build --filter-class 'Kalibr.Tests.UnitInvitationRaceTests' --filter-class 'Kalibr.Tests.UnitDeletionTests'`.
- Scope: impacted
- Scope evidence: проверены форма черновика и потребители защиты переходов, серверные гонки первого приглашения и перевыпуска, удаление подразделения. До и после обоих прогонов HEAD совпал, пути `src`, `web`, `tests`, `openapi` и `.asd/project/stubs.md` чисты с учётом неотслеживаемых файлов.
- Result: pass — 128 веб-тестов в 9 файлах за 51 с и 19 серверных тестов за 42 с, оба exit 0. Пропусков и сбоев нет. В выводе веб-раннера были сообщения jsdom о `getComputedStyle` с псевдоэлементами и сообщения Ant Design об устаревших свойствах модального окна.
- Lint / build: pass — `npm --prefix web run lint`, `npm --prefix web run build`, `npm --prefix web run check:api` и `dotnet build Kalibr.slnx --tl:off -c Release` завершились с кодом 0. .NET: 0 предупреждений, 0 ошибок.
- HEAD: f6abd0ec88a4b47ebafc7067350c540770f07ff8

Контрольный прогон записи 12 на ожидаемом HEAD. Перед каждым набором `suite-git-check` подтвердил чистоту путей и версию; веб-набор запускался под Node 24.15.0.

- Command: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj -c Release` с отдельными `--filter-class` для `Kalibr.Tests.UnitInvitationRaceTests`, `Kalibr.Tests.UnitSetup*`, `Kalibr.Tests.AccountLink*`, `Kalibr.Tests.NoSmtpTests`, `Kalibr.Tests.DeskAdministratorTests`, `Kalibr.Tests.DeskRulesTests`, `Kalibr.Tests.DeskPrerequisiteTests`, `Kalibr.Tests.OptimisticConcurrencyTests`, `Kalibr.Tests.ContractTests`, `Kalibr.Tests.AuthorizationTests`, `Kalibr.Tests.OrgUnitHrTests`, `Kalibr.Tests.HrRoleTests`, `Kalibr.Tests.HrOrgStructureTests`, `Kalibr.Tests.EmployeeMoveTests`, `Kalibr.Tests.EmployeeDepartureTests`, `Kalibr.Tests.DismissalRaceTests`, `Kalibr.Tests.UserBindingTests`, `Kalibr.Tests.LastAdministratorTests`, `Kalibr.Tests.UnitDeletionTests`, `Kalibr.Tests.OrgImportApplyTests`, `Kalibr.Tests.OrgImportRaceTests`, `Kalibr.Tests.AuditTests`, `Kalibr.Tests.MailFailureTests`, `Kalibr.Tests.MailTransportTests`, `Kalibr.Tests.PlatformTests`, `Kalibr.Tests.PromotionRatingMessageTests`, `Kalibr.Tests.SessionTests`, `Kalibr.Tests.UnicodePasswordTests`; затем `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/desk src/features/org-import src/features/org-structure src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: серверный набор проверяет создание и перевыпуск приглашений, гонки назначения подразделения, HR и сотрудников, права и HTTP-контракты, оргструктуру, удаление подразделения, импорт оргструктуры, почту, продвижение, платформу и пользователей. Веб-набор охватывает оболочку, авторизацию, рабочий стол, импорт и структуру организации, продвижение и пользователей. Пути `src`, `tests`, `web`, `openapi` и `.asd/project/stubs.md` оставались чистыми; HEAD до и после прогонов — `6d1b7d23d896ee6a0dbcdb79c570a0963f7f23ea`.
- Result: pass — 342 из 342 серверных тестов и 638 из 638 веб-тестов в 61 файле, оба exit 0. Пропусков и сбоев нет. В выводе веб-раннера были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off -c Release` (0 предупреждений, 0 ошибок) и `npm --prefix web run build` завершились с кодом 0.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: новая серверная гонка проверяет, что перевыпуск, ожидающий смены назначения подразделения, оставляет прежнюю ссылку действующей; новые проверки подтверждают полный контекст назначения и доступ администратора. Веб-сценарии покрывают ожидающий запрос, отложенное закрытие и сохранение адреса для повторной отправки (AC-3, AC-5, AC-8).
- HEAD: 6d1b7d23d896ee6a0dbcdb79c570a0963f7f23ea
- Line delta since entry 11: tests +180/−0; other +173/−52.

Адресная проверка находки 1 ревью 07. PostgreSQL и SMTP-приёмник запущены тестовой инфраструктурой, веб-тесты выполнены на Node 24.15.0.

- Command: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj -c Release --no-build --filter-class 'Kalibr.Tests.UnitInvitationRaceTests' --filter-class 'Kalibr.Tests.UnitSetup*' --filter-class 'Kalibr.Tests.AccountLink*' --filter-class 'Kalibr.Tests.NoSmtpTests' --filter-class 'Kalibr.Tests.DeskAdministratorTests' --filter-class 'Kalibr.Tests.OptimisticConcurrencyTests' --filter-class 'Kalibr.Tests.ContractTests' --filter-class 'Kalibr.Tests.AuthorizationTests' --filter-class 'Kalibr.Tests.OrgUnitHrTests'` и `npm --prefix web test -- --maxWorkers=6 src/app src/features/desk src/features/users`.
- Scope: impacted
- Scope evidence: проверены новое создание и прежний перевыпуск, чтение состояния подразделения, права и контракт, активация ссылки, интерфейс рабочего стола и раздела «Пользователи». HEAD и чистые пути `src`, `web`, `tests`, `openapi` и `.asd/project/stubs.md` сверены до и после прогонов.
- Result: pass — 102 серверных теста за 40 с и 411 веб-тестов в 35 файлах за 52 с, оба exit 0. Пропусков и сбоев нет. Веб-раннер выводил сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `dotnet build Kalibr.slnx --tl:off -c Release` завершился без предупреждений и ошибок. `npm --prefix web run lint`, `npm --prefix web run build` и `npm --prefix web run check:api` завершились с кодом 0.
- Allowance: шесть серверных случаев проверяют гонки, права, валидацию и первую ручную ссылку. Два веб-случая проверяют реакцию формы на 412.
- HEAD: d15b7b74b7496c188925d5abfc006043256caec0

Адресный прогон записи 10 на уточнённом тесте подтвердил D-3.

- Command: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'honors explicit Cancel'`.
- Scope: named
- Result: fail — exit 1, оба варианта не закрыли окно после явной «Отмены», 27 тестов вне фильтра.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Серверная сборка без предупреждений.
- HEAD:

Адресная проверка находок 1 и 2 ревью 06, включая серверную гонку смены назначения. Node 24.15.0 и PostgreSQL из testcontainers.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/desk src/features/users` и `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-class 'Kalibr.Tests.UnitInvitationRaceTests' --filter-class 'Kalibr.Tests.UnitSetupTests' --filter-class 'Kalibr.Tests.AccountLink*' --filter-class 'Kalibr.Tests.DeskAdministratorTests' --filter-class 'Kalibr.Tests.OptimisticConcurrencyTests' --filter-class 'Kalibr.Tests.ContractTests' --filter-class 'Kalibr.Tests.AuthorizationTests' --filter-class 'Kalibr.Tests.OrgUnitHrTests'`.
- Scope: impacted
- Scope evidence: проверены потребители перевыпуска на рабочем столе и в управлении пользователями, общий leave guard, контракт и авторизация HTTP, чтение назначения, изменение HR и конкурентное потребление ссылок. HEAD и чистые пути `src`, `web`, `tests`, `openapi` и `.asd/project/stubs.md` совпали до и после обоих прогонов.
- Result: pass — 409 веб-тестов в 35 файлах и 91 серверный тест, оба exit 0. Пропусков и сбоев нет. В выводе веб-раннера были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint` завершился с кодом 0. Серверный тестовый проект собран командой `dotnet test`.
- Allowance: новые проверки воспроизводят потерю адреса, попытку перевыпуска после смены строки, отмену во время чтения и гонку смены назначения с перевыпуском. Расширен существующий параметризованный тест форм HR и руководителя.
- HEAD: 346e6ef29c2975533030c4bb8ff6ed5024271ad9

Контрольный прогон записи 9 после добавления регрессии создания и перевыпуска. Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: дельта меняет подключение подразделения, общую форму пользователя и повторную выдачу с рабочего стола. Проверены прямые потребители в `desk` и `users`, оболочка SPA и все области, использующие общий guard и `AppModal`. Серверные контракты и общий тестовый запуск вне дельты. HEAD и чистые пути к коду, тестам, OpenAPI и заглушкам совпали до и после прогона.
- Result: pass — 889 из 889 тестов в 84 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- HEAD: 8d33ffae600d049725f2e7b1cdfc038b55bc5c64

Контрольный прогон записи 8 после добавления регрессии D-2, Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: дельта затрагивает общий механизм ухода и окна SPA. Проверены оболочка и все перечисленные группы потребителей, в том числе подключение подразделения, мастер приёма сотрудника, пользователи и круговая оценка.
- Result: fail — 887 из 888 тестов, 83 из 84 файлов, exit 1. Первый и единственный сбой `waits for the first invitation to be handled before issuing another (AC-3, AC-5)`: `AssertionError: expected [ …(2) ] to have a length of 1 but got 2`.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- HEAD:

Исходный HEAD `031630469e9667456568a98df247a7c2a3caa7c6` совпал до и после прогона. Регрессионный тест ещё не был закоммичен. После уточнения шага закрытия окна адресный повтор дал тот же сбой до этого шага.

Контрольный прогон записи 7 на ожидаемом HEAD. Перед запуском `suite-git-check` подтвердил `19e482fb315591c6f61bd5126b2f8c7a7cc78321`; тесты запускались с Node 24.15.0. Код и тесты не менялись после предварительного прогона записи 7.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: проверены оболочка и затронутые области SPA, включая переход по истечении сессии, историю навигации и выдачу приглашений. Предварительный прогон на том же HEAD и тех же путях был зелёным; общий guard, маршрутизатор и перечисленные тестовые области входят в набор.
- Result: pass — 878 из 878 тестов в 84 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: прогон покрывает очистку предупреждения после 401, отмену и повторное открытие предупреждения при переходах, а также сохранение выданного приглашения и данных подключения при ошибках обновления (AC-3, AC-5, AC-10).
- HEAD: 19e482fb315591c6f61bd5126b2f8c7a7cc78321
- Line delta: tests +2788/−95 (net 2693); other +8459/−4090 (net 4369)

Полный контрольный прогон выполнен последовательно. Предварительные результаты сохранены в `Area runs`.

- Command: `dotnet test --solution Kalibr.slnx` и затем `npm --prefix web test`.
- Scope: full
- Scope evidence: изменения общей платформы, доступа, API, испытательной инфраструктуры и SPA затрагивают несколько модулей одновременно. Выбор отдельных тестов не покрывал бы общие зависимости.
- Result: pass — сервер 961 из 961, веб 858 из 858 в 85 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений.
- Allowance: проверки охватывают выдачу доступа и безопасное локальное восстановление с PostgreSQL, полный переход к круговой оценке без SMTP, адресность сообщений при SMTP, обнаружение действий комиссии и временное хранение черновика в веб-интерфейсе. Две детерминированные гонки и общие фикстуры обслуживают разные серверные контракты.
- HEAD: b9ed4f4cc8078096a191549e1843842d8a95e6c2
- Line delta: tests +1716/−87 (net 1629); other +7743/−4001 (net 3742)

Адресная перепроверка после ревью wave-1/iter-01. Идентификаторы версий совпали до и после прогонов. Пути к рабочему коду, тестам и заглушкам были чисты.

- Command: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-class '*PromotionRatingMessageTests' --filter-class '*PromotionDeskActionTests' --filter-class '*PromotionResultsTests'`
- Scope: named
- Result: pass — 7 из 7, exit 0.
- HEAD: 9c343500cdadf95cec657643546875f3600b428f

- Command: `npm --prefix web test -- src/features/users/userMail.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/DeskPage.test.tsx src/features/promotion/RatingMessagesPage.test.tsx src/features/desk/deskTexts.test.ts`
- Scope: named
- Result: pass — 193 из 193 в 5 файлах, exit 0. Промежуточные сбои двух сценариев меню устранены синхронизацией с ответом фикстуры и выбором действия по видимому тексту. В финальном прогоне сохранились сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- HEAD: 192c24f32356172b7f8fc66ccef86cfc750afb0e

Контрольный прогон записи 2 после исправления форматирования в `userMail.test.tsx`. Идентификатор HEAD совпал до и после прогона. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты.

- Command: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-class 'Kalibr.Tests.Promotion*' --filter-class 'Kalibr.Tests.AccountLink*' --filter-class 'Kalibr.Tests.NoSmtpTests' --filter-class 'Kalibr.Tests.Mail*' --filter-class 'Kalibr.Tests.CareerMail*' --filter-class 'Kalibr.Tests.Desk*' --filter-class 'Kalibr.Tests.AuthorizationTests' --filter-class 'Kalibr.Tests.OptimisticConcurrencyTests' --filter-class 'Kalibr.Tests.LastAdministratorTests' --filter-class 'Kalibr.Tests.UserBindingTests' --filter-class 'Kalibr.Tests.UnitSetup*' --filter-class 'Kalibr.Tests.SessionTests' --filter-class 'Kalibr.Tests.HrRoleTests' --filter-class 'Kalibr.Tests.SignInRaceTests' --filter-class 'Kalibr.Tests.ContractTests' --filter-class 'Kalibr.Tests.AuditTests' --filter-class 'Kalibr.Tests.CareerLockTests' --filter-class 'Kalibr.Tests.DismissalRaceTests' --filter-class 'Kalibr.Tests.OrgImportRaceTests' --filter-class 'Kalibr.Tests.OrgUnitHrTests' --filter-class 'Kalibr.Tests.HrOrgStructureTests' --filter-class 'Kalibr.Tests.Matrix*' --filter-class 'Kalibr.Tests.EmployeeDepartureTests' --filter-class 'Kalibr.Tests.PlatformTests' --filter-class 'Kalibr.Tests.PublicationCascadeTests'` и затем `npm --prefix web test -- src/features/users src/features/desk src/features/promotion src/features/auth/linkScreens.test.tsx src/app/AppShell.test.tsx`.
- Scope: impacted
- Scope evidence: вызовы изменённых методов `IUserDirectory` и `NewAccount` ограничены приглашениями управления пользователями и круговой оценки. Набор включает серверных потребителей этих операций, проверки доступа, аудита, контрактов и гонок. Потребители `PreparedMail` находятся в модулях пользователей, рабочего стола и продвижения. Проверены также потребители настроек из экранов доступа и входы из оболочки приложения. Тестовый хост, раннеры и общая инфраструктура выполнения по сравнению с предыдущей записью не менялись. Полный набор записи 1 предшествует изменениям кода и тестов, а адресные прогоны ревью имеют Scope `named`.
- Result: pass — сервер 584 из 584, веб 339 из 339 в 32 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет. Веб-раннер выводил сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- HEAD: 3004b6c23b233a0bfaa527dc189c50dcb58da8e7

Контрольный прогон записи 3. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты до и после. Во время прогона коммит `461c4791` отключил внешний обзор в `.asd/project/config.yaml`; diff путей к коду и проверкам между двумя HEAD пуст.

- Command: `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-class 'Kalibr.Tests.Promotion*' --filter-class 'Kalibr.Tests.AccountLink*' --filter-class 'Kalibr.Tests.NoSmtpTests' --filter-class 'Kalibr.Tests.AuthorizationTests' --filter-class 'Kalibr.Tests.OptimisticConcurrencyTests' --filter-class 'Kalibr.Tests.ContractTests'` и затем `npm --prefix web test -- src/features/promotion`.
- Scope: impacted
- Scope evidence: изменённый `PrepareEmployeeInvitationAsync` вызывается только из `RatingMessageEndpoints`. Покрыты продвижение, ручной режим, погашение приглашений, доступ к маршрутам, обязательный `If-Match` и контракт OpenAPI. В SPA изменён только статус строки сводки и его сгенерированный тип; выполнены тесты продвижения, включая `RatingMessagesPage.test.tsx`. Общая инфраструктура выполнения тестов не менялась.
- Result: pass — сервер 156 из 156, веб 19 из 19 в 6 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет. Веб-раннер выводил сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off`, `npm --prefix web run build` и `npm --prefix web run check:api` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- HEAD: c53b88ba455cefe857d2a9d32ff90338c3952077

Адресная перепроверка после ревью wave-1/iter-02. Идентификаторы HEAD совпали до и после. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты.

- Command: `npm --prefix web test -- src/features/users/userMail.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/DeskPage.test.tsx`
- Scope: named
- Result: pass — 44 из 44 в 3 файлах, exit 0. Веб-раннер выводил сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint` и `npm --prefix web run build` завершились с кодом 0.
- HEAD: 3b1a1ae457745375cacd26188af2feb35752ce9b

В общем fail-first прогоне из таблицы Added tests также упали четыре расширенных случая: два варианта `waits for the delivery mode and confirms a manual replacement (AC-3, AC-5, AC-8)`, `explains the loading delivery mode and locks the unit choice until the letter is sent` и `explains the loading delivery mode, then sends with the account version and reports delivery`. Все четыре не нашли текст «Уточняем режим доставки…» с `role="status"`. Всего 7 ожидаемых сбоев, exit 1.

Контрольный прогон записи 4. Перед запуском проверка `suite-git-check` подтвердила ожидаемый HEAD; тестовый набор запускался с Node 24.15.0.

- Command: `npm --prefix web test -- src/features/users src/features/desk`.
- Scope: impacted
- Scope evidence: дельта затрагивает тесты управления пользователями и рабочего стола; набор охватывает проверки режима доставки и подтверждения повторной отправки в этих двух областях. Общие тестовые раннеры и инфраструктура не менялись.
- Result: pass — веб 298 из 298 в 24 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: проверки подтверждают отмену повторной отправки без POST и отправку после явного согласия, а также видимое объяснение ожидания режима доставки (AC-3, AC-5, AC-8).
- HEAD: 0c2cc2f18bada87f74c681b5a07f51721428824e
- Line delta: tests +1066/−45 (net 1021); other +7420/−3931 (net 3489).

Контрольный прогон записи 11. `suite-git-check` подтвердил ожидаемый HEAD; тестовый набор запускался с Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: проверены области SPA с последним изменением явной отмены в `AccountModal`, включая сценарии приглашений в `ConnectUnitPage`, потребители рабочего стола и управления пользователями и общие механизмы закрытия окна и ухода.
- Result: pass — 896 из 896 тестов в 84 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: проверены AC-3, AC-5 и `user-management` AC-47: явная «Отмена» закрывает устаревшую форму без повторного предупреждения, при выборе «Остаться» на закрытии через «×» сохраняется введённый адрес, а форма нового получателя открывается чистой. Оба варианта теста `guards closing the stale $who draft and honors explicit Cancel` вошли в прогон.
- HEAD: fff35e4febdeaaba54eb10134748459e4f10104f
- Line delta since entry 10: tests +0/−12; other +2/−7.

Адресные прогоны fail-first выполнены теми же тестами в изолированных снимках исходников.

- A, `dfb0eeb3`: `npm --prefix web test -- src/features/users/userMail.test.tsx src/features/desk/DeskPage.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/OnboardEmployeePage.test.tsx src/features/promotion/RatingMessagesPage.test.tsx -t 'cached SMTP|unit change|holds Back|warns before Escape|keeps the invitation'` → exit 1, 10 ожидаемых сбоев. Помимо строк таблицы, три расширенных варианта `confirms and handles a manual response with cached SMTP enabled` (Users: приглашение и восстановление, Desk: приглашение) на Back оставили подтверждение доступным.
- B, `0b93977b`: `npm --prefix web test -- src/features/users/userMail.test.tsx -t 'rechecks a close'` → exit 1, один ожидаемый сбой.

Контрольный прогон после ревью wave-1/iter-03. HEAD совпал до и после прогона. Пути к рабочему коду, тестам, OpenAPI и заглушкам, включая неотслеживаемые файлы, были чисты.

- Command: `npm --prefix web test -- src/app src/features/users src/features/desk src/features/promotion`
- Scope: impacted
- Scope evidence: дельта затрагивает общий guard и модальные окна, выдачу ссылок администратора, рабочий стол, мастер подключения и сводку круговой оценки. Выбраны общие и затронутые области SPA. Сервер, OpenAPI и общий запуск тестов не изменились.
- Result: pass — 407 из 407 тестов в 41 файле, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint` и `npm --prefix web run build` завершились с кодом 0.
- Allowance: тесты проверяют два момента ухода при выдаче, отдельный запрос закрытия, несколько непереданных ссылок и совместимость общего guard с действующими формами. Расширенные сценарии проверки отмены и подтверждения продолжают использовать прежние фикстуры.
- HEAD: 37d9a925202311ce95a6035830f768cafa57c137

Контрольный прогон записи 5. HEAD совпал до и после прогона. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`
- Scope: impacted
- Scope evidence: трассировка `leaveGuard`, `AppModal`, `PreparedMail` и `AppShell` охватила оболочку, маршрутизатор и перечисленные области. Единственный веб-файл вне набора, `ApiError.test.ts`, проверяет неизменённое преобразование ответов API. Сервер, OpenAPI и общая настройка Vitest не менялись. Первая попытка при штатном параллелизме дала таймаут одного сценария `userMail` и ожидания строки в новом тесте. Перед следующим прогоном ожидание привязали к появлению строки, число воркеров ограничили шестью.
- Result: fail — 872 прошло, 1 сбой, 0 пропусков из 873 в 84 файлах, exit 1. Первый сбой D-1: `AssertionError: expected [ …(2) ] to not include <div role="dialog" …(5)>…(1)</div>`. Остальные сценарии, включая три прежних таймаута, прошли. Раннер также вывел сообщения jsdom, предупреждения Ant Design об устаревших свойствах модального окна и сообщение React о вызове маршрутизатора вне `act` в новом тесте.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- Allowance: новый тест покрывает повторный вход после истечения сессии, пока открыто предупреждение о потере одноразового текста (AC-3, AC-5). Действующие проверки общей защиты форм и отмены выдачи переиспользованы.
- HEAD: 990eafa83f75836730db6409356885238d3b178e

Адресная перепроверка после ревью wave-1/iter-04. HEAD совпал до и после прогона. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов.

- Command: `npm --prefix web test -- --maxWorkers=4 src/app/leaveGuard.test.tsx src/app/authFlow.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/users/userMail.test.tsx src/features/promotion/RatingMessagesPage.test.tsx src/features/desk/DeskPage.test.tsx`.
- Scope: named
- Result: pass — 83 из 83 в 6 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint` и `npm --prefix web run build` завершились с кодом 0.
- HEAD: 3155035bf52f1775cbbb73f5a3a03a7a6874d3e4

Проверка замечаний wave-1/iter-05 на исходном коде `102c96af` в отдельном рабочем дереве с новыми сценариями. Этот прогон не используется как проверка текущего HEAD.

- Command: `npm --prefix web test -- --maxWorkers=2 src/app/leaveGuard.test.tsx src/features/desk/ConnectUnitPage.test.tsx -t 'discards the|keeps the same copyable text|new history move while|newest blocked history location'`.
- Scope: named
- Result: fail — 6 падений, 1 пройденный сценарий, 27 вне фильтра, exit 1. Первый сбой: `AssertionError: expected [] to have a length of 1 but got +0`.

Проверка исходного набора wave-1/iter-05 в отдельном рабочем дереве на `102c96af`. Она подтверждает разницу с новыми сценариями.

- Command: `npm --prefix web test -- --maxWorkers=4 src/app/leaveGuard.test.tsx src/app/AppModalLeave.test.tsx src/app/authFlow.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/OnboardEmployeePage.test.tsx src/features/desk/DeskPage.test.tsx src/features/users/userMail.test.tsx src/features/promotion/RatingMessagesPage.test.tsx`.
- Scope: impacted
- Result: pass — 98 из 98 в 8 файлах, exit 0.

Перепроверка wave-1/iter-05 до исправления отложенного закрытия. HEAD совпал до и после прогона, пути рабочего кода, тестов, OpenAPI и заглушек были чисты с учётом неотслеживаемых файлов.

- Command: `npm --prefix web test -- --maxWorkers=4 src/app/leaveGuard.test.tsx src/app/AppModalLeave.test.tsx src/app/authFlow.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/OnboardEmployeePage.test.tsx src/features/desk/DeskPage.test.tsx src/features/users/userMail.test.tsx src/features/promotion/RatingMessagesPage.test.tsx`.
- Scope: impacted
- Result: fail — 105 из 106 в 8 файлах, exit 1. Первый сбой: `TestingLibraryElementError: Found multiple elements with the text: Перейти без сохранения?`. Оба элемента принадлежат одному неожиданному предупреждению после завершения прежнего POST.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0.
- HEAD: 48912aee8be32ad064437a825e30d2abf903201e

Адресное воспроизведение лишнего предупреждения после завершения прежнего POST. HEAD совпал до и после прогона, пути рабочего кода, тестов, OpenAPI и заглушек были чисты с учётом неотслеживаемых файлов.

- Command: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t 'original POST and deferred close'`.
- Scope: named
- Result: fail — 1 падение, 18 вне фильтра, exit 1. Первый сбой: `AssertionError: expected [ Array(2) ] to have a length of +0 but got 2`.
- HEAD: e03cd62198027a90df44ff61cb0498def3258e3f

Повторная проверка wave-1/iter-05 после исправления отложенного закрытия. HEAD совпал до и после прогона, пути рабочего кода, тестов, OpenAPI и заглушек были чисты с учётом неотслеживаемых файлов. Использован Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=4 src/app/leaveGuard.test.tsx src/app/AppModalLeave.test.tsx src/app/AppModal.test.tsx src/app/authFlow.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/OnboardEmployeePage.test.tsx src/features/desk/DeskPage.test.tsx src/features/users/userMail.test.tsx src/features/promotion/RatingMessagesPage.test.tsx`.
- Scope: impacted
- Scope evidence: проверены история, завершение сессии и модальные окна, а также потребители защиты при выдаче приглашений в рабочем столе, управлении пользователями и круговой оценке.
- Result: pass — 113 из 113 в 9 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0.
- HEAD: db64f7a1ad7bfc2cdf173fa431fc3e7a1eebde2a

Terminal full-suite run for impl-review. `suite-git-check` passed immediately before the test commands with expected HEAD `271eae9c6d9f3336920221b29475252e72490d41`. Environment: PATH prepended with `D:/Projects/kalibr/.asd/tmp/node-24.15/node-v24.15.0-win-x64`; `VITEST_MAX_WORKERS=6`.

- Command: `dotnet test --solution Kalibr.slnx`, then `npm --prefix web test`.
- Scope: full
- Scope evidence: both unfiltered commands ran the complete solution and all Vitest files without test-name or path filters.
- Result: pass — server 972/972 (0 failed, 0 skipped); web 906/906 in 85 files; both exit 0. Vitest emitted jsdom `getComputedStyle` pseudo-element notices.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off`, and `npm --prefix web run build` all exit 0.
- Smoke: skipped — `commands.yaml` has no smoke command.
- Allowance: confirms the complete server and SPA behavior set after the AC-3, AC-5, AC-8, and user-management AC-47 regression work; no test-source changes since entry 13.
- HEAD: 271eae9c6d9f3336920221b29475252e72490d41
- Line delta since entry 13: tests +0/−0; other +0/−0.
## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|
| D-1 | 5 | `web/src/app/leaveGuard.tsx` | После 401 экран входа показан, предупреждение о потере одноразового текста остаётся доступным. Первый сбой: `AssertionError: expected [ …(2) ] to not include <div role="dialog" …(5)>…(1)</div>` | `authFlow.test.tsx: dismisses the one-time draft warning when a session expires (AC-3, AC-5)` | fixed | `88d560f1` |
| D-2 | 8 | `web/src/features/desk/ConnectUnitPage.tsx` | После смены руководителя отправлены два POST. Ответ нового POST первым показал своё приглашение, поздний ответ исходного POST заменил его без подтверждения. Первый сбой постоянной проверки: `AssertionError: expected [ …(2) ] to have a length of 1 but got 2`. | `ConnectUnitPage.test.tsx: waits for the first invitation to be handled before issuing another (AC-3, AC-5)` | fixed | `aa96e05b` |
| D-3 | 10 | `web/src/features/desk/AccountModal.tsx` | После смены назначения явная «Отмена» оставляет окно открытым и спрашивает подтверждение вопреки `user-management` AC-47. `AssertionError: expected [ …(2) ] to not include <div role="dialog" …(5)>…(1)</div>` | `ConnectUnitPage.test.tsx: guards closing the stale head draft and honors explicit Cancel (AC-3, AC-5, AC-47)` и `guards closing the stale HR draft and honors explicit Cancel (AC-3, AC-5, AC-47)` | fixed | `96913285` |

Диагностика D-2: `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.concurrent.tmp.test.tsx -t "preserves the displayed invitation"` → exit 1, 1 сбой, 20 тестов вне фильтра. Два управляемых ответа подтвердили отправку для двух разных сотрудников. После завершения второго POST тест дождался текста `#token=replacement`, после завершения первого получил `#token=test-only`. Временный файл удалён. При проверке исправления нужно сохранить ввод новой формы при закрытии окна скопированного приглашения. Общая защита может запросить подтверждение из-за правок в новой форме. Регрессия учитывает оба варианта закрытия и проверяет отправку её первоначального адреса.

Предварительный прогон выявил расхождения в тестовых таблицах, фикстурах и ожидаемых формулировках. Два сбоя первого адресного прогона относились к новой тестовой настройке и исправлены. В адресных проверках отклонений реализации от критериев приёмки не выявлено.

Контрольный прогон записи 6. Перед запуском `suite-git-check` подтвердил ожидаемый HEAD; тестовый набор запускался с Node 24.15.0.

- Command: `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users`.
- Scope: impacted
- Scope evidence: проверены оболочка и перечисленные затронутые области SPA, включая переход на вход при истечении сессии с открытым предупреждением о потере одноразового текста. Серверные тесты и остальные веб-модули эта дельта не затрагивает.
- Result: pass — 873 из 873 тестов в 84 файлах, exit 0. Сбоев и пропусков нет. В выводе были сообщения jsdom о `getComputedStyle` с псевдоэлементами.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений и ошибок.
- Smoke: skipped — в `commands.yaml` команда `smoke` не задана.
- Allowance: проверен сценарий очистки предупреждения после 401 и перехода на вход (AC-3, AC-5); существующие тесты оболочки и выдачи ссылок прогнаны совместно.
- HEAD: fcad9f8bb1f72255f21caaa9e82077f6b996f23c
- Line delta: tests +1066/−45 (net 1021); other +7420/−3931 (net 3489).

Terminal full-suite run for PR review. `suite-git-check` passed immediately before the test commands at HEAD `053f463fa43ca128e5292a55800b9fcacbf617f8`. Node 24.15.0 was prepended from `.asd/tmp/node-24.15/node-v24.15.0-win-x64`; `VITEST_MAX_WORKERS=6`. A concurrent documentation-only commit advanced HEAD to `f0a0da1360c04f0f3b38e4e11dfb4b9ab28de74e` during the run; `git diff --quiet 053f463f..HEAD -- src tests web/src openapi` confirmed no code, test, or OpenAPI changes. Both test commands began after the recorded suite-git-check at the stated HEAD. The PR phase transition closed the original timing op while the runner continued; a second suite op under `pr#1` records this completion.

- Command: `dotnet test --solution Kalibr.slnx`, then `npm --prefix web test`.
- Scope: full
- Scope evidence: both unfiltered commands ran the complete solution and all Vitest files without test-name or path filters.
- Result: pass — server 972/972 (0 failed, 0 skipped); web 906/906 in 85 files; both exit 0. Vitest emitted jsdom `getComputedStyle` pseudo-element notices.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off`, and `npm --prefix web run build` all exit 0. .NET build: 0 warnings, 0 errors.
- Smoke: skipped — `commands.yaml` has no smoke command.
- Allowance: confirms the complete server and SPA behavior set after the implementation review; no test-source changes since the prior terminal run.
- HEAD: 053f463fa43ca128e5292a55800b9fcacbf617f8
- Line delta since entry 13: tests +0/−0; other +1051/−1030.
