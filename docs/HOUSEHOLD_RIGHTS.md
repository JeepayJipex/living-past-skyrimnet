# Household rights

Claim or relinquish rights in **My Family → Members & home** after activating a supported origin. Request the house key separately. Save the game after changing either setting.

The family history may be left blank when activating or replacing an origin. Changing origins relinquishes the previous household's recorded rights and keeps any already received keys in inventory. A retained key can still open its door. Skyrim evaluates ownership of objects separately.

## Skyrim SE record evidence

SSEEdit 4.1.5f was used on the relevant records and their winning override chains from a local Skyrim SE 1.6.1170 modded load order. The selected records were also cross-checked against the enabled plugin files. IDs below are hex local IDs in `Skyrim.esm`. An override retains the original form identity. Placed references with no EditorID are identified by their base EditorID.

| Household | Type and local FormID | EditorID or placed base | Observed ownership and winner |
| --- | --- | --- | --- |
| Battle-Born | FACT `093B1B` | `WhiterunHouseBattleBornFaction` | Skyrim.esm wins. Can Be Owner set. Track Crime and Vendor flags clear. |
| Battle-Born | CELL `0165AF` | `WhiterunHouseBattleBorn` | Owner `093B1B` in Skyrim.esm, HearthFires, USSEP and the winning Snazzy Interiors Battleborn Lux patch. |
| Battle-Born | REFR `016647` | `WRDragonDoor01` (`0252C7`) | Persistent interior door. Skyrim.esm wins with owner `093B1B` and key `093B0C`. |
| Battle-Born | NPC_ `013BB4` | `OlfridBattleBorn` | Rank 0 in `093B1B` in the checked winning NPC override. |
| Battle-Born | REFR `0CB8AD`, `0CB6BC`, `0CB6DA` | `FoodCheeseWheel01A`, `NobleBedDouble02`, `WhiterunLarsBed` | Snazzy Interiors Battleborn wins. The cheese inherits cell ownership. The double bed explicitly belongs to `093B1B`. Lars's bed belongs to `LarsBattleBorn` (`013BAF`). |
| Gray-Mane | FACT `093B1C` | `WhiterunHouseGrayManeFaction` | Skyrim.esm wins. Can Be Owner set. Track Crime and Vendor flags clear. |
| Gray-Mane | CELL `0165B2` | `WhiterunHouseGrayMane` | Owner `093B1C` in Skyrim.esm, USSEP, AI Overhaul and the winning Snazzy Interiors Gray-Mane Lux patch. |
| Gray-Mane | REFR `016617` | `WRDragonDoor01` (`0252C7`) | Persistent interior door. Skyrim.esm wins with owner `093B1C` and key `093B0B`. |
| Gray-Mane | NPC_ `013B9C` | `FraliaGrayMane` | Rank 0 in `093B1C` in the checked winning NPC override. |
| Gray-Mane | REFR `0CB65C`, `0CB511`, `0CB52B` | `FoodSweetroll`, `NobleBedDouble02`, `NobleBedSingle01L` | Snazzy Interiors Gray-Mane wins. The sweet roll inherits cell ownership. The double bed explicitly belongs to `093B1C`. The single bed belongs to `OlfinaGrayMane` (`013B9B`) in this override. Skyrim.esm assigns that single bed to the household faction. |

Both faction records omit named ranks. Neither the checked cell owners nor the listed faction-owned door and bed references specify a minimum owner rank. Native membership at rank 0 matches the observed adult resident ranks. The bed ownership fields identify candidates for testing. Bed availability, occupancy and engine behavior require in-game checks.

`CrimeFactionWhiterun` (`0267EA`) and `TownWhiterunFaction` (`028172`) are separate memberships. The Battle-Born Farm CELL (`016207`) is actor-owned by `AlfhildBattleBorn` (`013BB0`). Both are outside the claim. The faction-owned radiant quest targets (`0EA613` and `0EA612`) were excluded as activation witnesses and test objects. Living Past updates the player's verified household faction rank. It applies no cell or reference override and issues no quest, relationship or crime-faction writes. Skyrim still evaluates ownership on each reference, including objects that individually override the cell. The runtime verifies record types, interior and witness ownership, and the raw owner, crime and vendor flags. Recheck record winners when the load order changes. [xEdit reference](https://tes5edit.github.io/docs/) · [SKSE flag API](https://github.com/ianpatt/skse64/blob/master/skse64/PapyrusFaction.cpp) · [Faction flags](https://parapets.commonlib.dev/TESFaction_8h_source.html)

