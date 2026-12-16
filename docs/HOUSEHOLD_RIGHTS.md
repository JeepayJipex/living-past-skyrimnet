# Household rights

Claim or relinquish rights in **My Family → Members & home** after activating a supported origin. Request the house key separately. Save the game after changing either setting.

The family history may be left blank when activating or replacing an origin. Changing origins relinquishes the previous household's recorded rights and keeps any already received keys in inventory. A retained key can still open its door. Skyrim evaluates ownership of objects separately.

The [household coverage report](HOUSEHOLD_COVERAGE.md) lists the available rights and keys, including DLC households and load-order limitations.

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

Use the installable ZIP in a disposable MO2 profile. Verify the winning ESP, PEX files, family JSON files, Magelight view and SkyrimNet content. Keep copies of both the `.ess` and `.skse` files. Run the first four checks in a single Skyrim session, then launch once with the negative fixtures.

1. **Fresh Lylvieve claim.** Load a copy with no Lylvieve membership or key. Activate the origin, request the key and check that faction `000B8763` is unchanged. Confirm the key opens the entrance, then explicitly claim the rights. Expect **Active** and rank 0. Check the unoccupied faction bed `000E5350`, a faction-owned item and an individually owned control. Relinquish and verify the original rank is restored and the key stays in inventory.
2. **Existing Lylvieve save.** Load a copy with the prior console-granted rank and key. Check **Received** and **Available · existing membership will be preserved**. Explicitly claim, check **Active · existing membership**, relinquish and verify the rank and key count are unchanged. Save and reload. Compare the origin, shared and personal histories, bonds, profile and Legacy with their baselines. Confirm the fresh save retains only its own state when switching saves in the same process.
3. **Other capabilities and origin changes.** Claim Alor in Raven Rock, then switch to Battle-Born and Gray-Mane and check that each prior claim is restored while a new origin still needs consent. Deactivate after a claim and verify restoration. Try Atheron as key-only, Llanith as rights-only and Tormir and Hrefna as narrative. For each, compare journal availability and inventory with the coverage report.
4. **External changes.** On disposable copies, record a sufficient preexisting rank and verify relinquish preserves it. Separately start at rank `-1` and check its restoration after a claim. On another branch change a mod-applied rank externally. Reopen to check **Changed outside Living Past**, then release and confirm the external rank remains.
5. **Negative fixtures.** In an isolated profile, try a community pack with a copied tuple under a different family ID, an approved pack with a wrong witness ID, and an override that changes the witness owner. Confirm the unapproved or incompatible status and verify no rank mutation. Try a mismatched door and verify no item is added. With a recorded claim, load a copy with the pack omitted and release from **Browse families** or deactivate. An incomplete release must remain available for retry. The automated test simulates partial cleanup. A real interrupted native write still requires engine validation.

Record the actual profile, versions, reference IDs, rank before and after, results after reload, and any relevant Papyrus log excerpts. In-game actions and ownership outcomes remain to be verified.


## Fellstar Farm

The Papyrus allowlist now includes the Fellstar Farm Family. The tuple uses Skyrim.esm faction `084409` (IvarsteadFellstarFarmFaction), interior CELL `013A48` and its owned persistent REFR `01709B`. Boti, Jofthor and Fastred hold rank 0. FACT flags are `0x8000` for ownership. The record does not track crime or act as a vendor. The survey found one cell owned by the faction in the official masters.

The inspected MO2 development load order preserved the faction on the winning Lux Ivarstead cell override and the Great Town of Ivarstead witness override. Its winning actor-base overrides kept the three rank-0 memberships. The targeted scan found the faction on the three household NPCs and their overrides. It checked relevant membership and condition subrecords in the active plugins. Other profiles and script-driven assignments can differ. The installable build needs an in-game rank, claim and relinquish smoke test.

The pack uses the official Fellstar Farm key and lock. The development profile replaced the entrance references while keeping the same key on the new lock. The original door/key pair can therefore report unavailable on that profile while the ownership check still passes. Valentia and Atheron have independent keys and no new rights because their household factions appear in an inheritance form list in the inspected load order.
