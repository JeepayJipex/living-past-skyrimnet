# Advanced-save qualification

1. Duplicate an advanced save **and its matching SKSE co-save**, and keep an untouched second save for the B check. Use a disposable MO2 profile and SkyrimNet data directory with the usual modlist. Install the normal ZIP as a separate MO2 mod in the test profile. Keep the original mod available for the everyday profile. Verify the winning ESP, PEX files, SkyrimNet external manifest and `0655_living_past_first_echo.prompt` in MO2 Data. Record the SkyrimNet, PapyrusUtil and Magelight versions and confirm the winning Dialogue, Thoughts and interested profile roots. Launch through MO2 and check one ordinary Profile, Family, Bonds and Relationships operation available in this save. Verify First Echo is absent.
2. Enable the separate development overlay in the disposable profile above the normal ZIP and restart Skyrim. It replaces only `Scripts/LP_WritingQuest.pex`. The fixture exposes an explicit revision probe, seed, edit and retract on the existing `LP_S0_TestQuest` script. None runs at startup. The source fragment is under `tests/fixtures`; the normal ZIP contains the unmodified writing PEX.
3. Discover the loopback MCP catalogue and list scripts and functions for `LP_S0_TestQuest` and `LP_WritingQuest`. Require the four fixture members and their exact signatures. Try `FirstEchoFixtureRevision` first and confirm the local revision notification. When MCP dispatch is unavailable, the operator can use the Skyrim console with `cqf LP_S0_TestQuest FirstEchoFixtureRevision`. Seed with `cqf LP_S0_TestQuest FirstEchoFixtureSeed 0` only on the confirmed inactive clone. Use the same actor/save stop conditions for MCP. A dispatch acknowledgement is insufficient without the revision change and prompt markers.
4. Use the read-only lab client to call `render_template` for `dialogue_response` and `npc_thoughts` with explicit `actor_uuid` and, for dialogue, `response_target_uuid`. Validate live faction membership before choosing actors. The observed placed references are Njada Stonearm (Companions only), Aela (both) and Ysolda (neither). Keep their runtime UUIDs local. Score the matrix below using complete marker counts, never infer visibility from the returned actor metadata alone.
5. On save A, reload and verify persistence, load untouched B and expect no marker in either actor, then return to A and expect the original counts. Call `FirstEchoFixtureEdit 1` and check for the updated markers with all old markers absent. Repeat the edit with revision 1 and verify revision 2 and markers are unchanged. Call `FirstEchoFixtureRetract 2` and require revision 3 and zero markers, then save and reload again. Repeat the pre-existing features from step 1 on the clone. Stop on cross-save leakage or if the endpoint or winning files change. Restore the disposable profile or disable the overlay after testing.
6. If separately authorized, capture only local request payloads from ordinary SkyrimNet gameplay. Preview results and actor metadata do not establish which context a generated request used. If a standalone preview omits required route context, record that route as pending until a corresponding trace is available. Score narration independently of prompt marker presence. A character can share an account in play. Prior conversations and derived memories may persist after retraction. Leave native memories, events and shared stores alone.

## Expected counts on save A

| Effective route and speaker | Initial marker | After edit |
| --- | --- | --- |
| Dialogue A → player; A → B; NPC Thoughts A | `CopperLantern41` once | `CopperLantern51` once |
| Dialogue B → player; B → A; NPC Thoughts B | `SilverLantern42` once | `SilverLantern52` once |
| Dialogue C → player; C → eligible target; NPC Thoughts C | None | None |
| Eligible target or secondary actor biography, short/interject, GameMaster, hidden player, warmup | None | None |

All payloads must exclude `HiddenLantern43` and `HiddenLantern53`. Use the exact same actor/target combinations before enable, after seed, after edit, on B and after retract. Do the checks before actors say any fixture marker aloud so event history cannot confound the source check. Compare size deltas, occurrence counts and wall-clock probe timings. The fixture itself makes no model calls.

## Build the local overlay

Set `$compiler`, `$flags` and ordered `$imports` as for the normal build, and set `$scratch` to an empty local directory outside the repo. Use a separate PEX destination from the release build.

```powershell
$fixtureSource = Join-Path $scratch 'fixture-source'
$overlay = Join-Path $scratch 'overlay'
New-Item -ItemType Directory -Force $fixtureSource, "$overlay/Scripts" | Out-Null
$source = (Get-Content Source/Scripts/LP_WritingQuest.psc -Raw) +
    (Get-Content tests/fixtures/first-echo-quest.fragment -Raw)
[IO.File]::WriteAllText("$fixtureSource/LP_WritingQuest.psc", $source)
$fixtureImports = @($fixtureSource, (Resolve-Path Source/Scripts).Path,
    (Resolve-Path Source/Compatibility/Relationships).Path) + $imports
& $compiler "$fixtureSource/LP_WritingQuest.psc" "-f=$flags" "-i=$($fixtureImports -join ';')" "-o=$overlay/Scripts"
if ($LASTEXITCODE) { throw 'Fixture compile failed' }
Compress-Archive -LiteralPath "$overlay/Scripts" -DestinationPath "$scratch/First-Echo-Development-Overlay.zip"
```
