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

До выбора новых проверок запущены существующие серверный и веб-наборы на `d782a17ef3ca1715731264330386229686e35bfa`. Платформа, управление пользователями, продвижение, рабочий стол, OpenAPI и общие компоненты SPA затронуты одновременно. После применения исключений consumer-review в diff 158 файлов, среди которых есть изменения от обновления ASD. Прогоны использовали рабочие команды проекта, веб-набор запускался под Node 24.15.0 и npm 11.12.1. Для следующего полного прогона запускать сервер и веб по очереди.

## Area runs

| Stage | Area | Command | Relevant paths | State | HEAD | Result |
|---|---|---|---|---|---|---|
| pre-strategy | backend | `dotnet test --solution Kalibr.slnx` | `src/`, `openapi/`, `tests/Kalibr.Tests/` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 2, 952 пройдено, 2 сбоя, 0 пропущено из 954. Первый сбой: `OptimisticConcurrencyTests.Ac5_EveryOperationOfTheContractThatTakesIfMatch_IsCheckedHere_AndNoCheckedRowIsOfARouteThatIsGone`, в таблице нет нового POST перевыпуска. Второй: `AuthorizationTests.Ac6_EveryOperationOfTheContract_IsCheckedHereOrNamedAsOpenToAnonymous_AndNoCheckedRowIsOfARouteThatIsGone`, первый неучтённый маршрут `GET /api/v1/mail-settings`. |
| pre-strategy | web | `npm --prefix web test` | `web/src/`, `web/package.json` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 1, 848 пройдено, 6 сбоев из 854. Первый сбой `linkScreens.test.tsx`, `explains an address without a token and offers no form`, старый текст «Откройте ссылку из письма полностью.». Всего три сбоя в `linkScreens.test.tsx`, два в `ConnectUnitPage.test.tsx`, один в `UnitPositionsModal.test.tsx`. |
| pre-strategy | web, диагностика | `npm --prefix web test -- src/features/org-structure/UnitPositionsModal.test.tsx` | `web/src/features/org-structure/UnitPositionsModal*` | done | d782a17ef3ca1715731264330386229686e35bfa | exit 0, 6 из 6. В полном прогоне текст «Выберите должность» одновременно совпал с placeholder и сообщением об ошибке. Проверить при последовательном прогоне. При повторе уточнить локатор в рамках существующей проверки обязательного поля. |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-1, AC-2, AC-8. Настройка отправки | Запуск без настроек SMTP может падать или попытаться подключиться к реле. Ошибка SMTP может выдать результат ручного режима | интеграционный | add | Хост с `App__SmtpEnabled=false` и явно непригодной или пустой SMTP-конфигурацией должен запускаться, отдавать только признак режима и выполнять локальные операции. Где доступно, наблюдать отсутствие вызова SMTP через изолированный тестовый транспорт. Обязательность публичного адреса сохраняется. Сохранить проверки `PlatformTests`, `MailTransportTests`, `MailFailureTests`, `CareerMailFailureTests` для режима по умолчанию и отказа реле. |
| AC-2, AC-3, AC-5, AC-8. Приглашение и сброс | Ошибка в правах, продлении, отзыве или журналировании действующей ссылки | интеграционный, PostgreSQL | add | Два режима используют одни учётные записи и идентификаторы. Проверить создание, вход и восстановление без SMTP, анонимный сброс без выдачи, `no-store` при выдаче, одноразовое погашение, срок, явный перевыпуск, отзыв предыдущей ссылки и сессий при сбросе, отсутствие исходного токена и ссылки в хранимых данных и журнале. Повторно использовать `AccountLinkTests`, `AccountLinkRaceTests`, `AccountLinkLimitTests` и `SessionTests` там, где они уже проверяют общий механизм. |
| AC-4, AC-9. Назначение текста | Новый оценивающий получает отдельные письма или приглашение без назначенных кандидатур. Зарегистрированному предлагается зарегистрироваться повторно | интеграционный, Mailpit | add | Расширить тесты продвижения, чтобы проверить одно совмещённое сообщение для новой записи с обеими ссылками и несколькими назначенными людьми. Для зарегистрированной записи проверить письмо об оценке без регистрации. Прежняя ссылка ожидающей регистрации остаётся действующей. Использовать нейтральные смысловые признаки и адресность без фиксации полного текста. Обычная регистрация остаётся за тестами `AccountLinkTests`. |
| AC-5, AC-8, AC-10. Сводка руководителя | Чужие кандидатуры или секрет видны из другого подразделения. GET создаёт ссылку. Повторный вход отзывает ещё действующую ссылку | интеграционный, PostgreSQL | add | Проверить переход и создание допустимых записей, дедупликацию по оценивающему и все относящиеся к его оценке кандидатуры, прохождение оценки после регистрации, отказ другой роли и подразделения, статус неготовой и привилегированной записи без токена, POST первого выпуска, GET без побочного эффекта, сохранение действующей ссылки при повторном входе, 412 и явный перевыпуск. Для гонки использовать детерминированную синхронизацию, проверять что действующей остаётся только принятая версия. Таблицы `AuthorizationTests` и `OptimisticConcurrencyTests` дополнить новыми маршрутами без ослабления общего покрытия. |
| AC-4, AC-5, AC-8, AC-10. Подготовка сообщения в SPA | Дублирующий POST при монтировании, потеря сообщений других строк при 412, повторная выдача без согласия, недоступное копирование или неправильный `mailto:` | компонентный, Vitest с моками HTTP | add | Проверить готовое сообщение при первом показе, один POST в StrictMode, явное подтверждение замены, read-only GET после 412 и сохранение действующих остальных строк, очистку текста при уходе с экрана. Проверить совпадение копии и декодированного текста `mailto:`, UTF-8/CRLF, ручное выделение без Clipboard и отсутствие признака отправки. Отдельно проверить режимы входа и штатные фикстуры `mail-settings` и `commission-sessions/mine`. |
| AC-7, AC-8. Восстановление единственного администратора | Команда затрагивает другую запись, разрешает восстановление при нескольких администраторах или выводит секрет при перенаправлении | интеграционный, PostgreSQL и проверка процесса | add | Использовать `PrepareAdministratorRecoveryAsync` из DI тестового приложения, затем подтвердить однократное погашение ссылкой через HTTP. Проверить ошибочный ID, несколько действующих администраторов, отказ при изменении прав или активации приглашённого администратора в гонке и аудит без секрета. Запустить команду с фиктивным UUID и перенаправленным stdout без рабочей БД, ожидать код 2 и пустой stdout. Эксплуатационную инструкцию сверить с фактическим контрактом в design-promote. |
| AC-10. Информация после отключения SMTP | Член комиссии или руководитель не находит работу и статус обратной связи, видит сведения чужого подразделения или чужой роли | интеграционный и компонентный | add | Проверить новые commission-sessions и feedbackReceived по ролям и переход по ссылкам со страницы продвижения. Сверить остальные события с уже проверяемыми рабочим столом, статусами заявки и задачами оценивающего (`Desk*Tests`, `PromotionCycleTests`, `PromotionResultsTests`). Не дублировать проверку событий, для которых маршруты и права сохранились. |
| Фикстуры и существующие проверки текста | Новые запросы не обслуживаются моками, тесты привязаны к старой фразе | компонентный и контрактный | keep | Исправить пять известных падений в `linkScreens.test.tsx` и `ConnectUnitPage.test.tsx`, сохранив смысл: отсутствие формы без токена, нейтральный ответ при SMTP, корректный сотрудник и его роль. В контрактных таблицах добавить новые строки, отдельно проверить анонимный доступ к настройке и обязательный `If-Match` на перевыпуске. |
| Обновление ASD и удаление памяти | Удаление чужой памяти или расширение проверок на уже проверенное сгенерированное изменение | статический | none | Task 7 сверил миграции, 93 файла памяти и 80 целей sync. По 54 снятым строкам текста из продуктового diff выполнен поиск по репозиторию и оставшимся файлам памяти. Старые формулировки в исторических артефактах сохраняют контекст, активные почтовые ветки продолжают использовать относящиеся к ним сообщения. Устаревшие утверждения действующих тестов перечислены выше, память агентов о снятых формулировках не обнаружена. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

