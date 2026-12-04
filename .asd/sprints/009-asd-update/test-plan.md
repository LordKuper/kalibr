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

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

До выбора новой проверки в записи 2 на чистых путях к коду, тестам и заглушкам на `10e21ad4928a03077df8c907f28a63301ef35d6c` серверный impacted-набор прошёл 326 из 326, веб-набор — 338 из 338 в 32 файлах. Оба раннера завершились с кодом 0. Первая попытка запуска сервера завершилась до исполнения тестов с кодом 5 из-за недопустимых внутренних подстановок в фильтре класса xUnit. Повтор с фильтрами по префиксам классов прошёл.

В записи 3 предварительный прогон на `d9ce9aeb84c7cd3ac39ad220387797a99dc432c3` выявил устаревшее ожидание `RequiresAdministrator` для HR в `PromotionRatingMessageTests.Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent`. Получен `PreviouslyIssued`. Сервер: 154 прошло, 1 сбой, 0 пропусков, exit 2. Веб: 19 из 19 в 6 файлах, exit 0.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-11 · Ручная выдача и перевыпуск ссылок | Прежний запрет может лишить назначенных HR, глобального администратора или руководителя регистрации; перевыпуск может раскрыть доступ вне назначения, оставить действующим старый токен или изменить права при погашении | Интеграционный, PostgreSQL | add | Один сценарий проверяет переход через HTTP от назначения до выдачи, подтверждённого перевыпуска и входа всех трёх получателей с прежними правами. Он проверяет этап, блокировку, область руководителя, отказы для других ролей и обязательную актуальную версию. |
| AC-5, AC-8 · Истечение и конкурентный перевыпуск | Изменение теста может потерять проверку истечения или принять два перевыпуска по одной версии | Интеграционный, PostgreSQL | keep | `Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent` сохраняет отказ по истёкшей ссылке, детерминированную гонку и одноразовость. Удалено устаревшее ожидание о роли HR, которое заменяет сценарий AC-11. |
| AC-11 · Отображение подготовленных ссылок | Удаление прежнего статуса может повлиять на обработку готового черновика и явное подтверждение замены | Компонентный и контрактный | none | `RatingMessagesPage.test.tsx` проверяет те же состояния выдачи и подтверждения для любого получателя. Готовые строки не зависят от роли получателя. Схема сверяется при сборке и проверке API. |
| AC-3, AC-5, AC-8 · Перевыпуск при смене режима доставки | Вкладка с кэшированным SMTP может отозвать действующую ссылку до согласия отправителя | Компонентный | add | Два действия в списке пользователей и общее действие рабочего стола проверяют отмену без POST, единственный POST после подтверждения и показ подготовленного сообщения из ручного ответа. |
| wave-1/iter-02, замечание 2 · Загрузка параметров доставки | Признак загрузки может остаться только внутри отключённого действия | Компонентный | keep | Действующие сценарии списка пользователей, рабочего стола и подключения подразделения расширены проверкой видимого текста с `role="status"` во время отложенного ответа и его исчезновения после ответа. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `PromotionRatingMessageTests.cs:Ac11_TheHeadCanIssueAndReplaceRegistrationLinksForAssignedPrivilegedRaters` | В изолированной копии `8dab3dd9^` без нового сценария пять прежних проверок после удаления устаревшего ожидания зелёные. `dotnet .asd/tmp/009-entry3-rater-proof/before/tests/Kalibr.Tests/bin/Debug/net10.0/Kalibr.Tests.dll -class Kalibr.Tests.PromotionRatingMessageTests -method- Kalibr.Tests.PromotionRatingMessageTests.Ac11_TheHeadCanIssueAndReplaceRegistrationLinksForAssignedPrivilegedRaters` → exit 0. | Fail-first на `8dab3dd9^`: `dotnet .asd/tmp/009-entry3-rater-proof/before/tests/Kalibr.Tests/bin/Debug/net10.0/Kalibr.Tests.dll -method Kalibr.Tests.PromotionRatingMessageTests.Ac11_TheHeadCanIssueAndReplaceRegistrationLinksForAssignedPrivilegedRaters` → exit 1, `Kalibr.Tests.PromotionRatingMessageTests.Ac11_TheHeadCanIssueAndReplaceRegistrationLinksForAssignedPrivilegedRaters`: глобальный администратор получил `RequiresAdministrator` вместо `Ready`. Проверен один тест, runs: 1. |
| `userMail.test.tsx: %s confirms and handles a manual response with cached SMTP enabled (AC-3, AC-5, AC-8)` | Изолированная копия `fa74ed8b^` с прежним кодом и прежними тестами. `npm --prefix .asd/tmp/009-fix2-proof/web test -- src/features/users/userMail.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/DeskPage.test.tsx` → exit 0, 41 из 41. | Fail-first на `fa74ed8b^` с тестами из `3b1a1ae4`. `npm --prefix .asd/tmp/009-fix2-proof/web test -- src/features/users/userMail.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/DeskPage.test.tsx -t 'cached SMTP enabled\|explains the loading delivery mode\|waits for the delivery mode'` → exit 1. Варианты `resend-invitation` и `send-password-reset` упали на первом клике с одним POST при ожидаемых нуле. runs: 1 (общий прогон). |
| `DeskPage.test.tsx: confirms and handles a manual response with cached SMTP enabled (AC-3, AC-5, AC-8)` | Тот же изолированный прогон прежних тестов на `fa74ed8b^`, 41 из 41, exit 0. | Fail-first на `fa74ed8b^` с тестами из `3b1a1ae4`. `npm --prefix .asd/tmp/009-fix2-proof/web test -- src/features/users/userMail.test.tsx src/features/desk/ConnectUnitPage.test.tsx src/features/desk/DeskPage.test.tsx -t 'cached SMTP enabled\|explains the loading delivery mode\|waits for the delivery mode'` → exit 1. `confirms and handles a manual response with cached SMTP enabled (AC-3, AC-5, AC-8)` упал на первом клике с одним POST при ожидаемых нуле. runs: 1 (тот же прогон). |

## Suite run

Полный контрольный прогон выполнен последовательно. Предварительные результаты сохранены в `Area runs`.

- Command: `dotnet test --solution Kalibr.slnx` и затем `npm --prefix web test`.
- Scope: full
- Scope evidence: изменения общей платформы, доступа, API, испытательной инфраструктуры и SPA затрагивают несколько модулей одновременно. Выбор отдельных тестов не покрывал бы общие зависимости.
- Result: pass — сервер 961 из 961, веб 858 из 858 в 85 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений.
- Allowance: проверки охватывают выдачу доступа и безопасное локальное восстановление с PostgreSQL, полный переход к круговой оценке без SMTP, адресность сообщений при SMTP, обнаружение действий комиссии и временное хранение черновика в веб-интерфейсе. Две детерминированные гонки и общие фикстуры обслуживают разные серверные контракты.
- HEAD: b9ed4f4cc8078096a191549e1843842d8a95e6c2
- Line delta: tests +892/−12 (net 880); other +7365/−3929 (net 3436)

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

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

Предварительный прогон выявил расхождения в тестовых таблицах, фикстурах и ожидаемых формулировках. Два сбоя первого адресного прогона относились к новой тестовой настройке и исправлены. В адресных проверках отклонений реализации от критериев приёмки не выявлено.
