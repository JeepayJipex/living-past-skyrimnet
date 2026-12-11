# Echoes Knowledge and Prompt Qualification

SkyrimNet 1.4.2 surfaced targeted World Knowledge in Dialogue Response and NPC Thoughts previews. The tested GameMaster previews omitted it. Recipient conditions and cleanup worked for synthetic records in the active playthrough. Cross-save behavior still needs a controlled test, and the reload rescan could not read the new fixture from the running MO2 overlay.

## Evidence boundary

This run started from public main revision `9d98bfba65f715295d255a2d5e6f424e8d530a69`. It used Skyrim SE 1.6.1170, SKSE 2.2.6, MO2 2.5.2 portable, SkyrimNet 1.4.2.0 (build Dec 6 2026 09:10:49, GamePlugin `ff31d3100f8c`, engine `26e991f4b6cd`), Magelight 1.11.0 and PapyrusUtil 4.6.0 (package metadata). The running process owned the `[::1]:8889` listener. MCP identified itself as version 1.0.0 over protocol 2024-11-05 and returned the same 62 tool names as the tooling snapshot. The refreshed catalogue exposed actor and response target IDs for rendering, but no free-form route context, force-free save transitions, or dedicated outbound trace export.

The loaded module paths indicated the winning SkyrimNet, Magelight and PapyrusUtil DLLs. The active SkyrimNet registry showed Living Past enabled as external content. The installed 0652/0653/0654 prompt files matched the repository byte-for-byte. The existing overlay had distinct Dialogue Response and NPC Thoughts roots. The base copies of those two roots had different hashes. The inspected GameMaster roots and the 0130 World Knowledge submodule were in `skyrimnet.base`. This was a targeted check of relevant loose templates and loaded DLLs. The full loose-file and record override chain was outside this check.

The operator authorized the existing running profile. The active database resolved through MO2 Overwrite and the full storage environment was shared with that play session. The research used synthetic strings and exact recorded IDs. Cleanup verified that both run prefixes and the owned temporary group were absent. This establishes observable cleanup on the active database. Historical files, counters, journals and any outbound trace can outlive a deleted row.

The verified DevKit archive SHA-256 was `90865a801e57896dbaf68363b199efc6cdc174ac253624f855c09bf5b78e976a`. Its native header declares API v19. The content validator reported 0 errors, 0 warnings, 15 unresolved writing-template variables and 0 shadows with the installed base tree. It reported 0 errors, warnings, unresolved variables and shadows with the existing synthetic fixture context. [SkyrimNet release and DevKit](https://github.com/FatelessAI/SkyrimNet-GamePlugin/releases/tag/v1.4.2-rc1)

## Integration decision

Keep **save-owned dynamic projection as the leading prototype for private, editable journal entries**. It follows the existing StorageUtil revision model and gives Living Past a place to own publication identity, current revision, audience and retraction. Qualify its PapyrusUtil dependency and explicitly choose the prompt routes before any release. The live decorator reports use of PapyrusUtil internals and its compatibility depends on the installed build. Existing Family and Bonds use recipient checks and a player response-target guard. Personal Profile applies more broadly within its full-mode gate. Those scopes are distinct and should remain separate from any eventual Echoes publishing rules.

Native **World Knowledge** remains a viable alternative for facts eligible to appear across Dialogue and NPC Thoughts, with local semantic retrieval and native ownership of ranking and prompt placement. On this build, supported MCP writes can retract a tested row, but the tagged Papyrus surface only exposes creation. A production design would need a supported cleanup and reconciliation path, an isolation result, deliberate decisions about thought visibility and safe handling of untracked or disabled rows. A general hybrid would introduce two projections and two cleanup paths. Consider a hybrid only if there is a separate, demonstrated need for intentionally public facts with native semantic recall.

Use narrative facts as journal knowledge. Keep SkyrimNet responsible for reasoning, thoughts, gameplay events, and response generation. The results leave the production architecture open pending save boundaries and route acceptance. No native plugin or runtime MCP dependency is proposed.

- [Experiment matrix and prompt coverage](experiments.md)
- [Reproduction, cleanup and remaining tests](runbook.md)
