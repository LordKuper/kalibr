# План тестирования — спринт 009, запись 8

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-3, AC-5, AC-10 · Повторный переход по истории | После отмены или смены цели теряется следующее предупреждение либо выполняется прежний переход. | Компонентный через маршрутизатор | none | Действующие сценарии в `leaveGuard.test.tsx` проверяют повторную попытку до конца анимации и нажатие «Уйти» до отрисовки новой цели. Оба падали на прежнем коде, см. запись 7. Потребители общего механизма проверены в затронутом наборе. |
| AC-3, AC-5 · Одна выдача при смене назначения | Старый адрес уходит с ID нового сотрудника, выданный текст пропадает, отложенное закрытие мешает новой форме. | Компонентный через клиент API | none | `ConnectUnitPage.test.tsx` покрывает замену руководителя и HR, сохранение и копирование текста после перечитывания, отложенное закрытие исходной и защиту новой формы. Запрос мастера проверен по ID в `OnboardEmployeePage.test.tsx`. |
| AC-3, AC-5 · Две выдачи при смене назначения | Поздний ответ первого POST стирает уже показанное одноразовое приглашение второго сотрудника. | Компонентный через клиент API | add | Действующая проверка новой формы завершается одним POST в SMTP-режиме. Адресная диагностика с двумя ответами без SMTP воспроизвела потерю текста, D-2. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `ConnectUnitPage.test.tsx: waits for the first invitation to be handled before issuing another (AC-3, AC-5)` | Предварительный набор прошёл 887 из 887 на прежней реализации. Сценарий замены получателя в `ConnectUnitPage.test.tsx` завершает единственный POST с SMTP; он не пытается выдать второе приглашение без SMTP до обработки первого. Диагностика D-2 воспроизвела потерю текста. | Fail-first `npm --prefix web test -- --maxWorkers=2 src/features/desk/ConnectUnitPage.test.tsx -t "waits for the first invitation"` → exit 1, 1 сбой, 20 тестов вне фильтра. `waits for the first invitation to be handled before issuing another (AC-3, AC-5)`: `AssertionError: expected [ …(2) ] to have a length of 1 but got 2`. |
