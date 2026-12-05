[REVIEW-impl-combined]: CONCERNS

# Ревью combined

- **Фаза** — impl-review
- **Итерация** — wave-1/iter-04
- **Порог серьёзности** — high

## Замечания

| # | Серьёзность | Место | Описание | Исправление |
|---|---|---|---|---|
| 1 | high | `web/src/app/leaveGuard.tsx:213`, `web/src/app/leaveGuard.tsx:153` · AC-3, AC-5, AC-10 | Окно ухода запоминает `proceed` первого заблокированного перехода. Если при открытом окне пользователь нажмёт «Вперёд» после «Назад», роутер заменит заблокированную цель, но кнопка «Уйти» всё равно выполнит первый переход. На установленном React Router 8.4.0 первый callback открыл `/older` при актуальной заблокированной цели `/forward`. Изменение распространяет это поведение на новые сценарии выдачи ссылок. Существующие проверки Back/Forward в `leaveGuard.test.tsx` и перехода во время выдачи в `userMail.test.tsx` подтверждают только один ожидающий переход за раз. | При согласии или отмене использовать текущий блокировщик роутера, сохраняя один диалог. Дополнить сценарий Back/Forward проверкой смены цели при открытом предупреждении и перехода к последней выбранной странице. |
| 2 | high | `web/src/features/desk/ConnectUnitPage.tsx:166`, `web/src/features/desk/CreateAccountForm.tsx:45` · AC-3, AC-5 | Защита создания приглашения в «Подключить подразделение» частична. После успешного POST глобальный обработчик мутаций в `web/src/api/queryClient.ts:23` перечитывает setup. При ошибке перечитывания `SetupScreen` заменяет содержимое экраном ошибки даже при наличии кэшированных данных. Вместе с `SetupRows` размонтируется `AccountModal`, который хранит единственный текст уже выданной ссылки. Администратор теряет текст без подтверждения, хотя ссылка остаётся действующей. В установленном TanStack Query подтверждено, что при ошибке фонового чтения одновременно возвращаются `data` и `error`. Проверки в `ConnectUnitPage.test.tsx` покрывают смену подразделения при перевыпуске и сбой чтения настроек доставки. Тест создания в `userMail.test.tsx` проверяет другой экран. | При временном сбое перечитывания setup оставить открытый диалог выдачи с подготовленным текстом и показать ошибку перечитывания рядом с текущим экраном. Сохранить штатную обработку утраты доступа. Добавить проверку успешного ручного создания с последующим сбоем фонового чтения setup и убедиться, что текст всё ещё доступен для копирования. |

## Покрытие

Манифест и патч итерации — [combined.manifest.json](combined.manifest.json), [d46907e35d5208a7.diff](d46907e35d5208a7.diff). Результат impl-test в записи 6 — 873 из 873 веб-тестов. Отдельно проверены две описанные последовательности на установленных библиотеках. Пользовательские сценарии целиком в браузере не воспроизводились.