Удаление не предлагается. Поиск меток `temporary(<номер>)` в серверных и веб-тестах не нашёл кандидатов.

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `NoSmtpTests.Ac1_Ac2_Ac3_Ac5_ManualRegistrationAndPasswordRecoveryWorkWithoutAnSmtpServer` | Поиск `mail-settings`, `preparedMail` в `tests/Kalibr.Tests`: прежние тесты получали ссылку из Mailpit, выдача и одноразовое погашение подготовленных ссылок без SMTP не проверялись. | n/a, новая возможность. |
| `NoSmtpTests.Ac7_OperatorRecoveryOnlyForTheSoleActiveAdministrator_AndTheLinkIsSpentThroughHttp` | Поиск `PrepareAdministratorRecoveryAsync` в `tests/Kalibr.Tests`: теста локального восстановления и его гонки с активацией приглашённого администратора не было. | В изолированной копии заблокированы только строки уже активных администраторов. `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-method '*TheHeadReceivesDraftsOnTheFirstDisplay_AndRefreshPreservesTheCurrentLink' --filter-method '*OperatorRecoveryOnlyForTheSoleActiveAdministrator_AndTheLinkIsSpentThroughHttp'` → exit 2, `Kalibr.Tests.NoSmtpTests.Ac7_OperatorRecoveryOnlyForTheSoleActiveAdministrator_AndTheLinkIsSpentThroughHttp`. Восстановление завершилось до активации приглашённого администратора. |
| `NoSmtpTests.Ac7_RecoveryCommandRefusesRedirectedOutput` | Поиск `recover-admin` в `tests/Kalibr.Tests`: теста запуска процесса и проверки stdout не было. | n/a, новая команда. |
| `PromotionRatingMessageTests.Ac5_Ac10_TheHeadReceivesDraftsOnTheFirstDisplay_AndRefreshPreservesTheCurrentLink` | Поиск `rater-messages` в `tests/Kalibr.Tests`: первый выпуск, отказ GET от выпуска, сводка подразделения и сохранение действующей ссылки не проверялись. | В изолированной копии повторный POST перевыпускал выданную ссылку. `dotnet test --project tests/Kalibr.Tests/Kalibr.Tests.csproj --filter-method '*TheHeadReceivesDraftsOnTheFirstDisplay_AndRefreshPreservesTheCurrentLink' --filter-method '*OperatorRecoveryOnlyForTheSoleActiveAdministrator_AndTheLinkIsSpentThroughHttp'` → exit 2, `Kalibr.Tests.PromotionRatingMessageTests.Ac5_Ac10_TheHeadReceivesDraftsOnTheFirstDisplay_AndRefreshPreservesTheCurrentLink`. Повторный ответ выдал `Ready` вместо `PreviouslyIssued`. |
| `PromotionRatingMessageTests.Ac5_Ac8_ReplacementRequiresTheCurrentVersionAndAnExpiredLinkCannotBeSpent` | Поиск `rater-messages` и `RequiresAdministrator` в `tests/Kalibr.Tests`: прежние тесты ссылки администратора не проверяли перевыпуск руководителем, защиту приглашённого HR и две конкурирующие операции с одним If-Match. | n/a, новый маршрут. |
| `PromotionRatingMessageTests.Ac1_Ac9_SmtpSendsOneCombinedMessageToTheNewRater_AndAnEvaluationOnlyMessageToExistingRaters` | `PromotionCycleTests` проверял приход сообщения об оценке зарегистрированному сотруднику. Проверки сведений нескольких кандидатур и одного совмещённого сообщения новому сотруднику не было. | n/a, новый вариант сообщения. |
| `PromotionRatingMessageTests.Ac10_TheCommissionFindsReviewAndFeedbackInTheSystem_WithFeedbackRestrictedToResponsibleRoles` | Поиск `commission-sessions/mine`, `feedbackReceived` в серверных тестах: прежний жизненный цикл проверял подтверждение кандидатом, но не поиск работы комиссией и видимость нового поля в рейтинге. | n/a, новая проекция. |
| `linkScreens.test.tsx > directs the user to the administrator when SMTP is disabled (sprint 009 AC-4)` | Прежний `linkScreens.test.tsx` проверял отправку запроса сброса. Указаний об администраторе и отсутствия запроса без SMTP в нём не было. | n/a, новый режим формы. |
| `RatingMessagesPage.test.tsx > prepares the message once on first display, supports delivery, and drops the draft after leaving` | Поиск `rater-messages`, `mailto` в веб-тестах: выдача при первом показе, кодирование черновика, копирование и очистка текста не проверялись. | В изолированной копии каждый повтор эффекта делал новый POST. `npm --prefix web test -- src/features/promotion/RatingMessagesPage.test.tsx -t 'prepares the message once on first display'` → exit 1, `prepares the message once on first display, supports delivery, and drops the draft after leaving`. При первом показе черновик исчез. |
| `RatingMessagesPage.test.tsx > asks before replacing a live link and refreshes only by GET after a 412` | Поиск `rater-messages`, `PreviouslyIssued` в веб-тестах: диалог отзыва и обновление текущего списка после 412 не проверялись. | n/a, новый сценарий. |
| `RatingMessagesPage.test.tsx > exposes draft, review and missing-feedback actions through commission discovery` | Поиск `commission-sessions/mine` в веб-тестах: новая навигация комиссии и руководителя не проверялась. | n/a, новый сценарий. |

