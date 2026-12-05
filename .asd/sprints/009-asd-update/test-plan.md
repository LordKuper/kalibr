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

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

До выбора новой проверки в записи 2 на чистых путях к коду, тестам и заглушкам на `10e21ad4928a03077df8c907f28a63301ef35d6c` серверный impacted-набор прошёл 326 из 326, веб-набор — 338 из 338 в 32 файлах. Оба раннера завершились с кодом 0. Первая попытка запуска сервера завершилась до исполнения тестов с кодом 5 из-за недопустимых внутренних подстановок в фильтре класса xUnit. Повтор с фильтрами по префиксам классов прошёл.

В записи 3 предварительный прогон на `d9ce9aeb84c7cd3ac39ad220387797a99dc432c3` выявил устаревшее ожидание `RequiresAdministrator` для HR в `PromotionRatingMessageTests.Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent`. Получен `PreviouslyIssued`. Сервер: 154 прошло, 1 сбой, 0 пропусков, exit 2. Веб: 19 из 19 в 6 файлах, exit 0.

В записи 4 предварительный прогон `npm --prefix web test -- src/features/users src/features/desk` на `004e5040ea0e1f7faea883027e06598c5da3932d` прошёл: 298 из 298 в 24 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам и заглушкам были чисты. Семь ожидаемых сбоев на прежнем коде описаны в записи 3 и в адресной перепроверке после ревью ниже.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5, AC-8 · Подтверждение замены ссылки при устаревшем кэше SMTP | Приглашение или сброс пароля отзывает прежнюю ссылку до согласия отправителя | Компонентный | none | Два варианта в `userMail.test.tsx` и сценарий в `DeskPage.test.tsx` на прежнем коде обнаружили POST при первом клике. В текущем коде они проверяют предупреждение, отмену без POST, один POST после подтверждения и показ черновика из ручного ответа. Подключение подразделения использует тот же хук повторной отправки и отдельно проверяет открытие диалога в обоих режимах. |
| AC-3, AC-5 · Ожидание режима доставки | Действие недоступно, а пользователь не видит причину | Компонентный | none | Четыре действующих сценария в `userMail.test.tsx`, `DeskPage.test.tsx` и `ConnectUnitPage.test.tsx` на прежнем коде не нашли видимый `role="status"`. На текущем коде они проверяют видимость текста, отсутствие POST до ответа и исчезновение пояснения после загрузки. |
| AC-3, AC-5, AC-8 · Уход до подтверждения перевыпуска | Подтверждение на следующем экране запускает POST и отзывает ссылку | Компонентный | keep | Расширены действующие сценарии устаревшего кэша SMTP для приглашения и сброса пароля в `userMail.test.tsx`, для рабочего стола в `DeskPage.test.tsx`. Back закрывает диалог перевыпуска без POST. На рабочем столе независимо открытый диалог сохраняется. Сохранены ветки отмены и явного подтверждения. |
| AC-3, AC-5, AC-10 · Выдача и потеря одноразового текста | Переход либо закрытие до ответа или до показа текста делает его недоступным. Пагинация либо сбой буфера обмена ошибочно снимают защиту | Компонентный | add | Проведены переходы реальным роутером при открытом подтверждении, до завершения POST и после отображения текста. Проверены отложенное локальное закрытие, Escape, переход мастера, смена подразделения, `beforeunload`, удачное и отклонённое копирование, `mailto:`, несколько страниц и отсутствие действующего секрета. |
| AC-61 · Общий guard несохранённых форм | Закрытие одной операции снимает защиту данных второй формы или открывает второе предупреждение | Компонентный | keep | Сохранены действующие проверки обычного сохранения, переходов Back/Forward, закрытия формы и браузерного предупреждения. В `leaveGuard.test.tsx` две формы регистрируют правки. Переход ждёт первую и спрашивает один раз, когда во второй остаются правки. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `userMail.test.tsx: holds Back during account mail issuance and handles a %s response` | `rg -n 'navigate\(-1\)\|beforeunload' web/src/features/users/userMail.test.tsx` на `dfb0eeb3` не нашёл перехода при отложенной выдаче. Существующий сценарий ожидания проверял только блокировку повторной отправки. | Fail-first A → exit 1 для `holds Back during account mail issuance and handles a manual response`, `…a SMTP response` и `…a error response`. Во всех трёх Back преждевременно показал предыдущую страницу. Runs: 1. |
| `userMail.test.tsx: warns before Escape and footer close until the invitation is copied successfully` | `rg -n 'Escape\|clipboard\|beforeunload' web/src/features/users/userMail.test.tsx` на `dfb0eeb3` не нашёл проверки защиты черновика после создания пользователя. | Fail-first A → exit 1 для `warns before Escape and footer close until the invitation is copied successfully`. Браузер позволил выгрузить страницу после отклонённого копирования. Runs: 1. |
| `userMail.test.tsx: rechecks a close requested during account creation when the manual draft arrives` | `rg -n 'Escape\|deferred' web/src/features/users/userMail.test.tsx` на `0b93977b` не нашёл запроса закрытия окна во время POST создания. | Fail-first B → exit 1 для `rechecks a close requested during account creation when the manual draft arrives`. Черновик получен, предупреждение о его потере после ранее запрошенного закрытия отсутствовало. Runs: 1. |
| `ConnectUnitPage.test.tsx: closes confirmation on unit change and guards a live invitation when changing units` | `rg -n 'navigate\(' web/src/features/desk/ConnectUnitPage.test.tsx` на `dfb0eeb3` не нашёл смены подразделения во время перевыпуска. | Fail-first A → exit 1 для `closes confirmation on unit change and guards a live invitation when changing units`. Диалог предыдущего подразделения остался доступен после перехода. Runs: 1. |
| `OnboardEmployeePage.test.tsx: keeps the invitation between wizard steps and asks before starting another employee` | `rg -n 'preparedMail\|Текст сообщения' web/src/features/desk/OnboardEmployeePage.test.tsx` на `dfb0eeb3` не нашёл защиты ручного приглашения в мастере. | Fail-first A → exit 1 для `keeps the invitation between wizard steps and asks before starting another employee`. Подготовленный текст не включил браузерную защиту. Runs: 1. |
| `RatingMessagesPage.test.tsx: holds Back until the first preparation returns and protects uncopied messages across pages`, `allows leaving a %s message without a temporary link that still works` | `rg -n 'navigate\(-1\)\|beforeunload\|PROMOTION_PAGE_SIZE\|истекла' web/src/features/promotion/RatingMessagesPage.test.tsx` на `dfb0eeb3` не нашёл проверок ухода до ответа, защиты текста на другой странице, зарегистрированной либо истёкшей выдачи. | Fail-first A → exit 1 для `holds Back until the first preparation returns and protects uncopied messages across pages`. Back ушёл со сводки до ответа. Два случая без действующего секрета проверяют границу новой защиты. Runs: 1. |
| `leaveGuard.test.tsx: uses one warning for a second unsaved form after the first form saves` | `rg -n 'useLeaveGuard\(' web/src/app/leaveGuard.test.tsx` на `dfb0eeb3` нашёл один регистратор состояния формы. Проверки оставшихся правок другой формы во время завершения первой не было. | n/a. Сценарий проверяет совместимость изменённого общего guard с обычными формами. |

