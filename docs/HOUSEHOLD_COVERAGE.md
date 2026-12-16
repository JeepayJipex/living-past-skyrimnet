# Family property coverage

The bundled register has 99 origins. 59 have official keys, 6 of those also have a second key, and 65 have approved family rights. 5 of the approved origins have two independent property factions.

## Reproduce the official audit

Run the survey in the repository with Node 24 and the official game Data directory. The optional fourth argument is a UTF-8 file containing one resolved, active plugin path per line, in winning load order after the five masters. For MO2, resolve plugin paths from the winning Data view for the selected profile, including Overwrite, then use the enabled order. Keep the lists and raw JSON local.

    node scripts/survey-family-records.mjs "PATH/TO/Data" --housing > official-housing.json
    node scripts/survey-family-records.mjs "PATH/TO/Data" --housing ordered-plugin-paths.txt > profile-housing.json

The official Skyrim SE 1.6.1170 masters establish eligibility. The modded survey measures compatibility only. Start with the listed interior CELL and its owner. Follow the paired exterior and interior REFR teleport links and inspect the KEYM used by either side’s lock. Check the survey’s other locks and include a gate or cellar only where it belongs to the same property. For rights, check FACT flags and ranks, the listed NPC_ memberships, additional cells and explicitly owned references, and the context of faction relationships and conditions. Bare IDs below are hexadecimal local IDs in Skyrim.esm.

A family’s shops, stock, farms, workshops and other buildings are in scope when the official records support the association. An occupational, settlement, quest or government membership alone cannot establish family property. An unrelated NPC or a vendor field on a property faction is evidence to inspect in context. Membership only changes the player’s rank in approved factions. Native per-reference and actor ownership still determines what the player can use.

The development profile contains a BeeingFemale.esm form list, `_BFChildFactionsTransfer` (05551F), that includes numerous Skyrim property factions. Its installed `FWChildActor.RefreshFactions` checks each parent’s listed factions and writes the higher of the parent’s and child’s current ranks to the child. A child refreshed while a parent has family rights could acquire that rank through the other mod. Relinquishing in Living Past affects the player’s recorded ranks. The timing and save behavior of inheritance still require mod-specific playtesting.

The local development profile included 3,698 enabled plugins after the masters. Its readable winners are reported below. Unresolved mod records, script-driven changes, current save state and other load orders require separate validation. The Nolvus playtest profile was unavailable for this scan.

## Coverage by origin

