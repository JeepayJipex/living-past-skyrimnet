# The Family Register record coverage

The register uses Skyrim SE 1.6.1170 official records. The survey reads Skyrim.esm, Update.esm, Dawnguard.esm, HearthFires.esm and Dragonborn.esm in that order. From the repository root, run the following command against the local game data. The optional selector accepts an editor ID or a qualified ID pattern.

    node scripts/survey-family-records.mjs "PATH/TO/Skyrim Special Edition/Data" > survey.json

The survey returned 673 winning non-deleted RELA records, 6362 winning NPC_ and 12860 winning ACHR. It normalized identities through each file’s masters before choosing winners. English display names were resolved against official STRINGS tables in Skyrim - Interface.bsa. Family associations were reviewed alongside named actors, original placement cells and compatible quest context. LCTN parent records place Mor Khazgur in the Reach and Loreius Farm in the Pale. A fixed named reference can be a valid identity without the Persistent flag. Availability in a specific save still depends on the actor and winning overrides.

| Region | Official packs | Localities represented |
| --- | ---: | --- |
| Eastmarch | 13 | Darkwater Crossing, Gloombound Mine, Kynesgrove, Narzulbur, Windhelm, Windhelm Stables |
| Falkreath | 5 | Falkreath, Falkreath Sanctuary |
| Forgotten Vale | 1 | Forgotten Vale |
| Haafingar | 13 | Castle Volkihar, Dragon Bridge, Katla's Farm, Solitude, Solitude Stables |
| Hjaalmarch | 4 | Morthal, Stonehills |
| Pale | 4 | Dawnstar, Loreius Farm |
| Reach | 19 | Dushnikh Yal, Karthwasten, Left Hand Mine, Markarth, Mor Khazgur, Old Hroldan, Salvius Farm |
| Rift | 14 | Heartwood Mill, Ivarstead, Merryfair Farm, Riften, Sarethi Farm, Snow-Shod Farm |
| Solstheim | 8 | Raven Rock, Skaal Village, Thirsk |
| Whiterun | 15 | Riverwood, Rorikstead, Whiterun, Whiterun Stables |
| Winterhold | 3 | Winterhold |

The package ships 99 official entries. The Hearthfire homestead holds are Falkreath, Hjaalmarch and the Pale. HearthFires.esm contributes three housecarl-to-player RELA records and adoption and homestead mechanics. Those household relationships depend on the player’s quest and household state. Dawnguard has no typed family RELA in this scan. Its two packs use established quest relationships and qualified DLC records. Solstheim’s packs are Dragonborn origins.

## Family evidence

A qualified hexadecimal ID is shown as owning plugin and local record ID. The arrow connects NPC_ base to ACHR placed reference. The installed packs encode the same numbers in decimal. Existing Battle-Born and Gray-Mane members and IDs remain in place. Gray-Mane’s existing Thorald reference is quest-gated and preserved for compatibility.

