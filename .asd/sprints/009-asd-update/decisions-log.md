---
responsibility:
  owns: approved decisions for THIS sprint
  excludes: cross-sprint/durable decisions, sprint state, review notes
  delegates_to: docs/** + adr fold targets (durable design decisions), CHANGELOG.md (releases), .asd/project/stubs.md (standing open defects), .asd/project/retro-backlog.md (retro row dispositions), state.json (state), reviews/ (verdicts)
---

# Decisions Log

Per-sprint, append-only. Never edited or removed. Created at `scope`, rotated at phase entry (`.asd/rules/artifact-layout.md` "Decisions log"), archived with the sprint.

## Entry format

```markdown
## YYYY-MM-DD — <one-line summary>

- **Decision**: <what was decided> (≤3 sentences)
- **Rationale**: <why> (≤3 sentences)
- **Affected docs**: <links> (unrestricted)
```

A no-op skip, other zero-content decision, dispatch routing line or failed-dispatch reconstruction uses the one-line form instead:

```markdown
- YYYY-MM-DD — <phase> skipped: <reason>
- YYYY-MM-DD — route <taskIds>: <tier>, dispatch HEAD <sha>[; risk <declaration>]
- YYYY-MM-DD — reconstruction: landed <ids>; re-dispatched <ids>
- YYYY-MM-DD — stall: <agent> <dispatch ids>
- YYYY-MM-DD — cleanup checkpoint <sha>
- YYYY-MM-DD — cleanup: removed <paths/symbols>; reverted <ids or none>; verified <build, lint, tests @sha>
```

## Durability rule

A decision whose value must survive this sprint's archival is ALSO written into an existing persistent home — a `docs/` fold target, `CHANGELOG.md`, `.asd/project/stubs.md`, or `.asd/project/retro-backlog.md` (retro row dispositions). Never invent a new document type for this. This log records that the decision was made; the persistent home is what a later sprint can still read.

## Entries

<!-- entries appended below this line -->

- 2026-12-04 — plan: исправлены примеры макетов: ссылки регистрации используют существующий фрагмент `#token`, переносы строк `mailto:` кодируются как CRLF; содержание согласованных сценариев не менялось.
- 2026-12-04 — scope amendment: пользователь выбрал выпуск без обратимого хранения, ссылка готова при показе руководителю. AC-10 заменяет AC-6; Tasks 2 / wave 2, 3 / wave 3 и 5 / wave 5. Стоимость AC-6: 0 итераций и 0 раундов исправлений; AC-10: 0 и 0.
- 2026-12-04 — plan.md accepted (adaptive, оркестратор): задачи следуют согласованным критериям и выбору пользователя, новых зависимостей нет; исходные `dotnet build Kalibr.slnx --tl:off` и `npm --prefix web run build` успешны.
- 2026-12-04 — route Task 1: standard, dispatch HEAD 2fca5f37; risk change: public contract, change: security.
- 2026-12-04 — Task 1: a3cc8d29; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны. npm сообщает предупреждение внешнего env config `global-ignore-file`; проверки сценариев выполняются в impl-test. Результат действий аккаунта для режима без SMTP доделывает Task 2.
- 2026-12-04 — route Task 2: standard, dispatch HEAD f2aaf838; risk change: authentication, change: security.
- 2026-12-04 — Task 2: de76ec1a; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm `global-ignore-file`. Порт для Task 3 требует проверки руководителя и этапа под блокировками и commit до `no-store` ответа; действующую ссылку заменяет только подтверждённая операция с версией. Привилегированные учётные записи выдаёт администратор. `mailto:` и предупреждения — Tasks 4–5; интеграционные проверки — impl-test.
- 2026-12-04 — route Task 3: escalated, dispatch HEAD c4d2aded; risk change: security, change: broad-reasoning.
- 2026-12-04 — Task 3: 35b29983, 974c21f9; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm. Матрица уведомлений и серверные endpoints подготовлены; Task 5 подключает commission-sessions/mine, сводку руководителя и feedbackReceived. Исключения RequiresAdministrator для незарегистрированных HR, глобальных администраторов и руководителей; проверки прав, гонок и транспорта — impl-test.
- 2026-12-04 — route Task 4: standard, dispatch HEAD a729552d; risk change: authentication, change: public contract.
- 2026-12-04 — Task 4: 3c0c98e6; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm. PreparedMail показывает общий текст, mailto и копирование с fallback; Task 5 переиспользует компонент. Фикстуры mail-settings и поведенческие проверки — impl-test.
- 2026-12-04 — route Task 5: standard, dispatch HEAD 27472844; risk change: security, change: public contract.
- 2026-12-04 — Task 5: 58fbc9f0; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm. Список готовится при открытии; повторный выпуск подтверждается, 412 перечитывается GET без выдачи. В impl-test проверить GET/no-store, StrictMode, повторный вход, гонки и фикстуры новых запросов.
- 2026-12-04 — route Task 6: escalated, dispatch HEAD 2237d860; risk change: broad-reasoning.
- 2026-12-04 — Task 6: ed154bf6; ConfigMap и шаблон Secret настроены, YAML проверен; Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm. Документацию пишет оркестратор в design-promote; проектный HTML prepare пока не проходит на составных alias токенах. Bootstrap не восстанавливает пароль действующего администратора; добавлена Task 8.
- 2026-12-04 — route Task 7: escalated, dispatch HEAD 3ddda44a; risk change: broad-reasoning.
- 2026-12-04 — Task 7: 111 хэшей upstream совпадают; миграция 14.5.0 соответствует 93 удалениям памяти 9 снятых агентов; `config-check` и diff-check успешны. Штатный `attribution-check` исправил принадлежащую ASD настройку, commit 18abc2aa; sync check 80/80 current. Формат html сохранён по решению пользователя.
- 2026-12-04 — route Task 8: standard, dispatch HEAD 430dd498; risk change: authentication, change: security.
- 2026-12-04 — Task 8: 90283fcb; локальная команда `dotnet Kalibr.Api.dll recover-admin <UUID>` требует приватный TTY и штатную конфигурацию БД, отказывает при перенаправленном stdout; одноразовая ссылка выводится после commit, событие аудита не содержит секрета. Release build 0 ошибок/предупреждений, EF pending clean, web build/lint/check:api успешны; внешнее предупреждение npm. Реальная БД и гонки — impl-test; runbook — design-promote.
- 2026-12-04 — initial impl assessment (adaptive): Tasks 1–8 завершены, открытых stubs нет, предупреждения инфраструктурной npm 12 устранены повторным прогоном штатных lint/build под официальными Node 24.15.0/npm 11.12.1 (SHA-256 архива сверён с nodejs.org); Release build, EF pending и check:api успешны. Runtime, гонки, права и состояние ссылок проверяются в impl-test; документация и runbook — в design-promote.
- 2026-12-04 — route impl-test entry 1 strategy: standard, dispatch HEAD d782a17e.
- 2026-12-04 — route impl-test entry 1 author: standard, dispatch HEAD 4a8e422c.
- 2026-12-05 — route impl-test entry 1 suite: standard, dispatch HEAD b9ed4f4c.
- 2026-12-04 — plan refinement AC-7: `AdminBootstrapper` не помогает при потере пароля действующим единственным администратором. Для согласованного AC-7 добавлена Task 8 / wave 8: локальная операторская выдача одноразовой ссылки с аудитом; ручное изменение БД отвергнуто как нарушающее инвариант последнего администратора. Advice: asd-advisor рекомендует команду, повторное решение пользователя при отсутствии сетевого интерфейса или новой роли не требуется.
- 2026-12-04 — impl-test: impacted set green (961 backend, 858 web), 11/0 tests
- 2026-12-04 — impl-review wave-1/iter-01: внешнее ревью Claude sonnet пропущено из-за account-hold; список непроверенных файлов сохранён в external.md. Внутреннее ревью продолжается.
- 2026-12-04 — impl-review wave-1/iter-01: combined CONCERNS, замечания 1–6 направлены в impl review-fix, затем impl-test и повторное ревью. Critical #3: проверены вызовы `NewAccount.CreateAsync`, `InviteEmployeeAsync`, `CreatePendingEmployeeAsync`; ветка без выдачи в `InviteEmployeeAsync` недостижима при текущих вызывающих сторонах, одноимённый статус списка оценки не удалять.
- 2026-12-04 — route review-fix wave-1/iter-01: escalated, dispatch HEAD b884996a; risk change: authentication, change: security, change: broad-reasoning.
- 2026-12-04 — route review-fix wave-1/iter-01 finding 5: standard, dispatch HEAD c4ca9d8b.
- 2026-12-04 — impl fix for wave-1/iter-01: findings 1–6 resolved; код b34c9020, 918e9a8d, c4ca9d8b; тесты f336b7b6, 9c343500, ea8478a5, 192c24f3; матрица 17 событий 9cb5764e. PostgreSQL 7/7, web 193/193; старый код воспроизводит ошибки, новых дефектов нет.
- 2026-12-04 — route impl-test entry 2: standard, dispatch HEAD 10e21ad4.
- 2026-12-04 — unresolved AC-10 scope question: для незарегистрированного оценивающего с привилегированной ролью выдача ссылки руководителю позволяет установить первый пароль к привилегированной записи. Advisor рекомендует сохранить выдачу через администратора до регистрации; это исключение из обещания готовой ссылки требует решения пользователя.
- 2026-12-05 — scope amendment AC-11, Task 9, wave 9: пользователь выбрал вариант 2 — руководитель получает ссылку для назначенного незарегистрированного HR, глобального администратора или руководителя; последствие установки первого пароля к привилегированной записи принято. Остальные ограничения доступа и перевыпуска сохранены. floor_base=wave-1/1.
- 2026-12-05 — route Task 9: standard, dispatch HEAD 33704a0f; risk change: security, change: authentication.
- 2026-12-05 — Task 9: 8dab3dd9; Release build 0 ошибок/предупреждений, EF pending clean, npm lint/build/check:api успешны. Удалено состояние RequiresAdministrator и ролевое ограничение единственного маршрута подготовки; проверка категорий, прав, сохранения ролей и существующего HR-теста — impl-test.
- 2026-12-05 — impl assessment (adaptive): AC-11 реализован в согласованной границе, минимальные проверки зелёные; регрессии и прежнее устаревшее ожидание переданы в impl-test.
- 2026-12-05 — route impl-test entry 3: standard, dispatch HEAD d9ce9aeb.
- 2026-12-05 — impl-review wave-1/iter-02: combined CONCERNS, замечания 1–2 направлены в impl review-fix, затем impl-test и повторное ревью. Настройка пользователя `external_review: disabled` в 461c4791 сохранена.
- 2026-12-05 — route review-fix wave-1/iter-02: standard, dispatch HEAD 208f2489; risk change: security, change: authentication.
- 2026-12-05 — route review-fix wave-1/iter-02 tests: standard, dispatch HEAD fa74ed8b.
- 2026-12-05 — impl fix for wave-1/iter-02: findings 1–2 resolved, production fa74ed8b, tests bb651395 и 3b1a1ae4, evidence 016863ea; 44/44 web, lint/build green, предыдущий код воспроизвёл 7 сбоев.
- 2026-12-05 — route impl-test entry 4: standard, dispatch HEAD 004e5040.
- 2026-12-05 — route impl-test entry 4 gate: runner, dispatch HEAD 0c2cc2f1.
- 2026-12-05 — impl-review wave-1/iter-03: combined CONCERNS, замечание 1 о подтверждении после ухода со страницы направлено в impl review-fix.
- 2026-12-05 — route review-fix wave-1/iter-03: standard, dispatch HEAD dfb0eeb3; risk change: security, change: authentication.
- 2026-12-05 — review-fix wave-1/iter-03: выявлен соседний случай потери одноразового ответа при уходе после POST; asd-advisor подтвердил существенность для AC-3/5/10 и рекомендует существующий leave guard с явным сообщением о потере ссылки, без хранения секрета вне экрана. Исправление в принятом объёме.
- 2026-12-05 — route review-fix wave-1/iter-03 navigation: escalated, dispatch HEAD fc95eda5; risk change: security, change: broad-reasoning.
- 2026-12-05 — route review-fix wave-1/iter-03 tests: standard, dispatch HEAD 0b93977b.
- 2026-12-05 — impl fix for wave-1/iter-03: finding 1 и связанная потеря ответа исправлены fc95eda5, 0b93977b, d72c6df0; тесты 37d9a925, протокол d04d5b53. Web 407/407, lint/build green; fail-first 10+1, новых дефектов нет.
- 2026-12-05 — route impl-test entry 5: standard, dispatch HEAD 4097865b.
- 2026-12-05 — route test-fix D-1: standard, dispatch HEAD 7c8c11b1; risk change: authentication.
- 2026-12-05 — impl test-fix: defect D-1 resolved in 88d560f1; Release build 0 ошибок/предупреждений, EF, npm lint/build/check:api green. Регрессионный прогон — impl-test.
- 2026-12-05 — route impl-test entry 6: standard, dispatch HEAD 6428aae8.
- 2026-12-05 — route impl-test entry 6 gate: runner, dispatch HEAD fcad9f8b.
- 2026-12-05 — impl-review wave-1/iter-04: combined CONCERNS, замечания 1–2 о повторной навигации и ошибке фонового чтения направлены в impl review-fix.
- 2026-12-05 — route review-fix wave-1/iter-04: escalated, dispatch HEAD c7d60140; risk change: security, change: broad-reasoning.
- 2026-12-05 — route review-fix wave-1/iter-04 tests: standard, dispatch HEAD 93d08e5d.
- 2026-12-05 — impl fix for wave-1/iter-04: findings 1–2 resolved, production 93d08e5d, tests 3155035b, evidence e59f8ed2; 83/83 web, lint/build green, предыдущий код воспроизвёл 5 сбоев.
- 2026-12-05 — route impl-test entry 7: standard, dispatch HEAD e13c2b2a.
- 2026-12-05 — route impl-test entry 7 gate: runner, dispatch HEAD 19e482fb.
- 2026-12-05 — impl-review wave-1/iter-05: combined CONCERNS, замечания 1–3 направлены в impl review-fix. Для #2 проверены hunks main...HEAD: строки 130, 161, 217 затронуты изменениями guard, поэтому finding не квалифицирован как подтверждённый pre-existing и направлен в исправление. Critical #1: механизм — замена employeeId при сохранении старого email в открытой форме; проверены оба вызова AccountModal (руководитель и HR) и отдельный CreateAccountForm в онбординге.
- 2026-12-05 — route review-fix wave-1/iter-05: escalated, dispatch HEAD 102c96af; risk change: security, change: broad-reasoning.
- 2026-12-05 — route review-fix wave-1/iter-05 tests: standard, dispatch HEAD 5b1c2fc3.
- 2026-12-05 — impl fix for wave-1/iter-05: findings 1–3 и связанное отложенное закрытие исправлены 360fe242, 5b1c2fc3, 9958ecb2; результаты d6738d28: 113/113 web, lint/build green, предыдущий код воспроизвёл недостатки. Flagged выбор сохранения ввода при временном 500 и сброса при подтверждённой смене сотрудника — в принятом объёме AC-3/5/10.
- 2026-12-05 — route impl-test entry 8: standard, dispatch HEAD 03163046.
- 2026-12-05 — route test-fix D-2: standard, dispatch HEAD 162b02e5; risk change: security.
- 2026-12-05 — impl test-fix: defect D-2 resolved in aa96e05b; Release build 0 ошибок/предупреждений, EF, npm lint/build/check:api green. Регрессионный прогон — impl-test.
- 2026-12-05 — route impl-test entry 9: standard, dispatch HEAD 4f9acc8b.
- 2026-12-05 — impl-review wave-1/iter-06: combined CONCERNS, замечания 1–2 о смене назначения направлены в impl review-fix. Critical reach: проверены потребители useResendInvitation в ConnectUnit и Desk, обе строки руководителя и HR, привязка формы к employeeId и общий guard; задача — не выдавать по устаревшему назначению и не терять незавершённый ввод без согласия.
- 2026-12-05 — route review-fix wave-1/iter-06: escalated, dispatch HEAD ce4f6e86; risk change: security, change: broad-reasoning.
- 2026-12-05 — route review-fix wave-1/iter-06 tests: standard, dispatch HEAD 279aa76a.
- 2026-12-05 — review-fix wave-1/iter-06: asd-advisor подтвердил гонку смены назначения между GET и POST; сервер блокирует только учётную запись, поэтому If-Match не выявляет изменение подразделения. Проверка актуального назначения под блокировками tree→account — устранение замечания 1 в принятом объёме. route review-fix wave-1/iter-06 race: escalated, dispatch HEAD 279aa76a; risk change: security, change: broad-reasoning.
- 2026-12-05 — impl fix for wave-1/iter-06: findings 1–2 и гонка GET→POST исправлены 279aa76a и 3dcf27aa; тесты 44c4d121, 346e6ef2, evidence 99d518a9. Web 409/409, backend 91/91, lint green; fail-first 9 UI и 3 backend.
- 2026-12-05 — route impl-test entry 10: standard, dispatch HEAD e02fe867.
- 2026-12-05 — route test-fix D-3: standard, dispatch HEAD da02414d; обычное UI исправление в рамках существующего AC-47.
- 2026-12-05 — impl test-fix: defect D-3 resolved in 96913285; Release build 0 ошибок/предупреждений, EF, npm lint/build/check:api green. Регрессионный прогон — impl-test.
- 2026-12-05 — route impl-test entry 11: standard, dispatch HEAD 7d77183c.
- 2026-12-05 — route impl-test entry 11 gate: runner, dispatch HEAD fff35e4f.
- 2026-12-05 — impl-review wave-1/iter-07: combined CONCERNS, critical finding 1 о первичном выпуске при смене назначения направлен в impl review-fix. Critical reach: проверить первичное создание для руководителя и ближайшего наследуемого HR из ConnectUnit, общий users/desk и onboarding, уже реализованную атомарную сверку для resend и порядок tree→account.
- 2026-12-05 — route review-fix wave-1/iter-07: escalated, dispatch HEAD 7c26a874; risk change: security, change: broad-reasoning.
- 2026-12-05 — reconstruction: landed finding 1 в 69edfdce; незавершённых производственных файлов нет; повторно направлена проверка факта завершения и передачи тестировщику.
- 2026-12-05 — route review-fix wave-1/iter-07 tests: standard, dispatch HEAD 69edfdce.
- 2026-12-05 — impl fix for wave-1/iter-07: finding 1 resolved in 69edfdce; verification 3fcd460f: 102 backend и 411 web, lint/build/check:api green; fail-first подтвердил обе гонки и UI. Ролевой контекст Head/Hr соответствует существующим формам, отклонений от согласованного объёма нет.
- 2026-12-05 — route impl-test entry 12: standard, dispatch HEAD 921dbcf5.
- 2026-12-05 — route impl-test entry 12 gate: runner, dispatch HEAD 6d1b7d23.
- 2026-12-05 — impl-review wave-1/iter-08: combined CONCERNS, critical finding 1 о потере черновика после 412→404 направлен в impl review-fix. Critical reach: setup endpoint доступен GlobalAdmin и 404 означает отсутствие подразделения; 401/403 сохраняют очистку доступа, подготовленные ссылки не восстанавливать из удалённого подразделения.
- 2026-12-05 — route review-fix wave-1/iter-08: standard, dispatch HEAD e370658c; risk change: security.
- 2026-12-05 — route review-fix wave-1/iter-08 tests: standard, dispatch HEAD b0be38da.
- 2026-12-05 — impl fix for wave-1/iter-08: finding 1 resolved in b0be38da; tests/evidence 2dd91952: 128/128 web и 19/19 backend, lint/build/check:api green; прежний код воспроизвёл потерю адреса в 3 случаях.
- 2026-12-05 — route impl-test entry 13: standard, dispatch HEAD 0ba07006.
- 2026-12-05 — route impl-test entry 13 gate: runner, dispatch HEAD 07c48656.
- 2026-12-05 — impl-review wave-1/iter-09: первый dispatch прерван до вердикта из-за неполного манифеста без сегментов test-plan; сформирован полный манифест и назначен свежий ревизор.
- 2026-12-05 — route impl-review terminal suite: runner, dispatch HEAD 271eae9c.
- 2026-12-05 — impl-review DoD: wave-1/iter-09 combined APPROVE; полный suite на 271eae9c — 972/972 backend и 906/906 web, lint/build green, evidence ac8afca3. Внешнее ревью отключено настройкой пользователя 461c4791.
- 2026-12-04 — impl-test entry 2: impacted set green (584 backend, 339 web), 1/0 tests
- 2026-12-04 — impl-test entry 3: impacted set green (156 backend, 19 web), AC-11
- 2026-12-04 — impl-test entry 4: impacted set green (298 web), 0/0 tests
- 2026-12-05 — impl-test: defects D-1 → impl test-fix (digest 0ffa318442186b82b30e479bd49d8040dff513e6fe8656a94fa01e57448dedf7)
- 2026-12-05 — impl-test entry 6: impacted set green (873 web), 0/0 tests
- 2026-12-05 — impl-test entry 7: impacted set green (878 web), 0/0 tests
- 2026-12-05 — impl-test: defects D-2 → impl test-fix (digest b4f946ab0cf894929d88bbdfe41b5587ef2cc93ad399e633b38e8516c227bb23)
- 2026-12-05 — impl-test entry 9: impacted set green (889 web), 1/0 tests
- 2026-12-05 — impl-test: defects D-3 → impl test-fix (digest e099c58cd8fabe5f01a37d999aba3e5e1d9f9d639a5f769078e027b0c6da1ccd)
- 2026-12-05 — impl-test entry 11: impacted set green (896 web), 0/0 tests
- 2026-12-05 — impl-test entry 12: impacted set green (342 backend, 638 web), 0/0 tests
- 2026-12-05 — impl-test entry 13: impacted set green (902 web), 0/0 tests