| Pack file stem | Capability | Official interior CELL | KEYM and keyed REFR | Decision |
| --- | --- | --- | --- | --- |
| `addvar-and-greta` | Key and rights | `016a0d` `SolitudeAddvarsHouse` | `0c13c3` `SolitudeAddvarsHouseKey` via `016a9a` (outside `037f46`) | The faction also owns one radiant-value marker in the Hall of the Dead (0EA60F). The hall’s ownership stays separate. |
| `addvild-and-leonara` | Rights only | `0161ea` `SnowShodFarm` | — | No verified family key on the official entrance pair. |
| `ainethachs-family` | Key and rights | `0139d1` `KarthwastenHall` | `06565c` `KarthwastenHallKey` via `0170cd` (outside `01779b`) | — |
| `alor` | Key and rights | `Dragonborn.esm:017ebf` `DLC2RRAlorHouse` | `Dragonborn.esm:018453` `DLC2RRAlorHouseKey` via `Dragonborn.esm:017f29` (outside `Dragonborn.esm:017ef5`) | — |
| `alvor-and-sigrid` | Key and rights | `0133c8` `RiverwoodAlvorsHouse` | `036a3d` `RiverwoodAlvorHouseKey` via `0133fb` (outside `013420`) | — |
| `amren-and-saffir` | Key and rights | `0165ab` `WhiterunAmrensHouse` | `093b06` `WhiterunAmrensHouseKey` via `016687` (outside `01a6f2`) | — |
| `anoriath-and-elrindir` | Rights only | `0165b7` `WhiterunDrunkenHuntsman` | — | Elrindir operates the Huntsman and both brothers have rank 0 in its owner faction. Separate vendor services and lodger membership are not granted. No verified family key on the official entrance pair. |
| `arano` | No verified property | — | — | Morvayn Manor is also the First Councilor's political residence. No separate Arano household verified. |
| `astrid-and-arnbjorn` | No verified property | — | — | The Falkreath Sanctuary is Dark Brotherhood quest property. |
| `atheron` | Key and rights | `016781` `WindhelmAtheronResidence` | `09c7da` `WindhelmAtheronResidenceKey` via `01683e` (outside `016969`) | — |
| `avenicci-and-war-bear` | Key and rights | `01db4e` `WhiterunWarmaidens` | `093b12` `WhiterunWarmaidensKey` via `06181c` (outside `0252cd`) | Warmaiden’s owner has vendor fields. The initial raw vendor flag is clear. Proventus’s palace factions are outside the claim. |
| `battle-born` | Key and rights | `0165af` `WhiterunHouseBattleBorn` | `093b0c` `WhiterunHouseBattleBornKey` via `016647` (outside `056f99`) | — |
| `beirand-and-sayma` | Key and rights | `016a10` `SolitudeBitsandPieces`, `037ee0` `SolitudeBlackSmith` | `0c13cc` `SolitudeBitsAndPiecesKey` via `016a78` (outside `037f27`), `0c13cf` `SolitudeBlacksmithKey` via `037f3a` (outside `037f3c`) | Beirand’s smithy, with Heimvar as an additional resident of its property faction. Bits and Pieces also owns a radiant-value reference in Beirand’s smithy (0C7328), within the family’s verified properties. |
| `beitild-and-leigelf` | Key only | `013a88` `DawnstarBeitildsHouse` | `09da2d` `DawnstarBeitildsHouseKey` via `013c11` (outside `017744`) | Each house is owned by an individual NPC_ without a grantable property faction. Beitild and Leigelf have separately actor-owned houses (CELL 013A88 and 013A84). Neither official exterior/interior door pair carries a key. |
| `birna-and-ranmir` | Key and rights | `013813` `WinterholdRanmirshouse` | `09e28f` `WinterholdRanmirsHouseKey` via `0177f7` (outside `0177f7`) | — |
| `black-briar` | Key and rights | `016bd8` `RiftenBlackBriarManor`, `016bdc` `RiftenBlackBriarMeadery` | `0fdeb7` `RiftenBlackBriarManorKey` via `104ba8` (outside `104ba6`), `0fdeb9` `RiftenBlackBriarMeaderyKey` via `04228b` (outside `04228b`) | The manor and the family meadery have different owner factions. The quest-owned Lodge uses MS03ChaletOwnershipFaction and is excluded. The manor key also operates the associated faction-owned garden gate (104BA5). Modded quests can add faction conditions. |
| `bolli-and-nivenor` | Key and rights | `016bd6` `RiftenBollisHouse`, `016bdb` `RiftenFishery` | `0fdeb6` `RiftenBolliHouseKey` via `016cbe` (outside `042281`), `0fdebf` `RiftenFisheryKey` via `094e71` (outside `098e6a`) | Both spouses have rank 0 in the house and fishery owner factions. Other fishery workers share the latter membership. |
| `bothela-and-odvan` | Key only | `016df6` `MarkarthHagsCure` | `065678` `MarkarthHagsCureKey` via `016f08` (outside `016e48`) | The owner faction also owns loose ingredients in unrelated private and dungeon interiors. Bothela’s shop key is eligible. The owner faction also owns 27 refs in unrelated interiors, including loose stock in Erikur’s house and Snapleg Cave. |
| `braidwood-inn-family` | Rights only | `013907` `KynesgroveBraidwoodInn` | — | No verified family key on the official entrance pair. |
| `bujolds-family` | No verified property | — | — | Thirsk occupation and residence depend on the retaking quest. |
| `caerellius-and-velothi` | Key and rights | `Dragonborn.esm:017ec2` `DLC2RRCresciusHouse` | `Dragonborn.esm:018455` `DLC2RRCaerelliusHouseKey` via `Dragonborn.esm:017f0b` (outside `Dragonborn.esm:017ef3`) | — |
| `calcelmo-and-aicantar` | No verified property | — | — | Understone Keep and the wizard's quarters are official or quest-controlled locations. |
| `corpselight-farm-family` | Key and rights | `013a72` `FalkreathCorpselightFarm` | `0c1395` `FalkreathCorpselightFarmKey` via `0141f5` (outside `01776a`) | — |
| `cruel-sea` | Key and rights | `01677d` `WindhelmHouseofClanCruelSea` | `09c86a` `WindhelmClanCruelSeaHouseKey` via `01688c` (outside `01695a`) | — |
| `daighre-and-erith` | Key and rights | `0198de` `LeftHandMineDaighresHouse` | `065667` `LeftHandDaighreKey` via `019994` (outside `019961`) | The FACT relation targets the same faction (reaction 2). It supplies no membership in the mine or guard factions. |
| `dengeirs-family` | Key and rights | `013a78` `FalkreathDengeirsHall` | `0c13a5` `FalkreathDengeirsHallKey` via `014072` (outside `01775f`) | Dengeir’s private hall uses a different owner from the jarl’s longhouse. |
| `deor-and-yrsa` | Key and rights | `Dragonborn.esm:018f45` `DLC2SVDeorsHouse` | `Dragonborn.esm:018fa4` `DLC2SVDeorWoodcuttersHouseKey` via `Dragonborn.esm:018f90` (outside `Dragonborn.esm:019b57`) | — |
| `dragonsreach-family` | Narrative | `0165a3` `WhiterunDragonsreach` | — | The occupants faction is an institutional palace faction covering the jarl’s staff and quarters. No verified family key on the official entrance pair. |
| `dushnikh-yal-clan` | Key only | `0198e2` `DushnikhYalLonghouse` | `06566a` `DushnikhYalBurguksLonghouseKey` via `019919` (outside `019919`) | The town faction covers the stronghold, mine and cellar. It carries settlement-wide privileges. The longhouse key also operates the associated cellar. |
| `edla-and-nikulas` | Key and rights | `Dragonborn.esm:018f4a` `DLC2SVEdlasHouse` | `Dragonborn.esm:018fbb` `DLC2SVEdlasHouseKey` via `Dragonborn.esm:018f59` (outside `Dragonborn.esm:019c73`) | — |
| `elgrim-and-hafjorg` | Key and rights | `016bce` `RiftenElgrimsElixirs` | `0fdeba` `RiftenElgrimsElixirsKey` via `016d3e` (outside `016c1b`) | — |
| `eltrys-and-rhiada` | No verified property | — | — | Eltrys is associated with shared Warrens housing and Rhiada with the Treasury House. No shared private household verified. |
| `endon-and-kerah` | Key and rights | `016dfd` `MarkarthEndonsHouse` | `065672` `MarkarthEndonsHouseKey` via `07609c` (outside `07609b`) | — |
| `enmon-and-mena` | Key and rights | `0139d2` `KarthwastenEnmonsHouse` | `06565e` `KarthwastenEnmonsHouseKey` via `0e3391` (outside `0e3459`) | — |
| `erikur-and-gisli` | Key only | `016a09` `SolitudeErikursHouse` | `0c13e1` `SolitudeErikursHouseKey` via `05f1bf` (outside `090e58`) | The official interior belongs to the unrelated San faction. The verified Erikur entrance key remains eligible. |
| `eydis-and-skuli` | Rights only | `0138be` `OldHroldanInn` | — | No verified family key on the official entrance pair. |
| `falion-and-jonna` | Key and rights | `0138d0` `MorthalFalionsHouse` | `09e298` `MorthalFalionsHouseKey` via `0177b9` (outside `0177b9`) | Falion’s house has a verified owner faction. Jonna’s Moorside Inn is actor-owned directly by Jonna (0135ED), so her personal ownership remains native. |
| `fellstar-farm-family` | Key and rights | `013a48` `IvarsteadFellstarFarm` | `106e23` `IvarsteadFellstarFarmKey` via `01709b` (outside `017793`) | — |
| `fire-tamer` | Key and rights | `053081` `RiftenBlacksmith` | `0fdebe` `RiftenScorchedHammerKey` via `053087` (outside `053099`) | — |
| `frostfruit-inn-family` | Rights only | `013870` `RoriksteadFrostfruitInn` | — | The inn uses a combined property/vendor faction (0xC000). The runtime allows this exact reviewed vendor flag while denying crime tracking. No verified family key on the official entrance pair. |
| `frozen-hearth-family` | Rights only | `013814` `WinterholdTheFrozenHearth`, `05d01d` `WinterholdTheFrozenHearthCellar` | — | One family property faction owns the inn and cellar. No verified family key on the official entrance pair. |
| `gelebor-and-vyrthur` | No verified property | — | — | Both Dawnguard placements are quest-bound in the Forgotten Vale. No family home verified. |
| `gerdur-and-hod` | Key and rights | `0133c7` `RiverwoodGerdursHouse` | `036a40` `RiverwoodGerdursHouseKey` via `013407` (outside `013423`) | — |
| `gray-mane` | Key and rights | `0165b2` `WhiterunHouseGrayMane` | `093b0b` `WhiterunHouseGrayManeKey` via `016617` (outside `01a6ff`) | — |
| `gray-pine-goods-family` | Key and rights | `013a76` `FalkreathGrayPineGoods` | `0c13a7` `FalkreathGrayPineGoodsKey` via `0aed4f` (outside `0aed50`) | — |
| `grosta-and-gralnach` | Rights only | `0161fe` `HeartwoodMill` | — | No verified family key on the official entrance pair. |
| `haelga-and-svana` | Rights only | `016bd4` `RiftenHaelgasBunkhouse` | — | The family operates the bunkhouse. Tenants share that premises faction while individually owned items and beds retain their owners. No verified family key on the official entrance pair. |
| `hilde-and-sven` | Key only | `01cb84` `RiverwoodSvensHouse` | `036a41` `RiverwoodSvensHouseKey` via `01cbaf` (outside `01cbb0`) | The same faction explicitly owns a double bed in unrelated Half-Moon Mill (REFR 0E575A). A rank would also grant that bed’s owner right. |
| `honey-hand` | Key and rights | `016bd9` `RiftenPawnedPrawn` | `0fdeb3` `RiftenPawnedPrawnKey` via `016c8e` (outside `04228d`) | — |
| `horgeir-and-olda` | Key and rights | `013a7a` `DragonBridgeHorgeirsHouse`, `013a7d` `DragonBridgeLumberCamp` | `0b8761` `DragonBridgeHorgeirsHouseKey` via `013f21` (outside `017755`), `0f49be` `DragonBridgeLumberCampKey` via `013e3e` (outside `017752`) | The existing owner faction covers both the house and lumber camp. |
| `idgrods-family` | Narrative | `0138cc` `MorthalHighmoonHall` | — | Highmoon Hall’s owner faction includes successive jarls and staff. It is an office and residence governed by succession. No verified family key on the official entrance pair. |
| `ienth` | Key and rights | `Dragonborn.esm:018277` `DLC2RRIenthFarm` | `Dragonborn.esm:018457` `DLC2RRIenthFarmKey` via `Dragonborn.esm:018296` (outside `Dragonborn.esm:018685`) | — |
| `igmund-and-raerek` | No verified property | — | — | Understone Keep is a political residence. No separate household verified. |
| `imedhnain-and-cosnach` | No verified property | — | — | Their trading-company connection does not establish a shared private household. |
| `katlas-farm-family` | Key and rights | `0161f7` `KatlasFarm` | `098b7d` `KatlasFarmKey` via `016462` (outside `01635c`) | — |
| `korir-and-thaena` | Narrative | `013812` `WinterholdKorirshouse` | — | The interior and key belong to Kraldar’s faction. Neither of the pack’s residents is a member of that faction. Excluded KEYM `09e28e` on REFR `0177ee`. |
| `largash` | No verified property | — | — | Clan and Gloombound Mine affiliations are settlement-wide. No dedicated family interior verified. |
| `law-giver` | Narrative | `016bd2` `RiftenMistveilKeep` | — | Keep owner faction covers the barracks and an explicit jail door. These are institutional rights. No verified family key on the official entrance pair. |
| `lemkils-family` | Key and rights | `013867` `RoriksteadLemkilsFarm` | `09e133` `RoriksteadLemkilsHouseKey` via `0177cd` (outside `0177cd`) | — |
| `llanith` | Rights only | `0161f3` `MerryfairFarm` | — | No verified family key on the official entrance pair. |
| `loreius` | Key and rights | `0161f4` `LoreiusFarmhouse` | `065651` `LoreiusFarmhouseKey` via `01649a` (outside `016365`) | — |
| `lortheim-and-jora` | No verified property | — | — | Temple of Talos uses the priest faction. No private interior verified. |
| `lylvieve` | Key and rights | `013a7e` `DragonBridgeFarm` | `0b8764` `DragonBridgeLylvieveHouseKey` via `013dd2` (outside `01775b`) | — |
| `maramal-and-dinya` | No verified property | — | — | Temple of Mara ownership is shared with other clergy. No private interior verified. |
| `mor-khazgur-clan` | Key only | `05b5dd` `MorKhazgurLaraksLonghouse` | `065669` `MorKhazgurLaraksLonghouseKey` via `05b682` (outside `05b18d`) | The owner faction controls the stronghold and mine. The verified longhouse and cellar key remains eligible. The longhouse key also operates the associated cellar trapdoor (06E373). |
| `morrard-and-onis` | Key and rights | `016a11` `SolitudeAngelinesAromatics` | `0c13c6` `SolitudeAngelinesAromaticsKey` via `016a68` (outside `037f24`) | — |
| `moth-and-ghorza` | No verified property | — | — | Keep and forge associations do not verify a shared private household. |
| `narzulbur-clan` | Narrative | `015238` `NarzulburMauhulakhsLonghouse` | — | The town faction grants access across the mine, basement and longhouse. No verified family key on the official entrance pair. |
| `nazeem-and-ahlam` | Narrative | `016204` `ChillfurrowFarm` | — | The farm is actor-owned by Wilmuth. Membership in another family’s business as lodgers does not grant their business. Chillfurrow’s CELL owner is Wilmuth (NPC_ 09CCD9). The official lock key is not a verified family key for this pair. Their Huntsman ranks identify lodgers in Elrindir’s business. |
| `oslaf-and-finna` | Key and rights | `Dragonborn.esm:018f47` `DLC2SVOslafsHouse` | `Dragonborn.esm:018f9f` `DLC2SVOslafsHouseKey` via `Dragonborn.esm:018f7a` (outside `Dragonborn.esm:019b58`) | — |
| `radiant-raiment-sisters` | Key and rights | `016a0f` `SolitudeRadiantRaiment` | `0c13f3` `SolitudeRadiantRaimentsKey` via `016a7a` (outside `037f26`) | — |
| `rock-chucker-and-crag-jumper` | Key and rights | `013a8c` `DarkwaterCrossingVernersHouse`, `01383a` `ShorsStoneSylgjasHouse` | `09c6fd` `DarkwaterCrossingVernersHouseKey` via `013b0a` (outside `076b48`), `0f18f9` `ShorsStoneSylgjaKey` via `017515` (outside `0177de`) | The parents own Verner’s house and their daughter Sylgja owns her separate home under a different property faction. |
| `rorlund-and-freir` | No verified property | — | — | Temple of the Divines is shared clergy property. No private interior verified. |
| `rustleif-and-seren` | Key and rights | `013a83` `DawnstarRustleifsHouse` | `09da39` `DawnstarRustleifsHouseKey` via `013d01` (outside `01774a`) | — |
| `sable-hilt` | Key and rights | `0165a0` `WhiterunStables` | `093b0f` `WhiterunStablesKey` via `016729` (outside `01a81e`) | — |
| `sadri` | Key and rights | `016782` `WindhelmSadrisUsedWares` | `09c86f` `WindhelmSadrisShopKey` via `01682e` (outside `016968`) | Revyn has rank 0 in the pawnshop owner faction. The Argonian Assemblage and Cruel-Sea household are outside the claim. |
| `salvius` | Key and rights | `0161ed` `SalviusFarmhouse` | `065661` `SalviusFarmhouseKey` via `01650a` (outside `016374`) | — |
| `san` | Key only | `016a08` `SolitudeEvetteSansHouse` | `0c13e4` `SolitudeEvetteSansHouseKey` via `016aea` (outside `037f45`) | The same faction owns Erikur’s unrelated entire dwelling in the official master. It cannot grant only the San interior. |
| `sarethi` | Rights only | `0161ec` `SarethiFarm` | — | No verified family key on the official entrance pair. |
| `shatter-shield` | Key and rights | `01677e` `WindhelmHouseofClanShatterShield`, `01e11e` `WindhelmClanShatterShieldOffice` | `09c86c` `WindhelmClanShatterShieldHouseKey` via `01686e` (outside `01695b`), `09c867` `WindhelmClanShatterShieldOfficeKey` via `01e186` (outside `0a17db`) | The owner faction covers the clan house and office. A single Hunting Bow in the Cruel-Sea interior is explicitly Shatter-Shield-owned (0D6585). That separate interior keeps its owner. |
| `shugurz` | No verified property | — | — | Mine and guard placements do not establish a family residence. |
| `silver-blood` | Key and rights | `016e00` `MarkarthTreasuryHouse` | `06566c` `MarkarthTreasuryHouseKey` via `079af2` (outside `07bdbe`) | Treasury House is a family business. Its property faction is distinct from Markarth’s keep, guard and crime factions. |
| `silver-blood-inn-family` | Rights only | `016dfe` `MarkarthSilverBloodInn` | — | Dawnguard INFO 015702 and 0156FF use GetInFaction on the dialogue subject in DLC1VQ03Hunter and DLC1VQ03Vampire. These are speaker checks. Ownership toggling does not assign a quest faction or change another speaker’s rank. No verified family key on the official entrance pair. |
| `skaggi-and-sosia` | Key only | `0198e0` `LeftHandMineSkaggisHouse` | `065663` `LeftHandMineSkaggisHouseKey` via `0199a3` (outside `01996b`) | The faction also owns two load doors in unrelated Blackreach cells 0EEC53 and 0EEC55. |
| `snow-shod` | Key and rights | `016bde` `RiftenHouseofClanSnowShod` | `0fdec0` `RiftenSnowShodHouseKey` via `016c3e` (outside `04227f`) | — |
| `solitude-stable-family` | Rights only | `070469` `SolitudeStables` | — | No verified family key on the official entrance pair. |
| `stone-fist` | No verified property | — | — | Candlehearth lodging and palace affiliation do not establish a private family home. |
| `stonehills-family` | Key and rights | `01382d` `StonehillsSorlisHouse` | `09e2a2` `StonehillsSorlisHouseKey` via `0177e7` (outside `0177e7`) | — |
| `tekla-and-narri` | No verified property | — | — | Different private employers and placements. No joint private dwelling verified. |
| `thonnirs-family` | Key and rights | `0138ca` `MorthalThonnirsHouse` | `09e299` `MorthalThonnirsHouseKey` via `0177bb` (outside `0177bb`) | — |
| `tormir-and-hrefna` | No verified property | — | — | Darkwater Crossing association without a verified distinct family interior. |
| `uraccen-and-uaile` | No verified property | — | — | Nepos's household faction includes Uaile. No shared private residence with Uraccen verified. |
| `uriel` | No verified property | — | — | Kynesgrove placements do not establish a distinct family interior. |
| `valentia` | Key and rights | `0165b1` `WhiterunCarlottaValentiasHouse` | `093b09` `WhiterunCarlottaValentiasKey` via `016627` (outside `01a6fc`) | — |
| `valerius` | Key and rights | `0133c9` `RiverwoodRiverwoodTrader` | `036a3f` `RiverwoodTraderKey` via `070e68` (outside `070e69`) | — |
| `vinius` | Rights only | `016a0e` `SolitudeWinkingSkeever`, `013a7c` `DragonBridgeFourShieldsTavern` | — | Faida, a listed Vinius family member, runs the Four Shields Tavern. The owner faction is distinct from its service faction. No verified family key on the official entrance pair. |
| `volkihar-family` | Narrative | `Dawnguard.esm:000803` `DLC1VampireCastleGuildhall` | — | Dawnguard castle access is quest-controlled. The checked hall has no domestic owner faction or entrance key. |
| `windhelm-stable-family` | Key and rights | `016774` `WindhelmStables` | `09c870` `WindhelmStablesKey` via `0e2c72` (outside `0e2be3`) | — |
| `windpeak-inn-family` | Rights only | `013a7f` `DawnstarWindpeakInn` | — | Vendor data is part of the inn faction. The official raw vendor flag is clear. No verified family key on the official entrance pair. |

