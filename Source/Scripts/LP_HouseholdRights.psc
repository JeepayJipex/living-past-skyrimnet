Scriptname LP_HouseholdRights Hidden
{Opt-in family faction membership and its save-local restoration record.}

String Function LedgerKey(String field, Int index = 0) Global
    String storageKey = "LivingPast.HouseholdRights." + field
    If index > 0
        Return storageKey + "." + index
    EndIf
    Return storageKey
EndFunction

String Function RecordedFamily(Actor player) Global
    Return StorageUtil.GetStringValue(player, LedgerKey("Family"), "")
EndFunction

Int[] Function PropertyRecords(Int factionId, Int cellId, Int witnessId, Int otherCell = 0, Bool vendor = False, Bool dragonborn = False) Global
    Int[] records = new Int[6]
    records[0] = factionId
    records[1] = cellId
    records[2] = witnessId
    records[3] = otherCell
    records[4] = vendor as Int
    records[5] = dragonborn as Int
    Return records
EndFunction

Int[] Function ApprovedHousehold(String familyId) Global
    ; Compiled registry backed by the official records in docs/HOUSEHOLD_COVERAGE.md.
    If familyId == "jeepayjipex.addvar-and-greta"
        Return PropertyRecords(0x0C13C1, 0x016A0D, 0x016A9A, 0, False, False)
    ElseIf familyId == "jeepayjipex.addvild-and-leonara"
        Return PropertyRecords(0x06BDC9, 0x0161EA, 0x01652C, 0, False, False)
    ElseIf familyId == "jeepayjipex.ainethachs-family"
        Return PropertyRecords(0x0F13D9, 0x0139D1, 0x0E3472, 0, False, False)
    ElseIf familyId == "jeepayjipex.alor"
        Return PropertyRecords(0x0184BD, 0x017EBF, 0x017F29, 0, False, True)
    ElseIf familyId == "jeepayjipex.alvor-and-sigrid"
        Return PropertyRecords(0x035D3F, 0x0133C8, 0x0133FB, 0, False, False)
    ElseIf familyId == "jeepayjipex.amren-and-saffir"
        Return PropertyRecords(0x093B15, 0x0165AB, 0x016687, 0, False, False)
    ElseIf familyId == "jeepayjipex.anoriath-and-elrindir"
        Return PropertyRecords(0x0CD069, 0x0165B7, 0x0165C7, 0, False, False)
    ElseIf familyId == "jeepayjipex.atheron"
        Return PropertyRecords(0x045F5D, 0x016781, 0x01683E, 0, False, False)
    ElseIf familyId == "jeepayjipex.avenicci-and-war-bear"
        Return PropertyRecords(0x093B22, 0x01DB4E, 0x01DB63, 0, False, False)
    ElseIf familyId == "jeepayjipex.battle-born"
        Return PropertyRecords(0x093B1B, 0x0165AF, 0x016647, 0, False, False)
    ElseIf familyId == "jeepayjipex.beirand-and-sayma"
        Return PropertyRecords(0x0C13CA, 0x016A10, 0x016A78, 0, False, False)
    ElseIf familyId == "jeepayjipex.birna-and-ranmir"
        Return PropertyRecords(0x09E28D, 0x013813, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.black-briar"
        Return PropertyRecords(0x0A2512, 0x016BD8, 0x104BA8, 0, False, False)
    ElseIf familyId == "jeepayjipex.bolli-and-nivenor"
        Return PropertyRecords(0x0A2516, 0x016BD6, 0x016CBE, 0, False, False)
    ElseIf familyId == "jeepayjipex.braidwood-inn-family"
        Return PropertyRecords(0x089977, 0x013907, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.caerellius-and-velothi"
        Return PropertyRecords(0x018424, 0x017EC2, 0x017F0B, 0, False, True)
    ElseIf familyId == "jeepayjipex.corpselight-farm-family"
        Return PropertyRecords(0x0C1393, 0x013A72, 0x0141F5, 0, False, False)
    ElseIf familyId == "jeepayjipex.cruel-sea"
        Return PropertyRecords(0x045F62, 0x01677D, 0x01688C, 0, False, False)
    ElseIf familyId == "jeepayjipex.daighre-and-erith"
        Return PropertyRecords(0x065666, 0x0198DE, 0x019994, 0, False, False)
    ElseIf familyId == "jeepayjipex.dengeirs-family"
        Return PropertyRecords(0x0C1397, 0x013A78, 0x014072, 0, False, False)
    ElseIf familyId == "jeepayjipex.deor-and-yrsa"
        Return PropertyRecords(0x018FA6, 0x018F45, 0, 0, False, True)
    ElseIf familyId == "jeepayjipex.edla-and-nikulas"
        Return PropertyRecords(0x018FBC, 0x018F4A, 0, 0, False, True)
    ElseIf familyId == "jeepayjipex.elgrim-and-hafjorg"
        Return PropertyRecords(0x0A2518, 0x016BCE, 0x016D3E, 0, False, False)
    ElseIf familyId == "jeepayjipex.endon-and-kerah"
        Return PropertyRecords(0x065671, 0x016DFD, 0x07609C, 0, False, False)
    ElseIf familyId == "jeepayjipex.enmon-and-mena"
        Return PropertyRecords(0x06565D, 0x0139D2, 0x0170CB, 0, False, False)
    ElseIf familyId == "jeepayjipex.eydis-and-skuli"
        Return PropertyRecords(0x0695C6, 0x0138BE, 0x017490, 0, False, False)
    ElseIf familyId == "jeepayjipex.falion-and-jonna"
        Return PropertyRecords(0x09E295, 0x0138D0, 0x0DFD5E, 0, False, False)
    ElseIf familyId == "jeepayjipex.fellstar-farm-family"
        Return PropertyRecords(0x084409, 0x013A48, 0x01709B, 0, False, False)
    ElseIf familyId == "jeepayjipex.fire-tamer"
        Return PropertyRecords(0x0A2514, 0x053081, 0x053087, 0, False, False)
    ElseIf familyId == "jeepayjipex.frostfruit-inn-family"
        Return PropertyRecords(0x09F252, 0x013870, 0, 0, True, False)
    ElseIf familyId == "jeepayjipex.frozen-hearth-family"
        Return PropertyRecords(0x0CD698, 0x013814, 0x01759F, 0x05D01D, False, False)
    ElseIf familyId == "jeepayjipex.gerdur-and-hod"
        Return PropertyRecords(0x035D41, 0x0133C7, 0x013407, 0, False, False)
    ElseIf familyId == "jeepayjipex.gray-mane"
        Return PropertyRecords(0x093B1C, 0x0165B2, 0x016617, 0, False, False)
    ElseIf familyId == "jeepayjipex.gray-pine-goods-family"
        Return PropertyRecords(0x0C1399, 0x013A76, 0x0AED4F, 0, False, False)
    ElseIf familyId == "jeepayjipex.grosta-and-gralnach"
        Return PropertyRecords(0x06BBB1, 0x0161FE, 0x016402, 0, False, False)
    ElseIf familyId == "jeepayjipex.haelga-and-svana"
        Return PropertyRecords(0x0A2519, 0x016BD4, 0x016CDE, 0, False, False)
    ElseIf familyId == "jeepayjipex.honey-hand"
        Return PropertyRecords(0x0A2521, 0x016BD9, 0x016C8E, 0, False, False)
    ElseIf familyId == "jeepayjipex.horgeir-and-olda"
        Return PropertyRecords(0x0B875F, 0x013A7A, 0x013F21, 0x013A7D, False, False)
    ElseIf familyId == "jeepayjipex.ienth"
        Return PropertyRecords(0x018426, 0x018277, 0x018296, 0, False, True)
    ElseIf familyId == "jeepayjipex.katlas-farm-family"
        Return PropertyRecords(0x1020A2, 0x0161F7, 0x016462, 0, False, False)
    ElseIf familyId == "jeepayjipex.lemkils-family"
        Return PropertyRecords(0x09E135, 0x013867, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.llanith"
        Return PropertyRecords(0x06BBB3, 0x0161F3, 0x0164AA, 0, False, False)
    ElseIf familyId == "jeepayjipex.loreius"
        Return PropertyRecords(0x0284B8, 0x0161F4, 0x01649A, 0, False, False)
    ElseIf familyId == "jeepayjipex.lylvieve"
        Return PropertyRecords(0x0B8763, 0x013A7E, 0x013DD2, 0, False, False)
    ElseIf familyId == "jeepayjipex.morrard-and-onis"
        Return PropertyRecords(0x0C13C4, 0x016A11, 0x016A68, 0, False, False)
    ElseIf familyId == "jeepayjipex.oslaf-and-finna"
        Return PropertyRecords(0x018F9B, 0x018F47, 0x018F79, 0, False, True)
    ElseIf familyId == "jeepayjipex.radiant-raiment-sisters"
        Return PropertyRecords(0x0C13F1, 0x016A0F, 0x016A7A, 0, False, False)
    ElseIf familyId == "jeepayjipex.rock-chucker-and-crag-jumper"
        Return PropertyRecords(0x09C6F1, 0x013A8C, 0x013B0A, 0, False, False)
    ElseIf familyId == "jeepayjipex.rustleif-and-seren"
        Return PropertyRecords(0x09DA3C, 0x013A83, 0x013D01, 0, False, False)
    ElseIf familyId == "jeepayjipex.sable-hilt"
        Return PropertyRecords(0x093B1F, 0x0165A0, 0x016729, 0, False, False)
    ElseIf familyId == "jeepayjipex.sadri"
        Return PropertyRecords(0x045F64, 0x016782, 0x01682E, 0, False, False)
    ElseIf familyId == "jeepayjipex.salvius"
        Return PropertyRecords(0x0284B4, 0x0161ED, 0x01650A, 0, False, False)
    ElseIf familyId == "jeepayjipex.sarethi"
        Return PropertyRecords(0x06BBC4, 0x0161EC, 0x01650C, 0, False, False)
    ElseIf familyId == "jeepayjipex.shatter-shield"
        Return PropertyRecords(0x045F5F, 0x01677E, 0x01686E, 0x01E11E, False, False)
    ElseIf familyId == "jeepayjipex.silver-blood"
        Return PropertyRecords(0x06566B, 0x016E00, 0x079AF2, 0, False, False)
    ElseIf familyId == "jeepayjipex.silver-blood-inn-family"
        Return PropertyRecords(0x06566F, 0x016DFE, 0x0793A4, 0, False, False)
    ElseIf familyId == "jeepayjipex.snow-shod"
        Return PropertyRecords(0x0A251C, 0x016BDE, 0x016C3E, 0, False, False)
    ElseIf familyId == "jeepayjipex.solitude-stable-family"
        Return PropertyRecords(0x0C13F7, 0x070469, 0x070BD3, 0, False, False)
    ElseIf familyId == "jeepayjipex.stonehills-family"
        Return PropertyRecords(0x09E29C, 0x01382D, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.thonnirs-family"
        Return PropertyRecords(0x09E297, 0x0138CA, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.valentia"
        Return PropertyRecords(0x093B19, 0x0165B1, 0x016627, 0, False, False)
    ElseIf familyId == "jeepayjipex.valerius"
        Return PropertyRecords(0x035D42, 0x0133C9, 0x070E68, 0, False, False)
    ElseIf familyId == "jeepayjipex.vinius"
        Return PropertyRecords(0x0C1403, 0x016A0E, 0, 0, False, False)
    ElseIf familyId == "jeepayjipex.windhelm-stable-family"
        Return PropertyRecords(0x047CB3, 0x016774, 0x0E2C72, 0, False, False)
    ElseIf familyId == "jeepayjipex.windpeak-inn-family"
        Return PropertyRecords(0x09DA2C, 0x013A7F, 0x013D41, 0, False, False)
    EndIf
    Return None
EndFunction

Int[] Function AdditionalProperty(String familyId) Global
    ; A second reviewed property faction for the same family, when needed.
    If familyId == "jeepayjipex.beirand-and-sayma"
        Return PropertyRecords(0x0C13CD, 0x037EE0, 0x037F3A, 0, False, False)
    ElseIf familyId == "jeepayjipex.black-briar"
        Return PropertyRecords(0x016C2F, 0x016BDC, 0x04228C, 0, False, False)
    ElseIf familyId == "jeepayjipex.bolli-and-nivenor"
        Return PropertyRecords(0x016C30, 0x016BDB, 0x016C6E, 0, False, False)
    ElseIf familyId == "jeepayjipex.rock-chucker-and-crag-jumper"
        Return PropertyRecords(0x0F18F8, 0x01383A, 0x017515, 0, False, False)
    ElseIf familyId == "jeepayjipex.vinius"
        Return PropertyRecords(0x0F49BC, 0x013A7C, 0x013E41, 0, False, False)
    EndIf
    Return None
EndFunction

String Function PropertyPlugin(Int[] records) Global
    If records[5] == 1
        Return "Dragonborn.esm"
    EndIf
    Return "Skyrim.esm"
EndFunction

Bool Function MatchesPack(String file, Int[] records) Global
    String path = "........home.rights"
    String rankPath = path + "........rank"
    If file == "" || !records || !JsonUtil.IsPathObject(file, path) || !JsonUtil.IsPathNumber(file, rankPath) || JsonUtil.GetPathFloatValue(file, rankPath, -1.0) != 0.0
        Return False
    EndIf

    String[] fields = JsonUtil.PathMembers(file, path)
    String plugin = PropertyPlugin(records)
    If !fields || !LP_FamilyPacks.MatchesIdentity(file, path + "........faction", plugin, records[0]) || !LP_FamilyPacks.MatchesIdentity(file, path + "........cell", plugin, records[1])
        Return False
    EndIf
    If records[2] == 0
        Return fields.Length == 3
    EndIf
    Return fields.Length == 4 && LP_FamilyPacks.MatchesIdentity(file, path + "........witness", plugin, records[2])
EndFunction

Bool Function OwnsInterior(Faction owner, String plugin, Int cellId) Global
    Cell propertyCell = Game.GetFormFromFile(cellId, plugin) as Cell
    Return propertyCell && propertyCell.IsInterior() && propertyCell.GetFactionOwner() == owner
EndFunction

Faction Function VerifiedProperty(Int[] records) Global
    String plugin = PropertyPlugin(records)
    Faction owner = Game.GetFormFromFile(records[0], plugin) as Faction
    If !owner || !owner.IsFactionFlagSet(0x8000) || owner.IsFactionFlagSet(0x40) || owner.IsFactionFlagSet(0x4000) != (records[4] == 1)
        Return None
    EndIf
    If !OwnsInterior(owner, plugin, records[1]) || (records[3] > 0 && !OwnsInterior(owner, plugin, records[3]))
        Return None
    EndIf
    Return owner
EndFunction

Faction[] Function VerifiedFactions(String file, Int[] primary, Int[] additional) Global
    If !MatchesPack(file, primary)
        Return None
    EndIf
    Faction first = VerifiedProperty(primary)
    If !first
        Return None
    EndIf

    Faction[] owners = new Faction[2]
    owners[0] = first
    If additional
        Faction second = VerifiedProperty(additional)
        If !second || second == first
            Return None
        EndIf
        owners[1] = second
    EndIf
    Return owners
EndFunction

String Function Status(Actor player, String file, String familyId) Global
    String recorded = RecordedFamily(player)
    If recorded != "" && recorded != familyId
        Return "blocked"
    EndIf

    Int[] primary = ApprovedHousehold(familyId)
    Int[] additional = AdditionalProperty(familyId)
    Faction[] owners = VerifiedFactions(file, primary, additional)
    If recorded == ""
        If owners
            If player.GetFactionRank(owners[0]) >= 0 && (!owners[1] || player.GetFactionRank(owners[1]) >= 0)
                Return "available-existing"
            EndIf
            Return "available"
        ElseIf primary
            Return "incompatible"
        ElseIf JsonUtil.GetPathStringValue(file, "........home.name", "") == "No single residence recorded" && !LP_FamilyPacks.OfficialKey(familyId)
            Return "no-home"
        EndIf
        Return "unsupported"
    EndIf

    ; Legacy single-faction records use the original unsuffixed fields and omit Count.
    Int count = StorageUtil.GetIntValue(player, LedgerKey("Count"), 1)
    If !owners || count < 1 || count > 2 || (count == 2 && !owners[1])
        Return "partial"
    EndIf
    Bool existing = True
    Int index = 0
    While index < count
        Int stage = StorageUtil.GetIntValue(player, LedgerKey("Stage", index), 0)
        If owners[index] != StorageUtil.GetFormValue(player, LedgerKey("Faction", index)) || (stage != 2 && stage != 3)
            Return "partial"
        EndIf
        If player.GetFactionRank(owners[index]) != StorageUtil.GetIntValue(player, LedgerKey("Applied", index), -128)
            Return "changed"
        EndIf
        existing = existing && stage == 3
        index += 1
    EndWhile
    If count == 1 && owners[1]
        Return "upgrade"
    ElseIf existing
        Return "existing"
    EndIf
    Return "active"
EndFunction

Bool Function StageClaim(Actor player, Faction owner, Int index) Global
    Int before = player.GetFactionRank(owner)
    If before < -2 || before > 127
        Return False
    EndIf
    Int applied = before
    Int stage = 3 ; A sufficient rank already existed. We never own that membership.
    If before < 0
        applied = 0
        stage = 1 ; Record an unconfirmed attempt before changing the actor.
    EndIf

    StorageUtil.SetFormValue(player, LedgerKey("Faction", index), owner)
    StorageUtil.SetIntValue(player, LedgerKey("Before", index), before)
    StorageUtil.SetIntValue(player, LedgerKey("Applied", index), applied)
    StorageUtil.SetIntValue(player, LedgerKey("Stage", index), stage)
    Return StorageUtil.GetFormValue(player, LedgerKey("Faction", index)) == owner && StorageUtil.GetIntValue(player, LedgerKey("Before", index), -128) == before && StorageUtil.GetIntValue(player, LedgerKey("Applied", index), -128) == applied && StorageUtil.GetIntValue(player, LedgerKey("Stage", index), 0) == stage
EndFunction

Bool Function SetStage(Actor player, Int index, Int stage) Global
    StorageUtil.SetIntValue(player, LedgerKey("Stage", index), stage)
    Return StorageUtil.GetIntValue(player, LedgerKey("Stage", index), 0) == stage
EndFunction

String Function Claim(Actor player, String file, String familyId) Global
    If familyId == "" || LP_FamilyState.Read("FamilyId") != familyId
        Return "unavailable"
    EndIf
    If RecordedFamily(player) != ""
        Return Status(player, file, familyId)
    EndIf
    Faction[] owners = VerifiedFactions(file, ApprovedHousehold(familyId), AdditionalProperty(familyId))
    If !owners
        Return Status(player, file, familyId)
    EndIf

    Int count = 1
    If owners[1]
        count = 2
    EndIf
    Int index = 0
    While index < count
        If !StageClaim(player, owners[index], index)
            Return "error"
        EndIf
        index += 1
    EndWhile
    StorageUtil.SetIntValue(player, LedgerKey("Count"), count)
    If StorageUtil.GetIntValue(player, LedgerKey("Count"), 0) != count
        Return "error"
    EndIf
    StorageUtil.SetStringValue(player, LedgerKey("Family"), familyId)
    If RecordedFamily(player) != familyId
        Return "error"
    EndIf

    index = 0
    While index < count
        Faction owner = owners[index]
        Int before = StorageUtil.GetIntValue(player, LedgerKey("Before", index), -128)
        If player.GetFactionRank(owner) != before
            Return "partial"
        EndIf
        If StorageUtil.GetIntValue(player, LedgerKey("Stage", index), 0) == 1
            player.SetFactionRank(owner, 0)
            If player.GetFactionRank(owner) != 0 || !SetStage(player, index, 2)
                Return "partial"
            EndIf
        EndIf
        index += 1
    EndWhile
    Return Status(player, file, familyId)
EndFunction

Bool Function ClearRecord(Actor player, Int count) Global
    StorageUtil.UnsetStringValue(player, LedgerKey("Family"))
    If RecordedFamily(player) != ""
        Return False
    EndIf
    StorageUtil.UnsetIntValue(player, LedgerKey("Count"))
    Int index = 0
    While index < count
        StorageUtil.UnsetFormValue(player, LedgerKey("Faction", index))
        StorageUtil.UnsetIntValue(player, LedgerKey("Before", index))
        StorageUtil.UnsetIntValue(player, LedgerKey("Applied", index))
        StorageUtil.UnsetIntValue(player, LedgerKey("Stage", index))
        index += 1
    EndWhile
    Return True
EndFunction

Int Function ReleaseProperty(Actor player, Int index) Global
    Faction owner = StorageUtil.GetFormValue(player, LedgerKey("Faction", index)) as Faction
    Int stage = StorageUtil.GetIntValue(player, LedgerKey("Stage", index), 0)
    Int before = StorageUtil.GetIntValue(player, LedgerKey("Before", index), -128)
    Int applied = StorageUtil.GetIntValue(player, LedgerKey("Applied", index), -128)
    If !owner || stage < 1 || stage > 6 || before < -2 || before > 127
        Return 0
    EndIf
    If stage == 4 || stage == 5
        Return stage ; This slot was already settled on a previous release attempt.
    EndIf
    If (stage != 3 && (before >= 0 || applied != 0)) || (stage == 3 && (before < 0 || applied != before))
        Return 0
    EndIf

    Int current = player.GetFactionRank(owner)
    Int result = 4 ; Released or no live change attributable to this record.
    If stage == 2 && current == applied
        ; Keep an in-progress restore from being mistaken for a second confirmed write.
        If !SetStage(player, index, 6)
            Return 0
        EndIf
        If player.GetFactionRank(owner) != applied
            If SetStage(player, index, 5)
                Return 5
            EndIf
            Return 0
        EndIf
        If before == -2
            player.RemoveFromFaction(owner)
        Else
            player.SetFactionRank(owner, before)
        EndIf
        current = player.GetFactionRank(owner)
        If current == applied
            SetStage(player, index, 2)
            Return 0
        ElseIf current != before
            result = 5
        EndIf
    ElseIf stage == 3 || current != before
        ; Preserve a preexisting, externally changed, or ambiguous rank.
        result = 5
    EndIf
    If !SetStage(player, index, result)
        Return 0
    EndIf
    Return result
EndFunction

String Function Release(Actor player, String familyId) Global
    If familyId == "" || RecordedFamily(player) != familyId
        Return "none"
    EndIf
    Int count = StorageUtil.GetIntValue(player, LedgerKey("Count"), 1)
    If count < 1 || count > 2
        Return "partial"
    EndIf
    If count == 2 && StorageUtil.GetFormValue(player, LedgerKey("Faction")) == StorageUtil.GetFormValue(player, LedgerKey("Faction", 1))
        Return "partial"
    EndIf

    Bool incomplete = False
    Bool preserved = False
    Int index = 0
    While index < count
        Int result = ReleaseProperty(player, index)
        incomplete = incomplete || result == 0
        preserved = preserved || result == 5
        index += 1
    EndWhile
    If incomplete || !ClearRecord(player, count)
        Return "partial"
    ElseIf preserved
        Return "preserved"
    EndIf
    Return "released"
EndFunction
