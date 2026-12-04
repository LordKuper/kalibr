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

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

До выбора новой проверки в записи 2 на чистых путях к коду, тестам и заглушкам на `10e21ad4928a03077df8c907f28a63301ef35d6c` серверный impacted-набор прошёл 326 из 326, веб-набор — 338 из 338 в 32 файлах. Оба раннера завершились с кодом 0. Первая попытка запуска сервера завершилась до исполнения тестов с кодом 5 из-за недопустимых внутренних подстановок в фильтре класса xUnit. Повтор с фильтрами по префиксам классов прошёл.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5, AC-8 · «Пользователи» и подключение подразделения | Пока режим доставки неизвестен, действие может отозвать действующую ссылку без подтверждения | Компонентный | none | Сценарии `userMail.test.tsx` для приглашения и сброса ждут загрузку режима, а `ConnectUnitPage.test.tsx` проверяет отказ получения режима, повтор и подтверждение. Их доказательства перенесены в запись 1. |
| AC-3, AC-5 · Рабочий стол | После ошибки запроса режима администратор не может подготовить приглашение с рабочего стола | Компонентный | add | `ExpectedActions` показывает собственную кнопку повтора. Проверка другого экрана не выявляет потерю этой кнопки. Проверяем, что при ошибке приглашение не выпускается и что повтор разрешает ручную подготовку. |
| AC-5, AC-8, AC-10 · Выдача черновика после активации и ограничения учётной записи | Регистрация выигрывает блокировку, но руководитель теряет черновик оценки. Изменение проверок может допустить ссылку для неподходящей учётной записи | Интеграционный, PostgreSQL | none | `PromotionRatingMessageTests` проверяет гонку первой подготовки с регистрацией, ограничения для приглашённого HR, срок и конфликт версий, а `NoSmtpTests` и `AccountLinkTests` проверяют выдачу и погашение приглашений администратором. Изменённый выпуск по SMTP покрывает сценарий совмещённого сообщения. |
| AC-10 · Уведомления и действия без SMTP | Оценивающий не видит срок, HR не находит заявки без решения | Интеграционный | none | `PromotionDeskActionTests` проверяет срок и снятие действия после оценки. `PromotionResultsTests` проверяет фильтр заявок без решения от лица HR. Матрица маршрутов и доказательства остались в записи 1. |
| AC-4, AC-10 · `PreparedMail` в сводке, диалоге и подключении сотрудника | Изменение отображения ломает открытие черновика или копирование | Компонентный и статический | none | `RatingMessagesPage.test.tsx` проверяет доступность действий, одинаковый текст для показа и копирования, кодирование `mailto:` и очистку черновика. `userMail.test.tsx` и `ConnectUnitPage.test.tsx` проверяют показ подготовленного текста в диалоге. У создания сотрудника сохранён общий компонент с теми же настройками по умолчанию. Тип и размер кнопок сверены по коду с правилами действий в строке. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

Удаления не требуются. Изменённые проверки охватывают разные контракты.

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `DeskPage.test.tsx > restores manual invitation preparation when delivery settings are retried (AC-3, AC-5)` | Без уведомления о сбое в `DeskPage.tsx` все 18 прежних тестов страницы остаются зелёными. `npm --prefix .asd/tmp/009-entry2-desk-proof/web test -- src/features/desk/DeskPage.test.tsx -t '^(?!.*restores manual invitation preparation)'` → exit 0. | Из изолированной копии убрано уведомление с повтором в `DeskPage.tsx`. `npm --prefix .asd/tmp/009-entry2-desk-proof/web test -- src/features/desk/DeskPage.test.tsx -t 'restores manual invitation preparation'` → exit 1, `restores manual invitation preparation when delivery settings are retried (AC-3, AC-5)`. Не найдена кнопка «Повторить». |

## Suite run

Полный контрольный прогон выполнен последовательно. Предварительные результаты сохранены в `Area runs`.

- Command: `dotnet test --solution Kalibr.slnx` и затем `npm --prefix web test`.
- Scope: full
- Scope evidence: изменения общей платформы, доступа, API, испытательной инфраструктуры и SPA затрагивают несколько модулей одновременно. Выбор отдельных тестов не покрывал бы общие зависимости.
- Result: pass — сервер 961 из 961, веб 858 из 858 в 85 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений.
- Allowance: проверки охватывают выдачу доступа и безопасное локальное восстановление с PostgreSQL, полный переход к круговой оценке без SMTP, адресность сообщений при SMTP, обнаружение действий комиссии и временное хранение черновика в веб-интерфейсе. Две детерминированные гонки и общие фикстуры обслуживают разные серверные контракты.
- HEAD: b9ed4f4cc8078096a191549e1843842d8a95e6c2
- Line delta: tests +825/−12 (net 813); other +7372/−3928 (net 3444)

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

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

Предварительный прогон выявил расхождения в тестовых таблицах, фикстурах и ожидаемых формулировках. Два сбоя первого адресного прогона относились к новой тестовой настройке и исправлены. В адресных проверках отклонений реализации от критериев приёмки не выявлено.
