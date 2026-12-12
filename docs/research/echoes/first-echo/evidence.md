# Evidence and limits

**Qualification scope for the inert prototype.** The maintainer accepted temporary preview staleness as a documented limitation with SkyrimNet caching left enabled. Immediate freshness and an upper bound remain unverified. The controlled active/inactive save round trip was not executed and is deferred to My Legacy as a non-blocking follow-up for this PR. Persistent direct projection from another save, a wrong audience, or exposure of the private account remains a defect.

## Pre-installation and offline checks

| Layer | Result |
| --- | --- |
| Save model and source checks | The model covers absence, isolation across A/B/A, percent and UTF-8 round trip, exact length bounds, failed staging, stale revision, replacement, retraction, partial data and Circle priority. Source checks verify the revision publication order and private-field exclusion. The model executes in Node. |
| SkyrimNet release validator | Installed 1.4.2 base tree, 0 errors, 0 warnings, 0 shadows and 15 unresolved variables in the existing writing prompt. With the lab fixture context, all four counts were zero. Both reports were inspected. |
| Papyrus and package | Nine production scripts and the separate overlay compiled with 0 errors and 0 warnings. The ordinary ZIP passed the archive validator. Its ESP was byte-identical to the installed Living Past ESP checked locally. The development overlay consists of one writing-quest PEX. |
| Live read-only discovery | Skyrim 1.6.1170, SKSE 2.2.6, SkyrimNet 1.4.2 family, Magelight 1.11.0 and PapyrusUtil 4.6.0 package were observed. SkyrimNet resolved Njada as Companions only, Aela as both and Ysolda as neither. An MCP call to the existing bound writing-quest `Registry` method returned success. The method body returns a constant string. Live fixture evidence is listed below. |
| Synthetic preview in the live engine | 24 cases passed, covering dialogue in both directions, Thoughts, alternate modes, hidden and invalid context, stale/missing snapshots and exact marker counts with literal percent, Unicode and bracket-safe output. The positive sample added at most 55 UTF-8 bytes after trimming. Probe wall-clock time was 674–706 ms including a fresh Node process, handshake and tool call. Decorator and context substitutions stand in for the save and route data in this test. |
| Named-root previews before installing First Echo | Eight stock-session Dialogue/Thoughts previews resolved the specified actors and dialogue targets. They showed zero Echo markers and no Echo heading. Observed wall time was 694–885 ms with the same startup, handshake and rendering overhead. The local package adds no automatic LLM calls. |
| Advanced-save baseline | The named-root baseline above used the session before installation. The tested advanced-save setup and its remaining limits are recorded under Native run. |

The probe timings measure complete calls in one session and cannot isolate StorageUtil or an incremental prompt latency. The upper cost bound comes from the source. The fixture selection evidence warrants a bounded native test. The deferred save-projection check and writer-lock recovery are tracked separately for My Legacy. The three logged native Thoughts requests establish only the evaluated audience cases. Raw runtime responses, actor UUIDs, save data and traces stay local.

## Operator-led qualification follow-up

- A single qualification ZIP was built from the production package and the separately compiled test quest. Both modes passed archive validation. The 122 entries were compared by SHA-256; only `Scripts/LP_WritingQuest.pex` differs. ConsoleUtilSSE NG 1.5.1 was present and its native module loaded in the representative modlist. The production scripts have no ConsoleUtil dependency.
- The automated read-only preflight resolved the expected actors, verified StorageUtil initialization, and made twelve preview checks on the active pre-installation game. The fixture signatures were absent, as expected. The preflight changed no save or mod profile.
- The runner completed its automatic backup, mutation, sibling checkpoint A/B/A and retraction sequence against a local simulated MCP server. An injected forbidden marker stopped the run and exercised retraction cleanup. This is orchestration evidence. The actual ConsoleUtilSSE checkpoint calls, save isolation and native positive preview counts require the qualification package loaded in Skyrim.
- The direct MCP console route initially did not return during a bounded harmless command check. Later dispatch acknowledgements did not establish a successful checkpoint load. The runner now issues checkpoint requests for the operator and verifies save-file pairs and observed co-save state.

## Native run on the representative advanced save

Skyrim loaded the expected qualification ESP, writing quest, First Echo PEX and prompt bytes. The quest's ConsoleUtil save path left an empty temporary ESS and required a game restart. Two copies staged directly on disk produced no confirmed load event. A fresh manual slot created and loaded by Skyrim resolved the boundary. The exact load event identified the ESS/SKSE pair, and both files were copied and hash-checked before any account was written.

On the confirmed copy, the active account count went from 0 to 2 on seed, stayed at 2 through the edit and stale revision rejection, and returned to 0 at revision 3. The four named Dialogue cases selected exactly the expected account for direct and NPC-to-NPC turns at each active revision. The excluded actor and short, interjection and target profile probes showed no fixture marker. Positive named NPC Thoughts previews remained unavailable. The private truth marker was absent across all observed previews.