## Suite run

Полный контрольный прогон выполнен последовательно. Предварительные результаты сохранены в `Area runs`.

- Command: `dotnet test --solution Kalibr.slnx` и затем `npm --prefix web test`.
- Scope: full
- Scope evidence: изменения общей платформы, доступа, API, испытательной инфраструктуры и SPA затрагивают несколько модулей одновременно. Выбор отдельных тестов не покрывал бы общие зависимости.
- Result: pass — сервер 961 из 961, веб 858 из 858 в 85 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений.
- Allowance: проверки охватывают выдачу доступа и безопасное локальное восстановление с PostgreSQL, полный переход к круговой оценке без SMTP, адресность сообщений при SMTP, обнаружение действий комиссии и временное хранение черновика в веб-интерфейсе. Две детерминированные гонки и общие фикстуры обслуживают разные серверные контракты.
- HEAD: b9ed4f4cc8078096a191549e1843842d8a95e6c2
- Line delta: tests +1066/−45 (net 1021); other +7420/−3931 (net 3489)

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

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

Предварительный прогон выявил расхождения в тестовых таблицах, фикстурах и ожидаемых формулировках. Два сбоя первого адресного прогона относились к новой тестовой настройке и исправлены. В адресных проверках отклонений реализации от критериев приёмки не выявлено.
