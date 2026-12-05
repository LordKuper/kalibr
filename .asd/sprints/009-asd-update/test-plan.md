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

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

До выбора новой проверки в записи 2 на чистых путях к коду, тестам и заглушкам на `10e21ad4928a03077df8c907f28a63301ef35d6c` серверный impacted-набор прошёл 326 из 326, веб-набор — 338 из 338 в 32 файлах. Оба раннера завершились с кодом 0. Первая попытка запуска сервера завершилась до исполнения тестов с кодом 5 из-за недопустимых внутренних подстановок в фильтре класса xUnit. Повтор с фильтрами по префиксам классов прошёл.

В записи 3 предварительный прогон на `d9ce9aeb84c7cd3ac39ad220387797a99dc432c3` выявил устаревшее ожидание `RequiresAdministrator` для HR в `PromotionRatingMessageTests.Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent`. Получен `PreviouslyIssued`. Сервер: 154 прошло, 1 сбой, 0 пропусков, exit 2. Веб: 19 из 19 в 6 файлах, exit 0.

В записи 4 предварительный прогон `npm --prefix web test -- src/features/users src/features/desk` на `004e5040ea0e1f7faea883027e06598c5da3932d` прошёл: 298 из 298 в 24 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам и заглушкам были чисты. Семь ожидаемых сбоев на прежнем коде описаны в записи 3 и в адресной перепроверке после ревью ниже.

В записи 5 предварительный прогон `npm --prefix web test -- src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `4097865ba2f57d0d3bf12d59ffb45e81ee77cd9e` охватил 84 веб-файла, 869 из 872 тестов прошли, exit 1. Пути к рабочему коду, тестам, OpenAPI и заглушкам были чисты до и после. Три сценария в `userMail.test.tsx` исчерпали 5000 мс, сбоев утверждений не было.

В записи 6 предварительный прогон `npm --prefix web test -- --maxWorkers=6 src/app src/features/auth src/features/career src/features/desk src/features/org-import src/features/org-structure src/features/positions src/features/promotion src/features/users` на `6428aae815655fff8e18559edf4f02f744471df1` прошёл: 873 из 873 в 84 файлах, exit 0. HEAD совпал до и после прогона, пути к коду, тестам, OpenAPI и заглушкам были чисты с учётом неотслеживаемых файлов. Повтор исправил запись кода завершения раннера.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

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

## Suite run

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

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|
| D-1 | 5 | `web/src/app/leaveGuard.tsx` | После 401 экран входа показан, предупреждение о потере одноразового текста остаётся доступным. Первый сбой: `AssertionError: expected [ …(2) ] to not include <div role="dialog" …(5)>…(1)</div>` | `authFlow.test.tsx: dismisses the one-time draft warning when a session expires (AC-3, AC-5)` | fixed | `88d560f1` |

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
