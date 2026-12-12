# Advanced-save qualification

## Player handoff

Install the single **First Echo Qualification** ZIP in MO2 and enable it in place of the usual Living Past entry for this test. Start Skyrim through the usual modlist, load an advanced manual save, and tell the operator the session is ready for qualification. Leave Skyrim open. The operator owns the tool calls, safety copy, evidence and cleanup. The player supplies feedback on the feature when the operator reaches that check.

## Operator preflight

1. Confirm authorization for the running session and creation of QA-only checkpoints. Identify the selected MO2 profile, active save directory, process owning the loopback MCP listener and enabled/superseded mods. Verify the winning ESP, PEX files, SkyrimNet bundle and effective Dialogue, Thoughts and profile roots. Compare archive bytes to the physical winning files and confirm the fixture member signatures through MCP.
2. Keep the representative advanced game and modlist. Verify ordinary autosave settings and avoid overwriting the player's regular save. Record the active SkyrimNet data store locally. Quiesce ambient generation with the profile or session controls available to the operator. If the active environment cannot be isolated or quiesced, run read-only preflight and resolve that boundary with the player before seeding. Reserve trace capture or provider calls for separate authorization. First Echo itself adds no provider requests or shared-store writes.
3. Run the preflight from the repository root. Keep evidence outside the checkout. This discovers actual faction membership and records negative marker checks, operation capabilities and load status. The observed placed references are Njada Stonearm (Companions only), Aela (both) and Ysolda (neither). The runner resolves runtime IDs itself.

```powershell
node docs/research/echoes/first-echo/qualify.mjs --evidence-dir $scratch
```

## Optional full fixture lifecycle

The full fixture lifecycle is retained for authorized engineering diagnostics. It is optional for this PR. Once the operator confirms the loaded test session, the save directory and safe generation settings, use the following command.

```powershell
node docs/research/echoes/first-echo/qualify.mjs --evidence-dir $scratch --save-dir $saveDirectory --authorized-session
```

The runner writes only named `FirstEchoQA_` checkpoints and fixture state in the authorized session. It verifies the baseline ESS/SKSE pair, copies it outside MO2, and proves that the clone loaded before seeding any account. It validates the active account list, revision and independent checkpoint token around every transition. It seeds, edits, attempts the stale revision, checks B and A, retracts, and verifies the retracted storage and named preview matrix after reload. A/B/A compares sibling checkpoints of the advanced playthrough.

The runner writes each requested checkpoint to its private report for the operator. New files and observed StorageUtil state establish the transition. A save or load failure requires reconciliation before retrying. When Skyrim ignores a staged file, create a fresh manual slot in its Save menu and load it from the Load menu. Verify the exact name in the game load log, pair the ESS and SKSE files and back them up before mutating the fixture. Ask the player for this action only when the operator cannot perform it.

The JSON report retains marker counts, timing, preview size, and control outcomes, with raw prompts and UUIDs omitted. It distinguishes missing positive preview context from an unexpected marker. Follow failure recovery in the report. If the endpoint changes, the loaded fixture checkpoint is unknown, or cleanup cannot be verified, abandon the working checkpoints and retain the untouched backup. Leave native memories, events and shared stores alone.

### Expected marker counts

| Effective route and speaker | Initial marker | After edit |
| --- | --- | --- |
| Dialogue A → player; A → B; NPC Thoughts A | `CopperLantern41` once | `CopperLantern51` once |
| Dialogue B → player; B → A; NPC Thoughts B | `SilverLantern42` once | `SilverLantern52` once |
| Dialogue C → player; C → eligible target; NPC Thoughts C | None | None |
| Eligible target or secondary actor biography, short/interject, GameMaster, hidden player, warmup | None | None |

All payloads must exclude `HiddenLantern43` and `HiddenLantern53`. Use the same actor/target combinations across lifecycle phases. Capture checks before actors say any fixture marker aloud so event history cannot confound the source check. Route metadata and prompt previews are distinct from an actual generated request. For approved trace evidence, correlate the local request logs and count markers in the complete payload. Score narrative behavior separately. A character can share an account in play. Prior conversations and derived memories may persist after retraction.

For the explicitly authorized native Thoughts trace, the qualification quest adds `FirstEchoFixtureThought(target, expectedRevision)`. Use target 0, 1 or 2 for A, B or C. The operation makes a real provider request when SkyrimNet accepts it. Match `FirstEchoThoughtProbeA/B/C` in the local request logs and count the six fixture markers in that payload. Restart with the latest qualification archive before using this command.

## Deferred My Legacy projection check

The active/inactive A/B/A check was not executed and is non-blocking for this inert prototype by maintainer decision. During authorized My Legacy advanced-save validation, load A with one published account, load an earlier matching save/co-save B with none, then return to A. Use one eligible speaker and the same supported Dialogue preview. After normal context refresh, verify present, absent, present for the active Living Past state and its direct prompt section independently. Exclude dialogue history, native memories and other prompt sections from the projection comparison. The accepted limitation concerns transient staleness. Investigate persistent mismatches after refresh. Writer-lock recovery remains a separate requirement before player-owned editing.

## Prepare the qualification ZIP

Build the ordinary MO2 archive with the [existing pipeline](../tooling/procedures.md). Set `$compiler`, `$flags` and ordered `$imports` as for that build, and set `$scratch` to a new local directory outside the repo.

```powershell
./scripts/New-FirstEchoQualification.ps1 -ProductionArchive $productionArchive `
    -Compiler $compiler -Flags $flags -ImportDirectories $imports `
    -ScratchDirectory $scratch `
    -Destination $qualificationArchive
```

The resulting QA archive replaces exactly one production file, `Scripts/LP_WritingQuest.pex`. The two archive validation modes enforce the fixture boundary. The combined archive is for qualification only.

## Observed save-path failure

In the representative Windows game, the fixture's ConsoleUtil save method created an empty temporary ESS and Skyrim stopped responding before the paired checkpoint completed. The runner stopped before arming or seeding. The authorized runner emits exact named save/load requests in the private report and waits for file pairs or co-save state. It leaves save/load dispatch to the operator. The operator issues each documented command through Skyrim's own console, outside Papyrus dispatch. Each transition still requires independent verification.