The immediate post-retraction matrix still showed the edited account and heading in four named Dialogue cases even though a separate StorageUtil probe observed revision 3 with no active slot stamp or accounts. A later fresh matrix showed no heading or markers. Two focused repeats sampled the named prompt, the isolated system-head component and the inline production submodule. Each saw the correct account before retraction and no account at the first sampled results, approximately 4.6 seconds after the retract dispatch. The failing immediate window was not covered by those repeats. Immediate removal from named previews was unqualified in this run. The maintainer accepted transient staleness after the storage retraction and subsequent clean render were established. The exact internal cause and the window's upper bound remain unknown.

The observed outbound-request log length was unchanged throughout the initial fixture lifecycle and the local marker scan found no fixture markers. This initial run ended with the QA slot retracted. Later sections record the retracted-state reload and the native Thoughts payloads. The active/inactive A/B/A round trip was not executed.

## Follow-up probe for the stale preview window

The operator repeated seed, edit and retraction on the same authorized native slot with the installed fixture. A diagnostic read using a distinct missing-value argument observed successive committed revisions 12, 13 and 14. The ordinary snapshot probe read both slot stamps, both list counts and the opening and closing revision values. After the independent commit observation for both edit and retraction, the repeated snapshot arguments still returned revision 12, the revision-12 stamp, and a two-account list for its slot.

In that window, the previous account remained visible via the named Dialogue root in both the existing and a fresh SSE session, the isolated system-head render, and the inline production submodule. Post-commit samples ended approximately 0.5–1.0 seconds after the independent revision observation. A subsequent fresh matrix was clear at revision 14. These measurements locate stale values at the template storage read boundary and do not identify the engine's internal retention layer, establish a freshness upper bound, or verify ordinary outbound request behavior. An old conversation entry was not needed for this reproduction.

To reproduce, warm the named Dialogue root and the raw reads on an active revision. Dispatch an edit or retraction and record the time at dispatch. Confirm the new revision through a separate raw revision observation with a distinct fallback argument. Immediately compare that result with the warmed reads and Dialogue render, then repeat across a fresh SSE connection, the isolated system-head component and the inline production submodule. Record preview start and end times and exact marker occurrence counts. Keep ordinary caching and the production template unchanged during the diagnostic.

The next qualification build removes the test-only ConsoleUtil save and load methods and their source dependency. The operator runner now also verifies the named negative preview matrix after loading the retracted checkpoint. The revised archive built successfully; the full checkpoint scenario still requires native save/load confirmation. The simulated runner passed and does not prove that native transition.

## NPC Thoughts context on the authorized copy

A live preview probe seeded revision 15, used the production submodule, and retracted to revision 16. The direct system-head Thoughts render with an explicit empty `promptForThoughts` selected one account for each eligible speaker and none for the third actor. Stable-split and hidden-player controls were empty. The named NPC Thoughts root remained empty even when invoked with a supplied topic that was visible elsewhere in the root. The Dialogue positive control selected the expected account. The request log length stayed constant during this probe. This isolates an observed context or rendering boundary between the root and system head and leaves actual generated NPC Thoughts pending.

The qualification-only fixture offers an explicit targeted step through SkyrimNet's [native NPC Thoughts API](https://goncalo22.github.io/SkyrimNet-GamePlugin/Features/npc-thoughts/#papyrus-api). It is isolated from the production package. Test each fixed actor, record the tagged outbound payload when present, check new projection separately from event history, and retract the fixture. The installed qualification build used for the preview probe predates this command.

## Native Thoughts requests on the disposable advanced save

The latest qualification writing-quest PEX was loaded and matched the staged archive. Skyrim's load event identified Save 11. Both the ESS and SKSE files were copied and hash-checked before the fixture was activated. The fixture dispatched one native thought per test actor at active revision 17.

| Diagnostic target | New First Echo section in logged request | Fixture markers in the complete logged request |
| --- | --- | --- |
| A (Companions) | One occurrence of `CopperLantern41` | `CopperLantern41` once |
| B (Circle) | One occurrence of `SilverLantern42` | `SilverLantern42` once |
| C (unaffiliated) | Absent | Zero |

The initial extractor missed the three requests because their log headers have an empty variant field. A second extraction identified each complete textual frame by its request boundary and diagnostic topic label. A and B each included one section and only the expected account marker. The third frame had no First Echo section. Neither private source markers nor the edited-version markers appeared in these frames. These are native outbound request observations for the three tagged thoughts. The preview discrepancy remains reproducible, and the observations do not establish provider response behavior or retraction freshness for native requests.

Loading Save 11 restored the previously retracted revision 16 with both ready stamps absent. The native Thoughts test then retracted the active copy to revision 18. Fresh storage reads showed both ready stamps absent, and twelve subsequent read-only previews showed no fixture marker or heading. This establishes the reload result for the retracted state only. The controlled active/inactive A/B/A round trip was not executed and is deferred as non-blocking by maintainer decision. During My Legacy validation, check a single eligible speaker and one direct Dialogue preview on A, an earlier matching save/co-save B, then A again. After normal context refresh, both the Living Past active state and its direct projection should be present, absent, present. Distinguish the projection from history and native memories. Persistent mismatches after refresh are defects. Writer-lock recovery remains required before player-owned editing.