| Family | Source | Member bases and references |
| --- | --- | --- |
| Addvar and Greta | Skyrim.esm:01f705, Skyrim.esm:01f701, Skyrim.esm:01f700 | Greta Skyrim.esm:013283 → Skyrim.esm:01a637<br>Svari Skyrim.esm:0132a9 → Skyrim.esm:01a636<br>Addvar Skyrim.esm:013255 → Skyrim.esm:0198d4 |
| Addvild and Leonara | Skyrim.esm:037e05 | Addvild Skyrim.esm:019dc7 → Skyrim.esm:019e01<br>Leonara Arius Skyrim.esm:037e04 → Skyrim.esm:037e06 |
| Ainethach's Family | Skyrim.esm:01e815, Skyrim.esm:01e814, Skyrim.esm:01e813 | Ainethach Skyrim.esm:013b69 → Skyrim.esm:019931<br>Rondach Skyrim.esm:0133b6 → Skyrim.esm:01990b<br>Voada Skyrim.esm:0133c0 → Skyrim.esm:01990c |
| Alor | Dragonborn.esm:0184a0 | Fethis Alor Dragonborn.esm:018292 → Dragonborn.esm:018293<br>Dreyla Alor Dragonborn.esm:018294 → Dragonborn.esm:018295 |
| Alvor and Sigrid | Skyrim.esm:0f25de, Skyrim.esm:0f25dd, Skyrim.esm:02bfa1, Skyrim.esm:0142cc, Skyrim.esm:0142cb, Skyrim.esm:0142c9 | Dorthe Skyrim.esm:013477 → Skyrim.esm:013484<br>Hadvar Skyrim.esm:02bf9f → Skyrim.esm:02bfa2<br>Sigrid Skyrim.esm:013476 → Skyrim.esm:013483<br>Alvor Skyrim.esm:013475 → Skyrim.esm:013482 |
| Amren and Saffir | Skyrim.esm:01ee3b, Skyrim.esm:01ee39, Skyrim.esm:01ee38 | Amren Skyrim.esm:013baa → Skyrim.esm:01a66a<br>Braith Skyrim.esm:013ba9 → Skyrim.esm:01a66b<br>Saffir Skyrim.esm:013b98 → Skyrim.esm:01a66c |
| Anoriath and Elrindir | Skyrim.esm:01ee24 | Anoriath Skyrim.esm:013b97 → Skyrim.esm:01a680<br>Elrindir Skyrim.esm:013b9e → Skyrim.esm:01a681 |
| Arano | Dragonborn.esm:01849c | Adril Arano Dragonborn.esm:018280 → Dragonborn.esm:018281<br>Cindiri Arano Dragonborn.esm:018282 → Dragonborn.esm:018283 |
| Astrid and Arnbjorn | Skyrim.esm:034436 | Astrid Skyrim.esm:01bdb4 → Skyrim.esm:01bde8<br>Arnbjorn Skyrim.esm:01bdb0 → Skyrim.esm:01bde7 |
| Atheron | Skyrim.esm:01e969, Skyrim.esm:01e944, Skyrim.esm:01e943 | Aval Atheron Skyrim.esm:014140 → Skyrim.esm:01b124<br>Faryl Atheron Skyrim.esm:014131 → Skyrim.esm:01b125<br>Suvaris Atheron Skyrim.esm:014122 → Skyrim.esm:01b126 |
| Avenicci and War-Bear | Skyrim.esm:0d1983, Skyrim.esm:01ee4d | Adrianne Avenicci Skyrim.esm:013bb9 → Skyrim.esm:01a67c<br>Ulfberth War-Bear Skyrim.esm:013b9f → Skyrim.esm:0d15b0<br>Proventus Avenicci Skyrim.esm:013bba → Skyrim.esm:01a67d |
| Battle-Born | Skyrim.esm:01ee46, Skyrim.esm:01ee45, Skyrim.esm:01ee44, Skyrim.esm:01ee43, Skyrim.esm:01ee42, Skyrim.esm:01ee41, Skyrim.esm:01ee40, Skyrim.esm:01ee3f, Skyrim.esm:01ee3e, Skyrim.esm:01ee3d | Olfrid Battle-Born Skyrim.esm:013bb4 → Skyrim.esm:01a687<br>Bergritte Battle-Born Skyrim.esm:013bb3 → Skyrim.esm:01a688<br>Idolaf Battle-Born Skyrim.esm:013bb2 → Skyrim.esm:01a689<br>Jon Battle-Born Skyrim.esm:013bb1 → Skyrim.esm:01a68a<br>Alfhild Battle-Born Skyrim.esm:013bb0 → Skyrim.esm:01a68b<br>Lars Battle-Born Skyrim.esm:013baf → Skyrim.esm:01a68c |
| Beirand and Sayma | Skyrim.esm:01f6e8, Skyrim.esm:01f6e7, Skyrim.esm:01f6e6 | Beirand Skyrim.esm:013261 → Skyrim.esm:0198d8<br>Kayd Skyrim.esm:013292 → Skyrim.esm:0198ca<br>Sayma Skyrim.esm:01329a → Skyrim.esm:0198c9 |
| Beitild and Leigelf | Skyrim.esm:01edf9 | Beitild Skyrim.esm:013612 → Skyrim.esm:01a6b6<br>Leigelf Skyrim.esm:01361b → Skyrim.esm:01a6bd |
| Birna and Ranmir | Skyrim.esm:01e7e1 | Birna Skyrim.esm:01c187 → Skyrim.esm:01c18c<br>Ranmir Skyrim.esm:01c186 → Skyrim.esm:01c18b |
| Black-Briar | Skyrim.esm:01ecbb, Skyrim.esm:01ecba, Skyrim.esm:01ecb9, Skyrim.esm:01ecb8, Skyrim.esm:01ecb7, Skyrim.esm:01ecb6 | Ingun Black-Briar Skyrim.esm:013364 → Skyrim.esm:019dd4<br>Sibbi Black-Briar Skyrim.esm:01337b → Skyrim.esm:019dd3<br>Hemming Black-Briar Skyrim.esm:013362 → Skyrim.esm:019dd2<br>Maven Black-Briar Skyrim.esm:01336a → Skyrim.esm:019dd1 |
| Bolli and Nivenor | Skyrim.esm:01ecbd | Bolli Skyrim.esm:01334e → Skyrim.esm:019dd7<br>Nivenor Skyrim.esm:01336f → Skyrim.esm:019dd8 |
| Bothela and Odvan | Skyrim.esm:01e804 | Bothela Skyrim.esm:01338b → Skyrim.esm:0198f7<br>Odvan Skyrim.esm:0133ac → Skyrim.esm:019913 |
| Braidwood Inn Family | Skyrim.esm:01e979, Skyrim.esm:01e978 | Kjeld Skyrim.esm:013663 → Skyrim.esm:01b086<br>Kjeld the Younger Skyrim.esm:013661 → Skyrim.esm:01b087<br>Iddra Skyrim.esm:013662 → Skyrim.esm:01b085 |
| Bujold's Family | Dragonborn.esm:01a530, Dragonborn.esm:01a517 | Bujold the Intrepid Dragonborn.esm:01a511 → Dragonborn.esm:01a512<br>Hilund Dragonborn.esm:01a515 → Dragonborn.esm:01a516<br>Kuvar Dragonborn.esm:01a518 → Dragonborn.esm:01a519 |
| Caerellius and Velothi | Dragonborn.esm:0184a1 | Crescius Caerellius Dragonborn.esm:018278 → Dragonborn.esm:01827b<br>Aphia Velothi Dragonborn.esm:01827c → Dragonborn.esm:01827d |
| Calcelmo and Aicantar | Skyrim.esm:01e812 | Calcelmo Skyrim.esm:01338e → Skyrim.esm:019908<br>Aicantar Skyrim.esm:01402e → Skyrim.esm:019909 |
| Corpselight Farm Family | Skyrim.esm:01f794 | Indara Caerellia Skyrim.esm:01364f → Skyrim.esm:019819<br>Mathies Skyrim.esm:01364e → Skyrim.esm:01981a |
| Cruel-Sea | Skyrim.esm:03a96f, Skyrim.esm:01e962, Skyrim.esm:01e961 | Torsten Cruel-Sea Skyrim.esm:014136 → Skyrim.esm:01b130<br>Hillevi Cruel-Sea Skyrim.esm:01411f → Skyrim.esm:01b12e<br>Grimvar Cruel-Sea Skyrim.esm:014133 → Skyrim.esm:01b12d |
| Daighre and Erith | Skyrim.esm:01e826 | Daighre Skyrim.esm:013391 → Skyrim.esm:0199b3<br>Erith Skyrim.esm:0133ab → Skyrim.esm:0199b4 |
| Dengeir's Family | Skyrim.esm:04f7df, Skyrim.esm:04f7de, Skyrim.esm:01f776 | Thadgeir Skyrim.esm:04e5e9 → Skyrim.esm:04e5ea<br>Siddgeir Skyrim.esm:013653 → Skyrim.esm:019822<br>Dengeir of Stuhn Skyrim.esm:01365a → Skyrim.esm:01981b |
| Deor and Yrsa | Dragonborn.esm:018fba | Deor Woodcutter Dragonborn.esm:018fa5 → Dragonborn.esm:018fa8<br>Yrsa Dragonborn.esm:018fb9 → Dragonborn.esm:018fbe |
| Dragonsreach Family | Skyrim.esm:01ee4b, Skyrim.esm:01ee4a. Children also identified in Dragonsreach dialogue. The RELA labels are not used to assign their parental roles. | Balgruuf the Greater Skyrim.esm:013bbd → Skyrim.esm:01a677<br>Nelkir Skyrim.esm:01434d → Skyrim.esm:01a67b<br>Hrongar Skyrim.esm:013bbc → Skyrim.esm:01a678<br>Frothar Skyrim.esm:01434c → Skyrim.esm:01a679<br>Dagny Skyrim.esm:01434b → Skyrim.esm:01a67a |
| Dushnikh Yal Clan | Skyrim.esm:0c7b16, Skyrim.esm:01e920, Skyrim.esm:01e91f, Skyrim.esm:01e91e, Skyrim.esm:01e91d, Skyrim.esm:01e91c, Skyrim.esm:01e91b, Skyrim.esm:01e91a, Skyrim.esm:01e919, Skyrim.esm:01e918, Skyrim.esm:01e916, Skyrim.esm:01e915, Skyrim.esm:01e914, Skyrim.esm:01e913, Skyrim.esm:01e912, Skyrim.esm:01e911, Skyrim.esm:01e910, Skyrim.esm:01e90f, Skyrim.esm:01e90e, Skyrim.esm:01e90d, Skyrim.esm:01e90c, Skyrim.esm:01e909, Skyrim.esm:01e908, Skyrim.esm:01e907, Skyrim.esm:01e906, Skyrim.esm:01e905, Skyrim.esm:01e904, Skyrim.esm:01e903, Skyrim.esm:01e902, Skyrim.esm:01e901, Skyrim.esm:01e900, Skyrim.esm:01e8ff | Gharol Skyrim.esm:013b7c → Skyrim.esm:01992b<br>Lash gra-Dushnikh Skyrim.esm:013b6e → Skyrim.esm:019932<br>Ghorbash the Iron Hand Skyrim.esm:013b81 → Skyrim.esm:019930<br>Nagrub Skyrim.esm:013b7f → Skyrim.esm:01992e<br>Umurn Skyrim.esm:013b7e → Skyrim.esm:01992d<br>Shel Skyrim.esm:013b7d → Skyrim.esm:01992c<br>Arob Skyrim.esm:013b7b → Skyrim.esm:01992a<br>Oglub Skyrim.esm:013b80 → Skyrim.esm:01992f<br>Murbul Skyrim.esm:013b7a → Skyrim.esm:019929<br>Chief Burguk Skyrim.esm:013b79 → Skyrim.esm:019928<br>Lurbuk Skyrim.esm:01aa63 → Skyrim.esm:01aa64 |
| Edla and Nikulas | Dragonborn.esm:018fc2 | Edla Dragonborn.esm:018fbd → Dragonborn.esm:018fc0<br>Nikulas Dragonborn.esm:018fc1 → Dragonborn.esm:018fc3 |
| Elgrim and Hafjorg | Skyrim.esm:01ecd7 | Elgrim Skyrim.esm:013357 → Skyrim.esm:019dfb<br>Hafjorg Skyrim.esm:013360 → Skyrim.esm:019dfc |
| Eltrys and Rhiada | Skyrim.esm:01e76a | Eltrys Skyrim.esm:013394 → Skyrim.esm:0198fd<br>Rhiada Skyrim.esm:0133b4 → Skyrim.esm:0198fe |
| Endon and Kerah | Skyrim.esm:01e752, Skyrim.esm:01e751, Skyrim.esm:01e750 | Kerah Skyrim.esm:0133a2 → Skyrim.esm:0198f2<br>Adara Skyrim.esm:013385 → Skyrim.esm:01f306<br>Endon Skyrim.esm:013395 → Skyrim.esm:0198f1 |
| Enmon and Mena | Skyrim.esm:01e82b | Enmon Skyrim.esm:013b6c → Skyrim.esm:019935<br>Mena Skyrim.esm:013b6d → Skyrim.esm:019936 |
| Erikur and Gisli | Skyrim.esm:01f71c | Gisli Skyrim.esm:013282 → Skyrim.esm:0198b5<br>Erikur Skyrim.esm:013272 → Skyrim.esm:0198a9 |
| Eydis and Skuli | Skyrim.esm:01e8fe | Eydis Skyrim.esm:013b77 → Skyrim.esm:0199cf<br>Skuli Skyrim.esm:013b78 → Skyrim.esm:0199d0 |
| Falion and Jonna | Skyrim.esm:01da1c | Falion Skyrim.esm:0135e9 → Skyrim.esm:01aa5e<br>Jonna Skyrim.esm:0135ed → Skyrim.esm:01aa62 |
| Fellstar Farm Family | Skyrim.esm:01ece3, Skyrim.esm:01ece2, Skyrim.esm:01ece1 | Boti Skyrim.esm:0136be → Skyrim.esm:019e05<br>Fastred Skyrim.esm:0136bf → Skyrim.esm:019e06<br>Jofthor Skyrim.esm:0136bd → Skyrim.esm:019e04 |
| Fire-Tamer | Skyrim.esm:01ecd3 | Balimund Skyrim.esm:01334c → Skyrim.esm:019df1<br>Asbjorn Fire-Tamer Skyrim.esm:019df2 → Skyrim.esm:019df3 |
| Frostfruit Inn Family | Skyrim.esm:01ee1c | Mralki Skyrim.esm:0136b6 → Skyrim.esm:01a6a8<br>Erik Skyrim.esm:0350a7 → Skyrim.esm:0350b8 |
| Frozen Hearth Family | Skyrim.esm:01e7dd, Skyrim.esm:01e7dc, Skyrim.esm:01e7db | Haran Skyrim.esm:01c184 → Skyrim.esm:01c18e<br>Eirid Skyrim.esm:01c185 → Skyrim.esm:01c18f<br>Dagur Skyrim.esm:01c183 → Skyrim.esm:01c18d |
| Gelebor and Vyrthur | Touching the Sky. Gelebor identifies Vyrthur as his brother. Both fixed placements start disabled and are used by the quest. | Knight-Paladin Gelebor Dawnguard.esm:00a877 → Dawnguard.esm:00a878<br>Arch-Curate Vyrthur Dawnguard.esm:003788 → Dawnguard.esm:006c13 |
| Gerdur and Hod | Skyrim.esm:0f1a3e, Skyrim.esm:0f1a3d, Skyrim.esm:02bfa0, Skyrim.esm:02870d, Skyrim.esm:02870c, Skyrim.esm:02870b | Ralof Skyrim.esm:02bf9d → Skyrim.esm:02bf9e<br>Frodnar Skyrim.esm:01347e → Skyrim.esm:01348b<br>Hod Skyrim.esm:01347d → Skyrim.esm:01348a<br>Gerdur Skyrim.esm:01347c → Skyrim.esm:013489 |
| Gray Pine Goods Family | Skyrim.esm:01f78d | Solaf Skyrim.esm:013652 → Skyrim.esm:01981e<br>Bolund Skyrim.esm:013651 → Skyrim.esm:01981f |
| Gray-Mane | Skyrim.esm:01ee31, Skyrim.esm:01ee2e, Skyrim.esm:01ee2d, Skyrim.esm:01ee29, Skyrim.esm:01ee28, Skyrim.esm:01ee26 | Eorlund Gray-Mane Skyrim.esm:013b9d → Skyrim.esm:01a683<br>Fralia Gray-Mane Skyrim.esm:013b9c → Skyrim.esm:01a684<br>Olfina Gray-Mane Skyrim.esm:013b9b → Skyrim.esm:01a685<br>Avulstein Gray-Mane Skyrim.esm:013b9a → Skyrim.esm:01a686<br>Thorald Gray-Mane Skyrim.esm:01c241 → Skyrim.esm:039c8d<br>Vignar Gray-Mane Skyrim.esm:013bb5 → Skyrim.esm:01a6a1 |
| Grosta and Gralnach | Skyrim.esm:01ecec | Grosta Skyrim.esm:019c00 → Skyrim.esm:019e0f<br>Gralnach Skyrim.esm:019c01 → Skyrim.esm:019e10 |
| Haelga and Svana | Skyrim.esm:01ecc0 | Haelga Skyrim.esm:01335f → Skyrim.esm:019dda<br>Svana Far-Shield Skyrim.esm:01337c → Skyrim.esm:019ddb |
| Hilde and Sven | Skyrim.esm:0de50b | Hilde Skyrim.esm:035533 → Skyrim.esm:035534<br>Sven Skyrim.esm:01347f → Skyrim.esm:013491 |
| Honey-Hand | Skyrim.esm:01ecb5 | Drifa Skyrim.esm:013354 → Skyrim.esm:019dcf<br>Bersi Honey-Hand Skyrim.esm:01334d → Skyrim.esm:019dd0 |
| Horgeir and Olda | Skyrim.esm:01f6e0, Skyrim.esm:01f6df, Skyrim.esm:01f6de | Olda Skyrim.esm:019a20 → Skyrim.esm:019a21<br>Lodvar Skyrim.esm:019a22 → Skyrim.esm:019a23<br>Horgeir Skyrim.esm:019a1d → Skyrim.esm:019a1e |
| Idgrod's Family | Skyrim.esm:01da24, Skyrim.esm:01da23, Skyrim.esm:01da22, Skyrim.esm:01da21, Skyrim.esm:01da20, Skyrim.esm:01da1f | Idgrod the Younger Skyrim.esm:0135ec → Skyrim.esm:01aa67<br>Joric Skyrim.esm:0135ee → Skyrim.esm:01aa6a<br>Idgrod Ravencrone Skyrim.esm:0135eb → Skyrim.esm:01aa66<br>Aslfur Skyrim.esm:0135e7 → Skyrim.esm:01aa68 |
| Ienth | Dragonborn.esm:0184a5 | Garyn Ienth Dragonborn.esm:01829f → Dragonborn.esm:0182a0<br>Milore Ienth Dragonborn.esm:0182a1 → Dragonborn.esm:0182a2 |
| Igmund and Raerek | Skyrim.esm:01e808 | Raerek Skyrim.esm:0133b2 → Skyrim.esm:019904<br>Igmund Skyrim.esm:01339f → Skyrim.esm:019903 |
| Imedhnain and Cosnach | Skyrim.esm:01e7f7 | Imedhnain Skyrim.esm:0133a1 → Skyrim.esm:0198eb<br>Cosnach Skyrim.esm:013390 → Skyrim.esm:0198fa |
| Katla's Farm Family | Skyrim.esm:01f74e, Skyrim.esm:01f74d, Skyrim.esm:01f74c | Snilling Skyrim.esm:0132a6 → Skyrim.esm:0198da<br>Knud Skyrim.esm:013294 → Skyrim.esm:0198db<br>Katla Skyrim.esm:013290 → Skyrim.esm:0198d9 |
| Korir and Thaena | Skyrim.esm:01e7e5, Skyrim.esm:01e7e4, Skyrim.esm:01e7e3 | Thaena Skyrim.esm:01c189 → Skyrim.esm:01c1b6<br>Assur Skyrim.esm:01c18a → Skyrim.esm:01c1b7<br>Korir Skyrim.esm:01c188 → Skyrim.esm:01c1b5 |
| Largash | Skyrim.esm:01e995 | Mul gro-Largash Skyrim.esm:01b07a → Skyrim.esm:01b09c<br>Gadba gro-Largash Skyrim.esm:01b09a → Skyrim.esm:01b09b |
| Law-Giver | Skyrim.esm:01ecd2, Skyrim.esm:01ecd0, Skyrim.esm:01eccf | Harrald Skyrim.esm:013361 → Skyrim.esm:019deb<br>Saerlund Skyrim.esm:013379 → Skyrim.esm:019dec<br>Laila Law-Giver Skyrim.esm:013366 → Skyrim.esm:019dea |
| Lemkil's Family | Skyrim.esm:01ee1b, Skyrim.esm:01ee17, Skyrim.esm:01ee16 | Lemkil Skyrim.esm:0136b8 → Skyrim.esm:01a6ad<br>Sissel Skyrim.esm:0136ba → Skyrim.esm:01a6ae<br>Britte Skyrim.esm:0136b9 → Skyrim.esm:01a6ac |
| Llanith | Skyrim.esm:0bb33b | Synda Llanith Skyrim.esm:0bb2c0 → Skyrim.esm:0bb33c<br>Dravin Llanith Skyrim.esm:013353 → Skyrim.esm:019e15 |
| Loreius | Skyrim.esm:01edf8 | Curwe Skyrim.esm:01a6b3 → Skyrim.esm:01a6b4<br>Vantus Loreius Skyrim.esm:01a6b1 → Skyrim.esm:01a6b2 |
| Lortheim and Jora | Skyrim.esm:01e96b | Lortheim Skyrim.esm:014145 → Skyrim.esm:01b120<br>Jora Skyrim.esm:014120 → Skyrim.esm:01b11f |
| Lylvieve | Skyrim.esm:026f12, Skyrim.esm:026f11, Skyrim.esm:026f10, Skyrim.esm:01f6dc, Skyrim.esm:01f6db, Skyrim.esm:01f6da | Julienne Lylvieve Skyrim.esm:026f0f → Skyrim.esm:026f13<br>Clinton Lylvieve Skyrim.esm:019a2c → Skyrim.esm:019a2d<br>Azzada Lylvieve Skyrim.esm:019a2a → Skyrim.esm:019a2b<br>Michel Lylvieve Skyrim.esm:019a2e → Skyrim.esm:019a2f |
| Maramal and Dinya | Skyrim.esm:01ecbc | Maramal Skyrim.esm:01335b → Skyrim.esm:019dd5<br>Dinya Balu Skyrim.esm:013352 → Skyrim.esm:019dd6 |
| Mor Khazgur Clan | Skyrim.esm:01e939, Skyrim.esm:01e938, Skyrim.esm:01e937, Skyrim.esm:01e936, Skyrim.esm:01e935, Skyrim.esm:01e934, Skyrim.esm:01e933, Skyrim.esm:01e932, Skyrim.esm:01e931, Skyrim.esm:01e930, Skyrim.esm:01e92f, Skyrim.esm:01e92e, Skyrim.esm:01e92d, Skyrim.esm:01e92c | Bagrak Skyrim.esm:019955 → Skyrim.esm:05b689<br>Olur Skyrim.esm:01995b → Skyrim.esm:05b686<br>Borgakh the Steel Heart Skyrim.esm:019959 → Skyrim.esm:05b688<br>Shuftharz Skyrim.esm:019957 → Skyrim.esm:05b687<br>Sharamph Skyrim.esm:019953 → Skyrim.esm:05b685<br>Chief Larak Skyrim.esm:019951 → Skyrim.esm:05b683 |
| Morrard and Onis | Skyrim.esm:01f6e4 | Angeline Morrard Skyrim.esm:013260 → Skyrim.esm:0198d2<br>Vivienne Onis Skyrim.esm:0132ae → Skyrim.esm:0198d3 |
| Moth and Ghorza | Skyrim.esm:055a60 | Moth gro-Bagol Skyrim.esm:055a5e → Skyrim.esm:055a63<br>Ghorza gra-Bagol Skyrim.esm:01339a → Skyrim.esm:019906 |
| Narzulbur Clan | Skyrim.esm:01e997, Skyrim.esm:01e996, Skyrim.esm:01e994, Skyrim.esm:01e993, Skyrim.esm:01e992, Skyrim.esm:01e991, Skyrim.esm:01e990, Skyrim.esm:01e98f, Skyrim.esm:01e98e | Yatul Skyrim.esm:01b077 → Skyrim.esm:01b095<br>Dushnamub Skyrim.esm:01b079 → Skyrim.esm:01b099<br>Bolar Skyrim.esm:01b076 → Skyrim.esm:01b097<br>Chief Mauhulakh Skyrim.esm:01b075 → Skyrim.esm:01b098<br>Urog Skyrim.esm:01b078 → Skyrim.esm:01b096 |
| Nazeem and Ahlam | Skyrim.esm:01ee47 | Nazeem Skyrim.esm:013bbf → Skyrim.esm:01a6a4<br>Ahlam Skyrim.esm:013bbe → Skyrim.esm:01a6a5 |
| Oslaf and Finna | Dragonborn.esm:01bf6b, Dragonborn.esm:01bf6a, Dragonborn.esm:018f9d | Finna Dragonborn.esm:018f9c → Dragonborn.esm:018fa0<br>Aeta Dragonborn.esm:018fca → Dragonborn.esm:018fce<br>Oslaf Dragonborn.esm:018f99 → Dragonborn.esm:018fa1 |
| Radiant Raiment Sisters | Skyrim.esm:01f6eb | Taarie Skyrim.esm:0132ab → Skyrim.esm:0198ac<br>Endarie Skyrim.esm:01326f → Skyrim.esm:0198ad |
| Rock-Chucker and Crag-Jumper | Skyrim.esm:0c3a48, Skyrim.esm:0c3a47, Skyrim.esm:01e98a | Annekke Crag-Jumper Skyrim.esm:013666 → Skyrim.esm:01b092<br>Sylgja Skyrim.esm:0c3a3f → Skyrim.esm:0c3a46<br>Verner Rock-Chucker Skyrim.esm:013665 → Skyrim.esm:01b093 |
| Rorlund and Freir | Skyrim.esm:01f738 | Rorlund Skyrim.esm:0132a2 → Skyrim.esm:0198a5<br>Freir Skyrim.esm:013277 → Skyrim.esm:0198a6 |
| Rustleif and Seren | Skyrim.esm:0877a3 | Rustleif Skyrim.esm:01361e → Skyrim.esm:01a6be<br>Seren Skyrim.esm:01361f → Skyrim.esm:01a6bf |
| Sable-Hilt | Skyrim.esm:01ee48 | Skulvar Sable-Hilt Skyrim.esm:013bb7 → Skyrim.esm:01a69c<br>Jervar Skyrim.esm:01a69d → Skyrim.esm:01a69e |
| Sadri | Skyrim.esm:0e7bf7 | Idesa Sadri Skyrim.esm:01411b → Skyrim.esm:01b12f<br>Revyn Sadri Skyrim.esm:01413a → Skyrim.esm:01b123 |
| Salvius | Skyrim.esm:01c432, Skyrim.esm:01e8f4, Skyrim.esm:01e8f3 | Rogatus Salvius Skyrim.esm:0133b5 → Skyrim.esm:019937<br>Leontius Salvius Skyrim.esm:013b76 → Skyrim.esm:066262<br>Vigdis Salvius Skyrim.esm:0133bf → Skyrim.esm:019938 |
| San | Skyrim.esm:01f725 | Octieve San Skyrim.esm:01329d → Skyrim.esm:0198b4<br>Evette San Skyrim.esm:013273 → Skyrim.esm:0198b3 |
| Sarethi | Skyrim.esm:01eced | Aduri Sarethi Skyrim.esm:019bff → Skyrim.esm:019e12<br>Avrusa Sarethi Skyrim.esm:019bfe → Skyrim.esm:019e11 |
| Shatter-Shield | Skyrim.esm:01e95c, Skyrim.esm:01e950, Skyrim.esm:01e94f | Torbjorn Shatter-Shield Skyrim.esm:01413f → Skyrim.esm:01b12b<br>Nilsine Shatter-Shield Skyrim.esm:01412c → Skyrim.esm:01b12a<br>Tova Shatter-Shield Skyrim.esm:014125 → Skyrim.esm:01b12c |
| Shugurz | Skyrim.esm:01e816 | Urzoga gra-Shugurz Skyrim.esm:0133be → Skyrim.esm:019918<br>Mulush gro-Shugurz Skyrim.esm:0133a9 → Skyrim.esm:0198ff |
| Silver-Blood | Skyrim.esm:01e763, Skyrim.esm:01e760, Skyrim.esm:01e755 | Thongvor Silver-Blood Skyrim.esm:0133bb → Skyrim.esm:0198e3<br>Betrid Silver-Blood Skyrim.esm:013388 → Skyrim.esm:0198e7<br>Thonar Silver-Blood Skyrim.esm:0133ba → Skyrim.esm:0198e6 |
| Silver-Blood Inn Family | Skyrim.esm:01e7fc, Skyrim.esm:01e7fb, Skyrim.esm:01e7fa, Skyrim.esm:01e7f9, Skyrim.esm:01e7f8 | Frabbi Skyrim.esm:013398 → Skyrim.esm:0198ed<br>Hroki Skyrim.esm:01339e → Skyrim.esm:0198ee<br>Hreinn Skyrim.esm:01339d → Skyrim.esm:0198ef<br>Kleppr Skyrim.esm:0133a3 → Skyrim.esm:0198ec |
| Skaggi and Sosia | Skyrim.esm:01e822 | Skaggi Scar-Face Skyrim.esm:0133b8 → Skyrim.esm:0199b1<br>Sosia Tremellia Skyrim.esm:0133b9 → Skyrim.esm:0199b2 |
| Snow-Shod | Skyrim.esm:0fdead, Skyrim.esm:0fdeaa, Skyrim.esm:037e39, Skyrim.esm:037e38, Skyrim.esm:01ecb0 | Vulwulf Snow-Shod Skyrim.esm:013381 → Skyrim.esm:019dcb<br>Nura Snow-Shod Skyrim.esm:013372 → Skyrim.esm:019dcc<br>Asgeir Snow-Shod Skyrim.esm:01334b → Skyrim.esm:019dcd<br>Unmid Snow-Shod Skyrim.esm:0371d7 → Skyrim.esm:037e3c |
| Solitude Stable Family | Skyrim.esm:01f748, Skyrim.esm:01f745, Skyrim.esm:01f744 | Fridrika Skyrim.esm:013278 → Skyrim.esm:0198d6<br>Horm Skyrim.esm:013288 → Skyrim.esm:0198d7<br>Geimund Skyrim.esm:01327d → Skyrim.esm:0198d5 |
| Stone-Fist | Skyrim.esm:03efea | Rolff Stone-Fist Skyrim.esm:03efe9 → Skyrim.esm:03efed<br>Galmar Stone-Fist Skyrim.esm:014128 → Skyrim.esm:01b133 |
| Stonehills Family | Skyrim.esm:01da14, Skyrim.esm:01da13, Skyrim.esm:01da12 | Pactur Skyrim.esm:013605 → Skyrim.esm:01aa58<br>Sirgar Skyrim.esm:013607 → Skyrim.esm:01aa59<br>Sorli the Builder Skyrim.esm:013606 → Skyrim.esm:01aa57 |
| Tekla and Narri | Skyrim.esm:01f77e | Tekla Skyrim.esm:013656 → Skyrim.esm:01981c<br>Narri Skyrim.esm:013654 → Skyrim.esm:03a199 |
| Thonnir's Family | Skyrim.esm:01da1e | Thonnir Skyrim.esm:0135f2 → Skyrim.esm:01aa6b<br>Virkmund Skyrim.esm:0135f1 → Skyrim.esm:01aa6c |
| Tormir and Hrefna | Skyrim.esm:01e985 | Tormir Skyrim.esm:01403d → Skyrim.esm:01b090<br>Hrefna Skyrim.esm:013668 → Skyrim.esm:01b08f |
| Uraccen and Uaile | Skyrim.esm:01e802 | Uraccen Skyrim.esm:0133bd → Skyrim.esm:019914<br>Uaile Skyrim.esm:0133bc → Skyrim.esm:01f31b |
| Uriel | Skyrim.esm:01e975 | Gemma Uriel Skyrim.esm:014040 → Skyrim.esm:01b08a<br>Ganna Uriel Skyrim.esm:01365d → Skyrim.esm:01b089 |
| Valentia | Skyrim.esm:01ee3c | Carlotta Valentia Skyrim.esm:013b99 → Skyrim.esm:01a675<br>Mila Valentia Skyrim.esm:013bad → Skyrim.esm:01a676 |
| Valerius | Skyrim.esm:017e3b | Lucan Valerius Skyrim.esm:01347a → Skyrim.esm:013487<br>Camilla Valerius Skyrim.esm:01347b → Skyrim.esm:013488 |
| Vinius | Skyrim.esm:01f6fe, Skyrim.esm:01f6f2, Skyrim.esm:01f6f1, Skyrim.esm:01f6e1 | Sorex Vinius Skyrim.esm:0132a7 → Skyrim.esm:0198a3<br>Minette Vinius Skyrim.esm:01329b → Skyrim.esm:0198a4<br>Corpulus Vinius Skyrim.esm:013266 → Skyrim.esm:0198a0<br>Faida Skyrim.esm:019a28 → Skyrim.esm:019a29 |
| Volkihar Family | Dawnguard main quest dialogue in Bloodline and Chasing Echoes. Harkon refers to Serana’s mother, and Serana and Valerica speak about Serana’s father. Fixed quest placements only. | Lord Harkon Dawnguard.esm:003ba7 → Dawnguard.esm:003ba8<br>Valerica Dawnguard.esm:003b8b → Dawnguard.esm:003b8e<br>Serana Dawnguard.esm:002b6c → Dawnguard.esm:002b74 |
| Windhelm Stable Family | Skyrim.esm:01e946 | Arivanya Skyrim.esm:014127 → Skyrim.esm:01b144<br>Ulundil Skyrim.esm:014141 → Skyrim.esm:01b145 |
| Windpeak Inn Family | Skyrim.esm:01ee05 | Thoring Skyrim.esm:013621 → Skyrim.esm:01a6c8<br>Karita Skyrim.esm:01361a → Skyrim.esm:01a6c7 |

