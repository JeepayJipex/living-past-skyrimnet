# First Echo

This is the historical qualification prototype. To reproduce its run, check out commit "4bbfbcb80ce9238fa0b76d25eee4f8bb70623e51" in a separate worktree. The current production package uses the Legacy Register and leaves First Echo save data in place.

First Echo stores one event per save, with one account for `CompanionsFaction` and another for `CompanionsCircle`. A member of both hears only the Circle account. The prototype uses current faction membership. It does not record who heard the account. The accounts are capped at 320 UTF-8 bytes each and take one line each. Optional private source text has the same limit and lives in a separate save-owned field.

## State and projection

`LP_FirstEcho.Publish` replaces the event using the caller's expected revision. `Retract` advances the revision and clears the active account and private text. The player reference owns the StorageUtil keys in the SKSE co-save. Revision zero is inactive. A successful write stages and verifies the inactive slot before advancing the revision. The writer claims a unique StorageUtil list entry before staging, and clears it on every normal return. A failed stage leaves the previous revision selected. The reader checks the slot stamp, list shape, decoded bounds and current revision before emitting one account. A crashed or interrupted test can be discarded by returning to the untouched clone checkpoint.

The system-head extension admits speaker dialogue with a valid response target and the NPC Thoughts context on the inspected SkyrimNet 1.4.2 base. It excludes hidden-player contexts, player speakers, target biographies, short/interject profiles, player thoughts and warmup. The rule selects on the speaker's faction even in NPC-to-NPC dialogue. It does not read the private source, infer beliefs or prescribe an emotion or action. The prototype adds no startup or save-load handler, quest record, DLL, runtime MCP dependency or request generator.

An eligible render makes at most four StorageUtil reads (revision, slot stamp, two-element account list and final revision) and two faction checks. An untouched save makes one StorageUtil read on an eligible route. Excluded contexts make none. At most one 320-byte account and a fixed 28-byte heading enter the prompt, plus whitespace. SkyrimNet's `papyrus_util` decorator reads PapyrusUtil internals and needs requalification when either component changes.

## Reproduce the local checks

From the repository root, run `npm ci`, `npm test`, `npm run build` and `pwsh -NoProfile -File tests/package-validation.ps1`. The Node tests exercise a save model and source invariants. Compile Papyrus and create the MO2 archive with the [existing pipeline](../tooling/procedures.md). Use the matching SkyrimNet DevKit twice, with the installed base tree alone and then with `../tooling/validator-context.json`. Inspect the JSON findings, including unresolved variables.

On the intended running game, the following read-only harness runs the projection body in SkyrimNet's template engine with synthetic membership and storage. It substitutes native decorator values and the two presence flags so it can exercise positive cases without installing or seeding anything.

```powershell
node docs/research/echoes/first-echo/preview-fixtures.mjs
```

The single qualification ZIP is an alternative install for the test session. Its operator-owned runner makes the backup, exercises the fixture and records the save, load and prompt assertions. The [advanced-save runbook](runbook.md) covers the player handoff and operator steps. The [evidence report](evidence.md) records which boundaries were tested. The [deferred My Legacy check](runbook.md#deferred-my-legacy-projection-check) covers projection across save transitions. The prototype remains inert. Player-owned editing requires writer-lock recovery. Native World Knowledge remains a benchmark for a later design with a verified save boundary and cleanup.
