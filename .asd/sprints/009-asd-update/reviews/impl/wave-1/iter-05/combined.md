[REVIEW-impl-combined]: CONCERNS

# Ревью реализации

- Фаза `impl-review`
- Волна 1, итерация 05, порог `high`

## Findings

| # | Severity | Location | Description | Suggested fix |
|---|---|---|---|---|
| 1 | critical | `web/src/features/desk/ConnectUnitPage.tsx:198`, `web/src/features/desk/ConnectUnitPage.tsx:434` · AC-3, AC-5, Task 4 | После временного 500 открытая форма создания учётной записи HR остаётся на экране. Если следующее чтение возвращает другого HR, форма получает его `employeeId`, сохраняя введённый адрес прежнего HR. Клик по отправке передал в POST новый `employeeId`, старый адрес и роль `Hr`. Сервер связывает аккаунт с переданным сотрудником и отправляет приглашение на переданный адрес. Получатель может установить первый пароль к чужой учётной записи HR. С тем же компонентным сценарием предыдущая версия страницы закрыла форму на 500 и не отправила POST. | При открытии зафиксировать ID получателя. Если свежее чтение меняет получателя строки, закрыть или заблокировать незавершённую форму и попросить открыть её для нового сотрудника. Проверить, что после 500 и замены HR запрос со старым адресом и новым ID невозможен. Действующие проверки в `ConnectUnitPage.test.tsx:177` и `:193` меняют только статус ответа при прежнем получателе. |
| 2 | high | `web/src/app/leaveGuard.tsx:130`, `web/src/app/leaveGuard.tsx:161`, `web/src/app/leaveGuard.tsx:217` · AC-3, AC-5, AC-10 | pre-existing: если после «Остаться» снова нажать «Назад» или «Вперёд» до завершения анимации, React Router блокирует новый переход. `ask` видит закрывающееся окно и пропускает запрос, а `afterClose` только очищает ссылку на окно. После анимации пользователь остаётся на исходной странице без предупреждения для уже заблокированного перехода. Компонентная проверка воспроизвела сбой. | Освобождать активный экземпляр предупреждения при обработке выбора под проверкой его идентичности или повторно обрабатывать актуальный `blocked` после закрытия. В сценарии `leaveGuard.test.tsx:195` добавить новую попытку перейти сразу после «Остаться», до `finishClosing`, и проверить появление актуального предупреждения и его действие «Уйти». |
| 3 | high | `web/src/features/desk/ConnectUnitPage.tsx:198`, `web/src/features/desk/ConnectUnitPage.tsx:431` · AC-3, Task 4 | После успешной выдачи ручного приглашения последующее разрешённое чтение может вернуть подразделение без прежнего руководителя. Тогда `data.head` становится `null`, `AccountModal` размонтируется и выданный текст исчезает до копирования. Аналогичное условие действует для HR. Компонентная проверка дождалась поля «Текст сообщения», вернула 200 без руководителя и подтвердила потерю поля. Перечитывание подразделения не восстанавливает этот текст. | Показывать уже выданное приглашение через существующий `PreparedAccountMailModal` из состояния `ConnectUnitView`, сохраняя очистку при 401, 403 и 404. В `ConnectUnitPage.test.tsx` добавить успешный ответ без прежнего руководителя после выдачи и проверить доступность того же текста и команды «Копировать текст». Действующий сценарий в `:177` оставляет прежнего руководителя в кэше. |

## Coverage

Проверены все пять файлов из [манифеста](combined.manifest.json) и дельта [60f2853cb24ab146.diff](60f2853cb24ab146.diff). Для проверки критериев использованы Tasks 4 и 5, план тестирования и его сегменты. Сверены поле подготовленного сообщения, его доступная подпись и действия с макетом администратора, `DESIGN.md` и `accessibility.html`.

Повторный локальный прогон шести существующих веб-наборов дал 83 из 83. Три дополнительных компонентных сценария воспроизвели замечания. Сценарий с чужим адресом прошёл на предыдущей версии страницы и упал на проверяемой версии. Дополнительные сценарии выполнялись в памяти с мокированным API. Поведение истории в браузере проверено на компонентной модели React Router.

```json
{
"manifest_digest":"887a8e7f2861daaded2e7828a7bbd54135793784bb8bdd0070476e8a321230ab",
"findings":["1","2","3"],
"files":[
{"i":"web/src/app/leaveGuard.test.tsx","s":"checked"},
{"i":"web/src/app/leaveGuard.tsx","s":"checked"},
{"i":"web/src/features/desk/ConnectUnitPage.test.tsx","s":"checked"},
{"i":"web/src/features/desk/ConnectUnitPage.tsx","s":"checked"},
{"i":".asd/sprints/009-asd-update/test-plan.md","s":"checked"}
],
"rules":[
{"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
{"i":"Bugs [impl-review]","s":"finding","f":"1"},
{"i":"Security [impl-review]","s":"finding","f":"1"},
{"i":"Contracts and compatibility [impl-review]","s":"pass"},
{"i":"Best practices [impl-review]","s":"pass"},
{"i":"AC → code trace [impl-review]","s":"finding","f":"3"},
{"i":"AC → check coverage [impl-review]","s":"finding","f":"1"},
{"i":"Test check-ladder adequacy [impl-review]","s":"finding","f":"1"},
{"i":"Test removal validity [impl-review]","s":"pass"},
{"i":"No-test decision honesty [impl-review]","s":"finding","f":"1"},
{"i":"Fail-first regression proof [impl-review]","s":"pass"},
{"i":"Test meaningfulness and determinism [impl-review]","s":"pass"},
{"i":"Test edge cases [impl-review]","s":"finding","f":"2"},
{"i":"Manual verification necessity [impl-review]","s":"pass"},
{"i":"SSoT [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Template adherence [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Framework mode [impl-review]","s":"n/a","p":"no documentation file in scope"},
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
{"i":"Regression detection [impl-review]","s":"finding","f":"1"},
{"i":"Hot path identification [impl-review]","s":"pass"},
{"i":"Overall quality","s":"finding","f":"1"},
{"i":".asd/project/custom-common-rules.md","s":"pass"},
{"i":".asd/project/custom-coding-rules.md","s":"pass"}
],
"sections":[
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
{"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Framework mode [impl-review]","s":"n/a","p":"no documentation file in scope"},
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

## Verdict

CONCERNS: 3

## Next action

Исправить подмену получателя и потерю выданного текста в диалоге подключения. Учесть повторный переход во время закрытия предупреждения и добавить компонентные регрессии.

## Escalations

Требующих решения по архитектуре или требованиям замечаний нет.