## Approved ownership witnesses and cells

An explicit persistent witness is listed where one helped document ownership. Loaded eligibility checks the approved interior CELL owner for every property and the faction’s owner, crime and reviewed vendor flags. Replacing a witness alone can therefore preserve compatibility. Ownership of another loaded faction or an incompatible faction flag prevents a new claim.

| Pack file stem | Official owner FACT and flags | Official owned CELL | Official REFR or CELL evidence | Listed official NPC_ membership | Local profile comparison |
| --- | --- | --- | --- | --- | --- |
| `addvar-and-greta` | `0c13c1` `SolitudeAddvarsHouseFaction` `0x8000` | `016a0d` | `016a9a` `SHouseDoor02` | `Svari` `0132a9` at 0, `Greta` `013283` at 0, `Addvar` `013255` at 0 | Checked cells and flags agree |
| `addvild-and-leonara` | `06bdc9` `SnowShodFarmHouseFaction` `0x8000` | `0161ea` | `01652c` `RiftenDoorLoad01` | `LeonaraArius` `037e04` at 0, `Addvild` `019dc7` at 0 | Checked cells and flags agree |
| `ainethachs-family` | `0f13d9` `KarthwastenAinethachHouse` `0x8000` | `0139d1` | `0e3472` `CommonBedDouble01` | `Ainethach` `013b69` at 0 | Checked cells and flags agree |
| `alor` | `Dragonborn.esm:0184bd` `DLC2RRAlorHouseFaction` `0x8000` | `Dragonborn.esm:017ebf` | `Dragonborn.esm:017f29` `RedoranLDoor01` | `DLC2RRDreylaAlor` `Dragonborn.esm:018294` at 0, `DLC2RRFethisAlor` `Dragonborn.esm:018292` at 0 | Checked cells and flags agree |
| `alvor-and-sigrid` | `035d3f` `RiverwoodAlvorsHouseFaction` `0x8000` | `0133c8` | `0133fb` `FarmhouseLDoor01` | `Dorthe` `013477` at 0, `Sigrid` `013476` at 0, `Alvor` `013475` at 0 | Checked cells and flags agree |
| `amren-and-saffir` | `093b15` `WhiterunAmrensHouseFaction` `0x8000` | `0165ab` | `016687` `WRShackDoor01` | `Amren` `013baa` at 0, `Braith` `013ba9` at 0, `Saffir` `013b98` at 0 | Checked cells and flags agree |
| `anoriath-and-elrindir` | `0cd069` `WhiterunDrunkenHuntsmanFaction` `0x8000` | `0165b7` | `0165c7` `WRDragonDoor01` | `Elrindir` `013b9e` at 0, `Anoriath` `013b97` at 0 | Checked cells and flags agree |
| `atheron` | `045f5d` `WindhelmAtheronFamilyFaction` `0x8000` | `016781` | `01683e` `WHgrayquarterdoor01` | `AvalAtheron` `014140` at 0, `FarylAtheron` `014131` at 0, `SuvarisAtheron` `014122` at 0 | Checked cells and flags agree |
| `avenicci-and-war-bear` | `093b22` `WhiterunWarmaidensFaction` `0x8000` | `01db4e` | `01db63` `WRDragonDoor01` | `AdrianneAvenicci` `013bb9` at 0, `Ulfberth` `013b9f` at 0 | Checked cells and flags agree |
| `battle-born` | `093b1b` `WhiterunHouseBattleBornFaction` `0x8000` | `0165af` | `016647` `WRDragonDoor01` | `OlfridBattleBorn` `013bb4` at 0, `BergritteBattleBorn` `013bb3` at 0, `IdolafBattleBorn` `013bb2` at 0, `JonBattleBorn` `013bb1` at 0, `AlfhildBattleBorn` `013bb0` at 0, `LarsBattleBorn` `013baf` at 0 | Checked cells and flags agree |
| `beirand-and-sayma` | `0c13ca` `SolitudeBitsAndPiecesFaction` `0x8000` | `016a10` | `016a78` `SHouseDoor01` | `Sayma` `01329a` at 0, `Kayd` `013292` at 0, `Beirand` `013261` at 0 | Checked cells and flags agree |
| `beirand-and-sayma` | `0c13cd` `SolitudeBlacksmithFaction` `0x8000` | `037ee0` | `037f3a` `SHouseDoor01` | `Beirand` `013261` at 0 | Checked cells and flags agree |
| `birna-and-ranmir` | `09e28d` `WinterholdRanmirsHouseFaction` `0x8000` | `013813` | CELL owner | `Birna` `01c187` at 0, `Ranmir` `01c186` at 0 | Checked cells and flags agree |
| `black-briar` | `0a2512` `RiftenBlackBriarHouseFaction` `0x8000` | `016bd8` | `104ba8` `RiftenDoorLoad01` | `Maven` `01336a` at 0, `Ingun` `013364` at 0, `Hemming` `013362` at 0 | Checked cells and flags agree |
| `black-briar` | `016c2f` `RiftenBlackBriarMeaderyFaction` `0x8000` | `016bdc` | `04228c` `RiftenDoorLoad01` | `Hemming` `013362` at 0 | Checked cells and flags agree |
| `bolli-and-nivenor` | `0a2516` `RiftenBolliHouseFaction` `0x8000` | `016bd6` | `016cbe` `RiftenDoorLoad01` | `Nivenor` `01336f` at 0, `Bolli` `01334e` at 0 | Checked cells and flags agree |
| `bolli-and-nivenor` | `016c30` `RiftenFisheryFaction` `0x8000` | `016bdb` | `016c6e` `RiftenDoorLoad01` | `Nivenor` `01336f` at 0, `Bolli` `01334e` at 0 | Checked cells and flags agree |
| `braidwood-inn-family` | `089977` `KynesgroveBraidwoodInnkeeperFaction` `0x8000` | `013907` | CELL owner | `Kjeld` `013663` at 0, `Iddra` `013662` at 0, `KjeldtheYounger` `013661` at 0 | Checked cells and flags agree |
| `caerellius-and-velothi` | `Dragonborn.esm:018424` `DLC2RRCresciusCaerelliusHouseFaction` `0x8000` | `Dragonborn.esm:017ec2` | `Dragonborn.esm:017f0b` `DLC2RRDoorLoad01` | `DLC2RRAphiaVelothi` `Dragonborn.esm:01827c` at 0, `DLC2RRCresciusCaerellius` `Dragonborn.esm:018278` at 0 | Checked cells and flags agree |
| `corpselight-farm-family` | `0c1393` `FalkreathCorpselightFarmFaction` `0x8000` | `013a72` | `0141f5` `FarmhouseLDoor01` | `IndaraCaerellia` `01364f` at 0, `Mathies` `01364e` at 0 | Checked cells and flags agree |
| `cruel-sea` | `045f62` `WindhelmCruelSeaFaction` `0x8000` | `01677d` | `01688c` `WHDoor01` | `Torsten` `014136` at 0, `Grimvar` `014133` at 0, `Hillevi` `01411f` at 0 | Checked cells and flags agree |
| `daighre-and-erith` | `065666` `LeftHandDaighresHouseFaction` `0x8000` | `0198de` | `019994` `DweDoorSmall01Load` | `Erith` `0133ab` at 0, `Daighre` `013391` at 0 | Checked cells and flags agree |
| `dengeirs-family` | `0c1397` `FalkreathDengeirsHallFaction` `0x8000` | `013a78` | `014072` `FarmhouseLDoor01` | `Thadgeir` `04e5e9` at 0, `Dengeir` `01365a` at 0 | Checked cells and flags agree |
| `deor-and-yrsa` | `Dragonborn.esm:018fa6` `DLC2SVDeorWoodcuttersHouseFaction` `0x8000` | `Dragonborn.esm:018f45` | CELL owner | `DLC2SVYrsa` `Dragonborn.esm:018fb9` at 0, `DLC2SVDeor` `Dragonborn.esm:018fa5` at 0 | Checked cells and flags agree |
| `edla-and-nikulas` | `Dragonborn.esm:018fbc` `DLC2SVEdlasHouseFaction` `0x8000` | `Dragonborn.esm:018f4a` | CELL owner | `DLC2SVNikulas` `Dragonborn.esm:018fc1` at 0, `DLC2SVEdla` `Dragonborn.esm:018fbd` at 0 | Checked cells and flags agree |
| `elgrim-and-hafjorg` | `0a2518` `RiftenElgrimsElixirsFaction` `0x8000` | `016bce` | `016d3e` `RiftenRWDoorLoad01` | `Hafjorg` `013360` at 0, `Elgrim` `013357` at 0 | Checked cells and flags agree |
| `endon-and-kerah` | `065671` `MarkarthEndonsHouseFaction` `0x8000` | `016dfd` | `07609c` `DweDoorSmall01Load` | `Kerah` `0133a2` at 0, `Endon` `013395` at 0, `Adara` `013385` at 0 | Checked cells and flags agree |
| `enmon-and-mena` | `06565d` `KarthwastenEnmonsHouseFaction` `0x8000` | `0139d2` | `0170cb` `FarmhouseLDoor01` | `Mena` `013b6d` at 0, `Enmon` `013b6c` at 0 | Checked cells and flags agree |
| `eydis-and-skuli` | `0695c6` `OldHroldanHangedManInnFaction` `0x8000` | `0138be` | `017490` `FarmhouseLDoor01` | `Skuli` `013b78` at 0, `Eydis` `013b77` at 0 | Checked cells and flags agree |
| `falion-and-jonna` | `09e295` `MorthalFalionsHouseFaction` `0x8000` | `0138d0` | `0dfd5e` `CommonBedChild01R` | `Falion` `0135e9` at 0 | Checked cells and flags agree |
| `fellstar-farm-family` | `084409` `IvarsteadFellstarFarmFaction` `0x8000` | `013a48` | `01709b` `FarmhouseLDoor01` | `Fastred` `0136bf` at 0, `Boti` `0136be` at 0, `Jofthor` `0136bd` at 0 | Checked cells and flags agree |
| `fire-tamer` | `0a2514` `RiftenTheScorchedHammerFaction` `0x8000` | `053081` | `053087` `RiftenDoorLoad01` | `Asbjorn` `019df2` at 0, `Balimund` `01334c` at 0 | Checked cells and flags agree |
| `frostfruit-inn-family` | `09f252` `ServicesRoriksteadMralkiFaction` `0xC000` | `013870` | CELL owner | `Mralki` `0136b6` at 0 | Checked cells and flags agree |
| `frozen-hearth-family` | `0cd698` `WinterholdFrozenHearthFaction` `0x8000` | `013814`, `05d01d` | `01759f` `CommonBed01R` | `Eirid` `01c185` at 0, `Haran` `01c184` at 0, `Dagur` `01c183` at 0 | Checked cells and flags agree |
| `gerdur-and-hod` | `035d41` `RiverwoodGerdursHouseFaction` `0x8000` | `0133c7` | `013407` `FarmhouseLDoor01` | `Frodnar` `01347e` at 0, `Hod` `01347d` at 0, `Gerdur` `01347c` at 0 | Checked cells and flags agree |
| `gray-mane` | `093b1c` `WhiterunHouseGrayManeFaction` `0x8000` | `0165b2` | `016617` `WRDragonDoor01` | `ThoraldGrayMane` `01c241` at 0, `EorlundGrayMane` `013b9d` at 0, `FraliaGrayMane` `013b9c` at 0, `OlfinaGrayMane` `013b9b` at 0, `AvulsteinGrayMane` `013b9a` at 0 | Checked cells and flags agree |
| `gray-pine-goods-family` | `0c1399` `FalkreathGrayPineGoodsFaction` `0x8000` | `013a76` | `0aed4f` `FarmhouseLDoor01` | `Solaf` `013652` at 0, `Bolund` `013651` at 0 | Checked cells and flags agree |
| `grosta-and-gralnach` | `06bbb1` `HeartwoodMillHouseFaction` `0x8000` | `0161fe` | `016402` `RiftenDoorLoad01` | `Gralnach` `019c01` at 0, `Grosta` `019c00` at 0 | Checked cells and flags agree |
| `haelga-and-svana` | `0a2519` `RiftenHaelgasBunkhouseFaction` `0x8000` | `016bd4` | `016cde` `RiftenDoorLoad01` | `Svana` `01337c` at 0, `Haelga` `01335f` at 0 | Checked cells and flags agree |
| `honey-hand` | `0a2521` `RiftenPawnedPrawnFaction` `0x8000` | `016bd9` | `016c8e` `RiftenDoorLoad01` | `Drifa` `013354` at 0, `Bersi` `01334d` at 0 | Checked cells and flags agree |
| `horgeir-and-olda` | `0b875f` `DragonBridgeHorgeirHouse` `0x8000` | `013a7a`, `013a7d` | `013f21` `DragonBridgeHorgeirsHouseDoor` | `Lodvar` `019a22` at 0, `Olda` `019a20` at 0, `Horgeir` `019a1d` at 0 | Checked cells and flags agree |
| `ienth` | `Dragonborn.esm:018426` `DLC2RRIenthFarmFaction` `0x8000` | `Dragonborn.esm:018277` | `Dragonborn.esm:018296` `RedoranLDoor01` | `DLC2RRMiloreIenth` `Dragonborn.esm:0182a1` at 0, `DLC2RRGarynIenth` `Dragonborn.esm:01829f` at 0 | Checked cells and flags agree |
| `katlas-farm-family` | `1020a2` `SolitudeKatlasFarmFaction` `0x8000` | `0161f7` | `016462` `SHouseDoor02` | `Snilling` `0132a6` at 0, `Knud` `013294` at 0, `Katla` `013290` at 0 | Checked cells and flags agree |
| `lemkils-family` | `09e135` `RoriksteadLemkilsFarmFaction` `0x8000` | `013867` | CELL owner | `Sissel` `0136ba` at 0, `Britte` `0136b9` at 0, `Lemkil` `0136b8` at 0 | Checked cells and flags agree |
| `llanith` | `06bbb3` `MerryfairFarmHouseFaction` `0x8000` | `0161f3` | `0164aa` `RiftenDoorLoad01` | `SyndaLlanith` `0bb2c0` at 0, `Dravin` `013353` at 0 | Checked cells and flags agree |
| `loreius` | `0284b8` `TownLoreiusFarmFaction` `0x8000` | `0161f4` | `01649a` `FarmhouseLDoor01` | `Curwe` `01a6b3` at 0, `VantusLoreius` `01a6b1` at 0 | Checked cells and flags agree |
| `lylvieve` | `0b8763` `DragonBridgeLylvieveHouseFaction` `0x8000` | `013a7e` | `013dd2` `DragonBridgeLylvieveHouseDoor` | `JulienneLylvieve` `026f0f` at 0, `MichelLylvieve` `019a2e` at 0, `ClintonLylvieve` `019a2c` at 0, `AzzadaLylvieve` `019a2a` at 0 | Checked cells and flags agree |
| `morrard-and-onis` | `0c13c4` `SolitudeAngelinesAromaticsFaction` `0x8000` | `016a11` | `016a68` `SHouseDoor01` | `VivienneOnis` `0132ae` at 0, `AngelineMorrard` `013260` at 0 | Checked cells and flags agree |
| `oslaf-and-finna` | `Dragonborn.esm:018f9b` `DLC2SVOslafsHouseFaction` `0x8000` | `Dragonborn.esm:018f47` | `Dragonborn.esm:018f79` `DLC2SVOslafFinnaBed` | `DLC2SVFinna` `Dragonborn.esm:018f9c` at 0, `DLC2SVOslaf` `Dragonborn.esm:018f99` at 0 | Checked cells and flags agree |
| `radiant-raiment-sisters` | `0c13f1` `SolitudeRadiantRaimentsFaction` `0x8000` | `016a0f` | `016a7a` `SHouseDoor01` | `Taarie` `0132ab` at 0, `Endarie` `01326f` at 0 | Checked cells and flags agree |
| `rock-chucker-and-crag-jumper` | `09c6f1` `DarkwaterCrossingVernersHouseFaction` `0x8000` | `013a8c` | `013b0a` `FarmhouseLDoor01` | `Annekke` `013666` at 0, `Verner` `013665` at 0 | Checked cells and flags agree |
| `rock-chucker-and-crag-jumper` | `0f18f8` `ShorsStoneSylgjaFaction` `0x8000` | `01383a` | `017515` `FarmhouseLDoor01` | `Sylgja` `0c3a3f` at 0 | Checked cells and flags agree |
| `rustleif-and-seren` | `09da3c` `DawnstarRustleifsHouseFaction` `0x8000` | `013a83` | `013d01` `FarmhouseLDoor01` | `Seren` `01361f` at 0, `Rustleif` `01361e` at 0 | Checked cells and flags agree |
| `sable-hilt` | `093b1f` `WhiterunStablesFaction` `0x8000` | `0165a0` | `016729` `WRShackDoor01` | `Jervar` `01a69d` at 0, `SkulvarSableHilt` `013bb7` at 0 | Checked cells and flags agree |
| `sadri` | `045f64` `WindhelmPawnshopOwnerFaction` `0x8000` | `016782` | `01682e` `WHgrayquarterdoor01` | `RevynSadri` `01413a` at 0 | Checked cells and flags agree |
| `salvius` | `0284b4` `TownSalviusFarmFaction` `0x8000` | `0161ed` | `01650a` `DweDoorSmall01Load` | `Vigdis` `0133bf` at 0, `Rogatus` `0133b5` at 0 | Checked cells and flags agree |
| `sarethi` | `06bbc4` `SarethiFarmHouseFaction` `0x8000` | `0161ec` | `01650c` `RiftenDoorLoad01` | `AduriSarethi` `019bff` at 0, `AvrusaSarethi` `019bfe` at 0 | Checked cells and flags agree |
| `shatter-shield` | `045f5f` `WindhelmShatterShieldFaction` `0x8000` | `01677e`, `01e11e` | `01686e` `WHDoor01` | `Torbjorn` `01413f` at 0, `Nilsine` `01412c` at 0, `Tova` `014125` at 0 | Checked cells and flags agree |
| `silver-blood` | `06566b` `MarkarthTreasuryHouseFaction` `0x8000` | `016e00` | `079af2` `DweDoorSmall01Load` | `Thongvor` `0133bb` at 0, `Thonar` `0133ba` at 0, `Betrid` `013388` at 0 | Checked cells and flags agree |
| `silver-blood-inn-family` | `06566f` `MarkarthSilverBloodInnFaction` `0x8000` | `016dfe` | `0793a4` `DweDoorLarge01Load` | `Kleppr` `0133a3` at 0, `Hroki` `01339e` at 0, `Hreinn` `01339d` at 0, `Frabbi` `013398` at 0 | Checked cells and flags agree |
| `snow-shod` | `0a251c` `RiftenSnowShodHouseFaction` `0x8000` | `016bde` | `016c3e` `RiftenDoorLoad01` | `Vulwulf` `013381` at 0, `Nura` `013372` at 0, `Asgeir` `01334b` at 0 | Checked cells and flags agree |
| `solitude-stable-family` | `0c13f7` `SolitudeStablesFaction` `0x8000` | `070469` | `070bd3` `SHouseDoor02` | `Horm` `013288` at 0, `Geimund` `01327d` at 0, `Fridrika` `013278` at 0 | Checked cells and flags agree |
| `stonehills-family` | `09e29c` `StonehillsSorlisHouseFaction` `0x8000` | `01382d` | CELL owner | `Sirgar` `013607` at 0, `Sorli` `013606` at 0, `Pactur` `013605` at 0 | Checked cells and flags agree |
| `thonnirs-family` | `09e297` `MorthalThonnirsHouseFaction` `0x8000` | `0138ca` | CELL owner | `Thonnir` `0135f2` at 0, `Virkmund` `0135f1` at 0 | Checked cells and flags agree |
| `valentia` | `093b19` `WhiterunCarlottaValentiasHouseFaction` `0x8000` | `0165b1` | `016627` `WRDragonDoor01` | `MilaValentia` `013bad` at 0, `CarlottaValentia` `013b99` at 0 | Checked cells and flags agree |
| `valerius` | `035d42` `RiverwoodRiverwoodTraderFaction` `0x8000` | `0133c9` | `070e68` `FarmhouseLDoor01` | `CamillaValerius` `01347b` at 0, `LucanValerius` `01347a` at 0 | Checked cells and flags agree |
| `vinius` | `0c1403` `SolitudeWinkingSkeeverFaction` `0x8000` | `016a0e` | CELL owner | `SorexVinius` `0132a7` at 0, `MinetteVinius` `01329b` at 0, `CorpulusVinius` `013266` at 0 | Checked cells and flags agree |
| `vinius` | `0f49bc` `DragonBridgeFourShieldsInnFaction` `0x8000` | `013a7c` | `013e41` `PlayerBedDragonBridgeFourShieldsTavern` | `Faida` `019a28` at 0 | Checked cells and flags agree |
| `windhelm-stable-family` | `047cb3` `WindhelmStablesFaction` `0x8000` | `016774` | `0e2c72` `WHDoor01` | `Ulundil` `014141` at 0, `Arivanya` `014127` at 0 | Checked cells and flags agree |
| `windpeak-inn-family` | `09da2c` `DawnstarWindpeakInnFaction` `0x8000` | `013a7f` | `013d41` `FarmhouseDoor01` | `Thoring` `013621` at 0, `Karita` `01361a` at 0 | Checked cells and flags agree |

## Modded key observations

- `ainethachs-family` · `06565c` `KarthwastenHallKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.
- `birna-and-ranmir` · `09e28f` `WinterholdRanmirsHouseKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.
- `enmon-and-mena` · `06565e` `KarthwastenEnmonsHouseKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.
- `fellstar-farm-family` · `106e23` `IvarsteadFellstarFarmKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.
- `rock-chucker-and-crag-jumper` · `09c6fd` `DarkwaterCrossingVernersHouseKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.
- `rock-chucker-and-crag-jumper` · `0f18f9` `ShorsStoneSylgjaKey` was verified in the official records. The development profile changed the recorded entrance pair or its lock.

An approved official key can still be requested when the loaded entrance is unverified. The journal warns about door compatibility and continues to show receipt if the player already has the key. Requests use the reviewed key identities. The journal checks the keyed reference and the enabled counterpart from the official pair. The check does not follow a replacement teleport link.

The Lylvieve exterior `01775b` leads to interior `013dd2`. The same interior reference carries the explicit owner and house key in both record sets. The inspected profile preserves the faction-owned double bed `0e5350`.

See [Family rights](HOUSEHOLD_RIGHTS.md) for the combined disposable-save playtest.
