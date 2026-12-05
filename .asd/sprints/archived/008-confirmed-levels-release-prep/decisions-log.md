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

- 2026-12-04 — sprint closure: PR #14 merged as 67267f79901f2d8743f7ada156a6be334a20e5a0; archived during sprint 009 scope.

- 2026-11-06 — pr open mode DoD: plan 32/32 checked; reviews.impl wave 1/1, iter-03 combined APPROVE, external APPROVE (latched) — satisfied; retrospective.html present; stubs none; no PR for the branch; tests and lint re-run skipped: since 7d3b3725 only docs and the CHANGELOG date changed, no test reads them.
- 2026-11-06 — pr: CHANGELOG date set to the PR day 2026-11-06. Commit subjects over 50 characters (F-5) stay: rewriting would invalidate the shas recorded in test-plan and decisions-log, and the squash merge takes the PR title.
- 2026-11-06 — PR publication (gate adaptive, оркестратор): PR #14 https://github.com/LordKuper/kalibr/pull/14 открыт; после мержа тег v1.0.0 на merge-коммит (AC-20), том dev пересоздаёт пользователь.
