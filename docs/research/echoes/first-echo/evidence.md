# Evidence and limits

**Qualification blocked.** Four named Dialogue previews still emitted the edited account immediately after the active save state had been retracted. Later previews were clear. See the native run below for the transition, controls and evidence limits.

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

The probe timings measure complete calls in one session and cannot isolate StorageUtil or an incremental prompt latency. The upper cost bound comes from the source. The fixture selection evidence warrants a bounded native test. Expanding availability requires a successful advanced-save A/B/A test and positive evidence for the intended render routes. Verify actual outbound request payloads separately before making a claim about generation privacy. Raw runtime responses, actor UUIDs, save data and traces stay local.

## Operator-led qualification follow-up

- A single qualification ZIP was built from the production package and the separately compiled test quest. Both modes passed archive validation. The 122 entries were compared by SHA-256; only `Scripts/LP_WritingQuest.pex` differs. ConsoleUtilSSE NG 1.5.1 was present and its native module loaded in the representative modlist. The production scripts have no ConsoleUtil dependency.
- The automated read-only preflight resolved the expected actors, verified StorageUtil initialization, and made twelve preview checks on the active pre-installation game. The fixture signatures were absent, as expected. The preflight changed no save or mod profile.
- The runner completed its automatic backup, mutation, sibling checkpoint A/B/A and retraction sequence against a local simulated MCP server. An injected forbidden marker stopped the run and exercised retraction cleanup. This is orchestration evidence. The actual ConsoleUtilSSE checkpoint calls, save isolation and native positive preview counts require the qualification package loaded in Skyrim.
- The direct MCP console route initially did not return during a bounded harmless command check. Later dispatch acknowledgements did not establish a successful checkpoint load. The runner now issues checkpoint requests for the operator and verifies save-file pairs and observed co-save state.

## Native run on the representative advanced save

Skyrim loaded the expected qualification ESP, writing quest, First Echo PEX and prompt bytes. The quest's ConsoleUtil save path left an empty temporary ESS and required a game restart. Two copies staged directly on disk produced no confirmed load event. A fresh manual slot created and loaded by Skyrim resolved the boundary. The exact load event identified the ESS/SKSE pair, and both files were copied and hash-checked before any account was written.

On the confirmed copy, the active account count went from 0 to 2 on seed, stayed at 2 through the edit and stale revision rejection, and returned to 0 at revision 3. The four named Dialogue cases selected exactly the expected account for direct and NPC-to-NPC turns at each active revision. The excluded actor and short, interjection and target profile probes showed no fixture marker. Positive named NPC Thoughts previews remained unavailable. The private truth marker was absent across all observed previews.

The immediate post-retraction matrix still showed the edited account and heading in four named Dialogue cases even though a separate StorageUtil probe observed revision 3 with no active slot stamp or accounts. A later fresh matrix showed no heading or markers. Two focused repeats sampled the named prompt, the isolated system-head component and the inline production submodule. Each saw the correct account before retraction and no account at the first sampled results, approximately 4.6 seconds after the retract dispatch. The failing immediate window was not covered by those repeats. Immediate removal from named previews is a blocking qualification result. The observations do not identify the layer retaining the rendered text or establish a bound on that window.

The observed outbound-request log length was unchanged throughout the initial fixture lifecycle and the local marker scan found no fixture markers. Save isolation across A/B/A, retraction persistence after saving and reloading, and actual request prompt membership remain pending. The active QA slot was left retracted.