```json
{
  "manifest_digest": "aec549efad4cc65719295d6e72e85803571c11b13fe86716c19cf5487970e912",
  "findings": ["1","2"],
  "files": [
    {"i":"web/src/app/AppModal.tsx","s":"checked"},
    {"i":"web/src/app/PreparedMail.tsx","s":"checked"},
    {"i":"web/src/app/authFlow.test.tsx","s":"checked"},
    {"i":"web/src/app/leaveGuard.test.tsx","s":"checked"},
    {"i":"web/src/app/leaveGuard.tsx","s":"checked"},
    {"i":"web/src/features/desk/ConnectUnitPage.test.tsx","s":"checked"},
    {"i":"web/src/features/desk/ConnectUnitPage.tsx","s":"checked"},
    {"i":"web/src/features/desk/CreateAccountForm.tsx","s":"checked"},
    {"i":"web/src/features/desk/DeskPage.test.tsx","s":"checked"},
    {"i":"web/src/features/desk/OnboardEmployeePage.test.tsx","s":"checked"},
    {"i":"web/src/features/desk/OnboardEmployeePage.tsx","s":"checked"},
    {"i":"web/src/features/desk/useResendInvitation.ts","s":"checked"},
    {"i":"web/src/features/promotion/RatingMessagesPage.test.tsx","s":"checked"},
    {"i":"web/src/features/promotion/RatingMessagesPage.tsx","s":"checked"},
    {"i":"web/src/features/users/PreparedAccountMailModal.tsx","s":"checked"},
    {"i":"web/src/features/users/UserModal.tsx","s":"checked"},
    {"i":"web/src/features/users/useSendUserMail.ts","s":"checked"},
    {"i":"web/src/features/users/userMail.test.tsx","s":"checked"},
    {"i":"web/src/test/guardedRoutes.tsx","s":"checked"},
    {"i":".asd/sprints/009-asd-update/test-plan.md","s":"checked"}
  ],
  "rules": [
    {"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
    {"i":"Bugs [impl-review]","s":"finding","f":"1"},
    {"i":"Security [impl-review]","s":"pass"},
    {"i":"Contracts and compatibility [impl-review]","s":"pass"},
    {"i":"Best practices [impl-review]","s":"pass"},
    {"i":"AC → code trace [impl-review]","s":"finding","f":"2"},
    {"i":"AC → check coverage [impl-review]","s":"finding","f":"2"},
    {"i":"Test check-ladder adequacy [impl-review]","s":"finding","f":"2"},
    {"i":"Test removal validity [impl-review]","s":"pass"},
    {"i":"No-test decision honesty [impl-review]","s":"finding","f":"1"},
    {"i":"Fail-first regression proof [impl-review]","s":"pass"},
    {"i":"Test meaningfulness and determinism [impl-review]","s":"pass"},
    {"i":"Test edge cases [impl-review]","s":"finding","f":"1"},
    {"i":"Manual verification necessity [impl-review]","s":"pass"},
    {"i":"SSoT [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Template adherence [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Framework mode [impl-review]","s":"n/a","p":"self_hosting not enabled"},
    {"i":"Custom rules consistency [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"UI conformance [design-review — `n/a: outside phase gate` without a UX spec, design-system draft or mockup in scope; impl-review — conditional on a UI surface in scope]","s":"pass"},
    {"i":"Over-engineering checklist [design-review, impl-review] — critical, undroppable","s":"pass"},
    {"i":"Structure / cohesion checklist [design-review, impl-review] — critical, undroppable","s":"pass"},
    {"i":"Complexity-vs-value tradeoff [design-review, impl-review]","s":"pass"},
    {"i":"Duplication and reuse [design-review, impl-review]","s":"pass"},
    {"i":"Documentation economy [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Runtime token cost [design-review, impl-review]","s":"pass"},
    {"i":"Change-size proportionality [design-review, impl-review]","s":"pass"},
    {"i":"Test-suite cost and check-ladder cost [impl-review]","s":"pass"},
    {"i":"Perf budget compliance [impl-review]","s":"n/a","p":"no budgets defined"},
    {"i":"Perf anti-patterns [impl-review]","s":"pass"},
    {"i":"Algorithmic complexity [impl-review]","s":"pass"},
    {"i":"Regression detection [impl-review]","s":"pass"},
    {"i":"Hot path identification [impl-review]","s":"pass"},
    {"i":"Overall quality","s":"finding","f":"2"},
    {"i":".asd/project/custom-common-rules.md","s":"pass"},
    {"i":".asd/project/custom-coding-rules.md","s":"pass"}
  ],
  "sections": [
    {"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
    {"i":"Bugs [impl-review]","s":"reviewed"},
    {"i":"Security [impl-review]","s":"reviewed"},
    {"i":"Contracts and compatibility [impl-review]","s":"reviewed"},
    {"i":"Best practices [impl-review]","s":"reviewed"},
    {"i":"AC → code trace [impl-review]","s":"reviewed"},
    {"i":"AC → check coverage [impl-review]","s":"reviewed"},
    {"i":"Test check-ladder adequacy [impl-review]","s":"reviewed"},
    {"i":"Test removal validity [impl-review]","s":"reviewed"},
    {"i":"No-test decision honesty [impl-review]","s":"reviewed"},
    {"i":"Fail-first regression proof [impl-review]","s":"reviewed"},
    {"i":"Test meaningfulness and determinism [impl-review]","s":"reviewed"},
    {"i":"Test edge cases [impl-review]","s":"reviewed"},
    {"i":"Manual verification necessity [impl-review]","s":"reviewed"},
    {"i":"SSoT [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Template adherence [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no HTML file in scope"},
    {"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Framework mode [impl-review]","s":"n/a","p":"self_hosting not enabled"},
    {"i":"Custom rules consistency [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"UI conformance [design-review — `n/a: outside phase gate` without a UX spec, design-system draft or mockup in scope; impl-review — conditional on a UI surface in scope]","s":"reviewed"},
    {"i":"Over-engineering checklist [design-review, impl-review] — critical, undroppable","s":"reviewed"},
    {"i":"Structure / cohesion checklist [design-review, impl-review] — critical, undroppable","s":"reviewed"},
    {"i":"Complexity-vs-value tradeoff [design-review, impl-review]","s":"reviewed"},
    {"i":"Duplication and reuse [design-review, impl-review]","s":"reviewed"},
    {"i":"Documentation economy [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
    {"i":"Runtime token cost [design-review, impl-review]","s":"reviewed"},
    {"i":"Change-size proportionality [design-review, impl-review]","s":"reviewed"},
    {"i":"Test-suite cost and check-ladder cost [impl-review]","s":"reviewed"},
    {"i":"Perf budget compliance [impl-review]","s":"n/a","p":"no budgets defined"},
    {"i":"Perf anti-patterns [impl-review]","s":"reviewed"},
    {"i":"Algorithmic complexity [impl-review]","s":"reviewed"},
    {"i":"Regression detection [impl-review]","s":"reviewed"},
    {"i":"Hot path identification [impl-review]","s":"reviewed"},
    {"i":"Overall quality","s":"reviewed"}
  ]
}
```

## Вердикт

CONCERNS: 2

## Следующее действие

Устранить оба дефекта и повторить адресные проверки роутера и подключения подразделения.

## Эскалации

Нет.
