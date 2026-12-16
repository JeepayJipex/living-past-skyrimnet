# Family rights

Claim or relinquish rights in **My Family → Members & home** after activating a supported origin. Request family keys separately. The journal warns when it cannot verify the recorded locks, even if an official key is already in your inventory. Save the game after changing either setting.

The family history may be left blank when activating or replacing an origin. Changing origins relinquishes the previous household's recorded rights and keeps any already received keys in inventory. A retained key can still open its door. Skyrim evaluates ownership of objects separately.

The [family property coverage report](HOUSEHOLD_COVERAGE.md) lists rights and keys for homes, shops, farms and other family property, including DLC origins and load-order observations.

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

`CrimeFactionWhiterun` (`0267EA`) and `TownWhiterunFaction` (`028172`) are separate memberships. The Battle-Born Farm CELL (`016207`) is actor-owned by `AlfhildBattleBorn` (`013BB0`). Both are outside the claim. The faction-owned radiant quest targets (`0EA613` and `0EA612`) were excluded as activation witnesses and test objects. Living Past updates the player's verified household faction rank. Skyrim still evaluates ownership on each reference, including objects that individually override the cell. The runtime verifies record types, interior CELL ownership, and the raw owner, crime and vendor flags. Recheck record winners when the load order changes. [xEdit reference](https://tes5edit.github.io/docs/) · [SKSE flag API](https://github.com/ianpatt/skse64/blob/master/skse64/PapyrusFaction.cpp) · [Faction flags](https://parapets.commonlib.dev/TESFaction_8h_source.html)

## Save behavior

Claiming checks all registered properties before staging the faction, prior rank and expected rank for each property faction in the save. An existing sufficient rank is recorded without changing it. The game-load path leaves rights as saved. A save with an older one-faction claim can relinquish that claim directly. If the origin now supports a second faction, relinquish and claim again to opt into it. The journal reports that option after both loaded properties verify.

On deactivation or an origin change, the bridge releases saved factions independently of pack availability. A partial release keeps each completed entry settled and makes the unfinished record available for retry. External ranks and unconfirmed writes are preserved. Two writers producing the same rank are indistinguishable through native readback. [Skyrim Papyrus rank API](https://papyrus.bellcube.dev/skyrimse/script/actor/function/getfactionrank/)

## MO2 smoke test

Use the installable ZIP in a disposable MO2 profile. Verify the winning ESP, PEX files, family JSON files, Magelight view and SkyrimNet content. Keep copies of both the `.ess` and `.skse` files. Run the first four checks in a single Skyrim session, then launch once with the negative fixtures.

1. **Fresh Lylvieve claim.** Load a copy with no Lylvieve membership or key. Activate the origin, request the key and check that faction `000B8763` is unchanged. Confirm the key opens the entrance, then explicitly claim the rights. Expect **Active** and rank 0. Check the unoccupied faction bed `000E5350`, a faction-owned item and an individually owned control. Relinquish and verify the original rank is restored and the key stays in inventory.
2. **Existing Lylvieve save.** Load a copy with the prior console-granted rank and key. Check **Received** and **Available · existing membership will be preserved**. Explicitly claim, check **Active · existing membership**, relinquish and verify the rank and key count are unchanged. Save and reload. Compare the origin, shared and personal histories, bonds, profile and Legacy with their baselines. Confirm the fresh save retains only its own state when switching saves in the same process.
3. **Commerce and multiple properties.** Claim Warmaiden’s or Frostfruit Inn and inspect a faction-owned item of stock plus an individually owned control. Use Shatter-Shield to check the house and office under one rank, including both official keys. Use Black-Briar for two distinct ranks, manor and meadery. Compare rank and key counts before and after the two actions. Switch to Battle-Born and Gray-Mane, then deactivate to check which ranks are restored and which keys stay.
4. **Replaced entrance and controls.** Use Fellstar Farm with a modded replacement entrance. If the original pair is missing or disabled, look for the official-key warning, request the key and verify that a second request or reload does not duplicate it. Check the loaded entrance separately. Use Llanith as rights-only, Horgeir and Olda as a home plus mill, and Tormir and Hrefna as narrative.
5. **Existing and interrupted changes.** On disposable copies, verify an older one-faction record still releases without an automatic second membership. Exercise a rank of `-1`, sufficient preexisting membership, and an external rank change in one faction. Check that release restores only confirmed writes. Save and reload, then repeat against a different save to check isolation. The automated tests simulate partial writes and retries with mocked Papyrus natives. Test any engine interruption on a disposable copy.
6. **Incompatible fixtures.** Use a community pack with a copied tuple under a different ID, a bad official KEYM, and an override of a second property’s CELL owner. Confirm no new approved claim and no unrelated key grant. A missing original ownership witness alone can leave a claim available if the loaded CELL still has its approved owner. With an existing record, remove the pack in a disposable profile and release from **Browse families** or deactivate.

Record the actual profile, versions, reference IDs, rank before and after, results after reload, and any relevant Papyrus log excerpts. In-game actions and ownership outcomes remain to be verified.


## Fellstar Farm

The Papyrus allowlist now includes the Fellstar Farm Family. The tuple uses Skyrim.esm faction `084409` (IvarsteadFellstarFarmFaction), interior CELL `013A48` and its owned persistent REFR `01709B`. Boti, Jofthor and Fastred hold rank 0. FACT flags are `0x8000` for ownership. The record does not track crime or act as a vendor. The survey found one cell owned by the faction in the official masters.

The inspected MO2 development load order preserved the faction on the winning Lux Ivarstead cell override and the Great Town of Ivarstead witness override. Its winning actor-base overrides kept the three rank-0 memberships. The targeted scan found the faction on the three household NPCs and their overrides. It checked relevant membership and condition subrecords in the active plugins. Other profiles and script-driven assignments can differ. The installable build needs an in-game rank, claim and relinquish smoke test.

The pack uses the official Fellstar Farm key and lock. The development profile replaced the entrance references while keeping the same key on the new lock. The journal can warn about the original pair while allowing retrieval and a separate verified faction claim. Valentia and Atheron qualify from the official records. Modded inheritance behavior remains separate from eligibility.