Таблицы маршрутов `AuthorizationTests` и `OptimisticConcurrencyTests` дополнены без исключений. В фикстурах `linkScreens` и `ConnectUnitPage` обновлены ответы API и ожидаемые формулировки.

## Suite run

Полный контрольный прогон выполнен последовательно. Предварительные результаты сохранены в `Area runs`.

- Command: `dotnet test --solution Kalibr.slnx` и затем `npm --prefix web test`.
- Scope: full
- Scope evidence: изменения общей платформы, доступа, API, испытательной инфраструктуры и SPA затрагивают несколько модулей одновременно. Выбор отдельных тестов не покрывал бы общие зависимости.
- Result: pass — сервер 961 из 961, веб 858 из 858 в 85 файлах. Оба раннера завершились с кодом 0. Сбоев и пропусков нет.
- Lint / build: pass — `npm --prefix web run lint`, `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` завершились с кодом 0. Сборка .NET без предупреждений.
- Allowance: проверки охватывают выдачу доступа и безопасное локальное восстановление с PostgreSQL, полный переход к круговой оценке без SMTP, адресность сообщений при SMTP, обнаружение действий комиссии и временное хранение черновика в веб-интерфейсе. Две детерминированные гонки и общие фикстуры обслуживают разные серверные контракты.
- HEAD: b9ed4f4cc8078096a191549e1843842d8a95e6c2
- Line delta: tests +651/−6 (net 645); other +7319/−3926 (net 3393)

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

Предварительный прогон выявил расхождения в тестовых таблицах, фикстурах и ожидаемых формулировках. Два сбоя первого адресного прогона относились к новой тестовой настройке и исправлены. В адресных проверках отклонений реализации от критериев приёмки не выявлено.
