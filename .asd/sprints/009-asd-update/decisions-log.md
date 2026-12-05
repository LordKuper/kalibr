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

- 2026-12-05 — design-promote: существующие подсистемы user-management, promotion, desk, career-framework и audit обновляются по реализации; новые подсистемы и границы не вводятся, согласованные HTML-макеты сохраняются. Новых или изменённых дизайн-токенов нет.

## 2026-12-05 — Исправление генератора HTML

- **Actor**: user
- **Decision**: Разрешено точечное изменение `.asd/skills/asd-design-system/html-assets.js` для поддержки составных ссылок токенов.
- **Rationale**: Штатный генератор не переносит существующую дизайн-систему; исправление проверено в изолированной копии.
- **Affected docs**: `docs/ux/html-assets/`, `docs/ux/mockups/`.

- 2026-12-05 — design-promote: опубликованы docs/ux/mockups/user-management/{admin,user}.html, docs/ux/mockups/promotion/promotion.html, общий сценарный скрипт и docs/ux/html-assets; перенесённые и обновлённые HTML-страницы (9) проходят html-assets check, локальные ресурсы присутствуют.

- 2026-12-05 — cleanup checkpoint 44a2c58e9d82454420331d9382c633ad9e3f2c76
- 2026-12-05 — cleanup: removed none; reverted none; verified n/a: no removals (поиск новых TODO/FIXME, отладочных вызовов и пропущенных тестов в diff).

- 2026-12-05 — retro: записана retrospective.html, 7 записей и 1 системное предложение; ветка с friction. A-5: повторная публикация пропущена, уже существует upstream issue https://github.com/LordKuper/agentic-software-development/issues/156; A-6 и P-1 покрываются действующими правилами.

- 2026-12-05 — PR publication: пользователь разрешил публикацию ветки, открытие PR и слияние в main; ревью APPROVE, полный набор и сборки пройдены, описание подготовлено.

- 2026-12-05 — PR создан: https://github.com/LordKuper/kalibr/pull/15; согласовано пользователем.
