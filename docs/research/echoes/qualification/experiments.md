# Experiment matrix

**Syntax** checks a parser. **Eligibility** checks whether the runtime retrieves a marker for a given actor. **Preview** evaluates a prompt with the context supplied by MCP. **Outbound trace** inspects a request assembled by game activity. **Narrative result** concerns what the provider and game actually did with that request.

Eight actors from a bounded radius-800 query were checked. Three are called A, B and C below. All three had the same formatted current location. A and C were in `JobInnkeeperFaction` and `CrimeFactionWhiterun`. B was in neither. C alone passed `JobBardFaction` among those three. The territorial faction check and current location therefore returned different information even without moving actors. Actor IDs and raw outputs are session-local.

| Experiment | Preconditions and expected result | Observed and status | Reproduce |
| --- | --- | --- | --- |
| Catalogue and parser | Loopback SSE and two synthetic strings. Arithmetic syntax accepted, malformed conditional rejected. | Both controls passed. Malformed input returned `valid=false`. | Runbook §1. |
| Public vs false | Active rows with empty condition and literal `false`. A, B, C all receive public. Nobody receives false. | Passed. A/B/C each received public. No false marker in tested retrieval or roots. | §§1–2. |
| Faction and profession | Real member/non-member checks. C receives job marker and B receives neither. | Passed. C received innkeeper and bard markers. B received neither. A passed innkeeper membership, but same-key dedup suppressed its faction entry. | §2. |
| Individual, group and contradiction | A is explicitly targeted and added to an owned one-member group. C shares A's faction. Two entries with one key contain contradictory synthetic claims and use 0.6/0.9 importance. | Passed. A received the individual version and group marker. C received the faction version. B received neither. Same-key selection favored the higher-importance eligible entry in this pair. Ties, larger audiences and semantic ranking are pending. | §2. |
| No actor | Omit `actor_uuid`, then explicitly set zero inside an isolated snippet. | Omission supplied player context and still returned public knowledge. The explicit zero guard emitted only its sentinel. An actual caller without context is pending. | §1. |
| Local semantic | Semantic-only marker eligible for A. Same exact query for A and B. | A's reply contained the marker, B's did not. The fresh inline previews omitted it. This is one eligibility contrast for one query. | §2. |
| Revision expression | PC reference 20, unused key, defaults to 0. Compare 0 and 1. | Positive with decimal reference and comparison to 0. Negative at 1. A separate hex-literal expression did not surface. A real, changing save revision and behavior when the dependency is absent remain pending. A default of 0 would fail open for a zero gate. | §2. |
| CRUD and cleanup | Unique prefix, journaled IDs. Edit from public to A only, disable, re-enable, delete. | Revised text and actor condition returned under the same ID. B lost eligibility. Disabled row vanished from scoped list and retrieval. The update response still held its ID and inactive state. ID-based re-enable restored retrieval. Every owned knowledge row and the owned group were deleted. Subsequent marker lists were empty. The duplicate-prefix guard is client-side. Duplicate creation semantics and non-owned error paths were not forced. | §2. |
| Reload | Unique inert prompt, A/B text, no restart. Compare with and without explicit rescan. | Scanner enumerated the fixture but could not read it through the running overlay. MCP reported successful non-deferred full rescans while named preview returned empty content and a warning. A/B reload and watcher behavior remain blocked at VFS readability. Cleanup removed the file, rescanned, and confirmed absence with the same game process. | §3. |
| Store and saves | Inspect active database origin. Compare A/B/A playthroughs and older/newer saves only after isolation. | Active database was playthrough-named SQLite in MO2 Overwrite. The active-session experiment cannot establish old-save rollback, inter-playthrough isolation, or global pack semantics. Pending. | §4. |
| Local trace | Search only for owned markers within local input logs and inspect structure without exporting it. | One existing gameplay-driven request capture included the broad synthetic revision marker beneath `Things You Know`. Lab commands initiated no generation. Ambient requests were active in this shared session. Route, exact recipient and full context were not independently correlated for that marker. No private marker appeared in the inspected request logs. No narrative result was evaluated. | §5. |

## Prompt coverage

The evaluated submodule `character_bio/0130_world_knowledge` calls `get_world_knowledge(actorUUID)` in full, thoughts and transform. Dialogue uses full speaker context and a separate dialogue-target biography path. NPC Thoughts uses the thoughts system-head path. The inspected GameMaster selector uses short and interjection profiles, and its scene planner uses short profiles. The live registry and local content layers include external extensions and user overrides. Results below concern those effective named templates under the MCP-supplied context.

In the table, `P` is the public marker and `I` is A's individual marker. The ineligible private and false variants were absent in the reported renders. These are aggregate UTF-8 bytes from the tool's returned `renderedContent`. Render timings around 0.67–0.83 s per sampled call include Node startup, handshake, catalogue retrieval and the invocation. Pure render CPU time and token counts were unavailable. Prompt text is omitted.

| Preview | Eligible speaker A | Ineligible speaker B | Observation |
| --- | --- | --- | --- |
| Full profile | P + I, 8,697 B | P, 8,149 B | World Knowledge section present for eligible profile. |
| Thoughts / transform profiles | P + I, 7,624 B each | P, 6,127 B each | Both modes surfaced the same markers. |
| Short / interject profiles | None, 515 / 277 B | None, 591 / 260 B | Markers absent from these modes. |
| Dialogue-target profile | None, 2,330 B | None, 1,824 B | Rendering A as target did not reveal its individual marker. |
| Dialogue Response with player target | P + I, 40,118 B | — | Named route preview, current actor and explicit player target. |
| Dialogue Response NPC-to-NPC | A→B P + I, 39,538 B | B→A P, 39,246 B | Speaker eligibility controls I even when the recipient is B. Target A did not confer I to speaker B. |
| NPC Thoughts | P + I, 39,127–39,700 B | P, 39,017 B | Available even with a non-player target supplied to the preview. |
| GameMaster action selector | None, 22,857–22,858 B | None, 22,857 B | Preview lacks real candidate and action context. |
| GameMaster scene planner | None, 21,247 B | None, 21,247 B | Preview lacks real cast and scene payload. |

The distinction between speaker and audible audience matters. Adding I to A's speaker context when A speaks with B gives the model access to I. That test cannot establish whether the generated dialogue would disclose I to B. Another untested path is a caller supplying a fully populated set of secondary participants. Use separate synthetic markers for speaker, target, bystander and shared context in a deliberately authorized trace before treating audience privacy as qualified.