## Exclusions and limits

- **Lod / Gunnar Stone-Eye**. The brother's Helgen placement does not establish a standing family presence.
- **Deeja / Jaree-Ra / Gulum-Ei**. The Red Wave and warehouse associations need corroboration before treating all three as a family.
- **Reldith / Ennis**. The ParentChild link for the Cowflop workers needs corroboration.
- **Hofgrir Horse-Crusher / Shadr**. Riften stable employment does not independently corroborate the ParentChild association for Shadr and Hofgrir.
- **Tharstan / Fanari Strong-Voice**. The Tharstan–Fanari Spouse association lacks corroboration in the quest and residential records used here.
- **Fjotra, Erik the Slayer, Commander and Gaius Maro, and the Half-Moon Mill pairing**. Their initially disabled or alternate quest placements were not used for new projections. Erik’s standard actor is covered through the Frostfruit Inn pack.
- **Steirod and Trilf, Argi Farseer, Borvir and Rundi**. No eligible standing named placement in the survey. Ordinary private or historical families without placeable NPCs remain outside the register.
- **Severin household**. Its identity and occupation are quest-dependent. Raven Rock has several directly supported origins in the register.
- **Hearthfire orphans and configurable spouses**. Adoption, player marriage and property depend on dynamic state. The register keeps existing static families that include an adoptable actor and leaves adoption itself untouched.
- **Non-family and untyped associations**. Friendship, work, quest roles, courting and faction membership do not independently establish a family. Missing ownership never excludes a verified relationship.
- **Holding political office, crime faction membership and quest authority**. None are granted by choosing a narrative origin.

Dawnguard quest cross-checks: [Chasing Echoes and Valerica](https://wiki.eso-ui.com/index.php/Skyrim%3AValerica) and [Dawnguard main quest](https://primagames.com/eguides/elder-scrolls-v-skyrim-eguide/quests/dawnguard-quests/dawnguard-main-quest) and [Touching the Sky](https://primagames.com/eguides/elder-scrolls-v-skyrim-special-edition-eguide/dawnguard-quests/dawnguard-main-quest-touching-the-sky).