## Save behavior

Claiming stages a save-local record containing the faction and prior and expected ranks, then checks the result of the native write. An existing sufficient rank is recorded without changing it. The game-load path leaves rights as saved. When an origin is replaced or deactivated, the bridge uses the recorded faction independently of current pack availability. If release fails, the record remains available for retry from the family view or its family browser. A changed rank is preserved and an unconfirmed mutation is treated as ambiguous. Two writers producing the same rank are indistinguishable through the native readback API. [Skyrim Papyrus rank API](https://papyrus.bellcube.dev/skyrimse/script/actor/function/getfactionrank/)

## MO2 smoke test

Use the installable ZIP in a disposable local MO2 profile, such as a Nolvus test profile. Check the winning ESP, six PEX files, family JSON files, Magelight view and SkyrimNet external content. Start Skyrim once for the main pass. Keep paired `.ess` and `.skse` files for independent saves A and B.

1. Load A with an existing family origin. Note the baseline faction rank using `player.getfactionrank 00093B1B` or `player.getfactionrank 00093B1C`. Open the family details. Expect **Available** when ownership matches and the player has made no rights choice. Request the key and verify the rank is unchanged.
2. Locate a faction-owned food item by its listed reference ID or choose another confirmed household-owned item. Check that the normal prompt indicates theft at baseline. Claim rights explicitly and confirm **Active**, rank 0 and a regular take action. Check the other family's property and an actor-owned control. Test the listed faction-owned double bed when unoccupied and the individually reserved control bed where present.
3. Reopen the journal and verify **Received** for the verified key, a single key in inventory, and unchanged rank. Save and reload A. Confirm the rank and rights status. Load B in the same process and compare its own rank, key status, rights status, origin and histories with its baseline. Reload A.
4. Switch from Battle-Born to Gray-Mane or vice versa. Verify restoration in the old faction and baseline in the new one until explicit claim. Claim and then relinquish rights in the new origin. Repeat with **Deactivate origin** to check automatic release. Recheck the relevant items and keep the original private history and profile as controls.
5. On a disposable branch, use the console to set a positive rank before claiming. Confirm the journal reports existing membership and that relinquishing or switching preserves the exact rank. Separately test baseline rank `-1` when supported by the test setup. On another branch claim from no membership, change the rank externally, reopen and confirm **Changed outside Living Past**. Release and verify the external rank is preserved. Reload the clean branch after console tests.
6. Verify direct SkyrimNet recognition by a listed member and use a nonmember as a control. Check shared and personal histories, the player profile and an asynchronous Scribe request in the same session.
7. For negative cases, use disposable pack variants selected before launch. A wrong form or absent capability must leave rights unavailable while narrative and verified key remain usable. For an absent pack, load a save created with recorded rights, then release through **Browse families** or deactivate the saved origin and verify restoration. The browser test suite exercises retained partial cleanup and retry with a simulated bridge. Native write failure and partial cleanup remain separate engine validation cases.

Record the actual profile, versions, reference IDs, rank before and after, results after reload, and any relevant Papyrus log excerpts. In-game actions and ownership outcomes remain to be verified.


## Fellstar Farm

The Papyrus allowlist now includes the Fellstar Farm Family. The tuple uses Skyrim.esm faction `084409` (IvarsteadFellstarFarmFaction), interior CELL `013A48` and its owned persistent REFR `01709B`. Boti, Jofthor and Fastred hold rank 0. FACT flags are `0x8000` for ownership. The record does not track crime or act as a vendor. The survey found one cell owned by the faction in the official masters.

The inspected MO2 development load order preserved the faction on the winning Lux Ivarstead cell override and the Great Town of Ivarstead witness override. Its winning actor-base overrides kept the three rank-0 memberships. The targeted scan found the faction on the three household NPCs and their overrides. It checked relevant membership and condition subrecords in the active plugins. Other profiles and script-driven assignments can differ. The installable build needs an in-game rank, claim and relinquish smoke test.

The pack has no key or exterior entrance tuple. The claim still runs the existing runtime checks and ledger. Valentia and Atheron remain narrative in this release. Their household factions appear in an unrelated mod's inheritance list in the inspected development load order.
