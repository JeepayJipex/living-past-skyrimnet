Scriptname LP_HouseholdRights Hidden
{Opt-in household faction membership and its save-local restoration record.}

String Function LedgerKey(String field) Global
    Return "LivingPast.HouseholdRights." + field
EndFunction

String Function RecordedFamily(Actor player) Global
    Return StorageUtil.GetStringValue(player, LedgerKey("Family"), "")
EndFunction

Bool Function Matches(String file, String path, String plugin, Int formId) Global
    String pluginPath = path + "........plugin"
    String idPath = path + "........formId"
    Return JsonUtil.IsPathObject(file, path) && JsonUtil.IsPathString(file, pluginPath) && JsonUtil.GetPathStringValue(file, pluginPath, "") == plugin && JsonUtil.IsPathNumber(file, idPath) && JsonUtil.GetPathIntValue(file, idPath, 0) == formId && JsonUtil.GetPathFloatValue(file, idPath, 0.0) == formId as Float
EndFunction

Int[] Function Household(Int factionId, Int cellId, Int witnessId, Bool dragonborn = False) Global
    Int[] records = new Int[4]
    records[0] = factionId
    records[1] = cellId
    records[2] = witnessId
    records[3] = dragonborn as Int
    Return records
EndFunction

Int[] Function ApprovedHousehold(String familyId) Global
    ; Review each tuple against docs/HOUSEHOLD_COVERAGE.md before adding it.
    If familyId == "jeepayjipex.ainethachs-family"
        Return Household(0x0F13D9, 0x0139D1, 0x0E3472)
    ElseIf familyId == "jeepayjipex.alor"
        Return Household(0x0184BD, 0x017EBF, 0x017F29, True)
    ElseIf familyId == "jeepayjipex.battle-born"
        Return Household(0x093B1B, 0x0165AF, 0x016647)
    ElseIf familyId == "jeepayjipex.caerellius-and-velothi"
        Return Household(0x018424, 0x017EC2, 0x017F0B, True)
    ElseIf familyId == "jeepayjipex.cruel-sea"
        Return Household(0x045F62, 0x01677D, 0x01688C)
    ElseIf familyId == "jeepayjipex.fellstar-farm-family"
        Return Household(0x084409, 0x013A48, 0x01709B)
    ElseIf familyId == "jeepayjipex.gray-mane"
        Return Household(0x093B1C, 0x0165B2, 0x016617)
    ElseIf familyId == "jeepayjipex.ienth"
        Return Household(0x018426, 0x018277, 0x018296, True)
    ElseIf familyId == "jeepayjipex.llanith"
        Return Household(0x06BBB3, 0x0161F3, 0x0164AA)
    ElseIf familyId == "jeepayjipex.lylvieve"
        Return Household(0x0B8763, 0x013A7E, 0x013DD2)
    ElseIf familyId == "jeepayjipex.oslaf-and-finna"
        Return Household(0x018F9B, 0x018F47, 0x018F79, True)
    ElseIf familyId == "jeepayjipex.rustleif-and-seren"
        Return Household(0x09DA3C, 0x013A83, 0x013D01)
    ElseIf familyId == "jeepayjipex.snow-shod"
        Return Household(0x0A251C, 0x016BDE, 0x016C3E)
    EndIf
    Return None
EndFunction

Faction Function VerifiedFaction(String file, Int[] records) Global
    String path = "........home.rights"
    String rankPath = path + "........rank"
    If file == "" || !records || !JsonUtil.IsPathObject(file, path) || !JsonUtil.IsPathNumber(file, rankPath) || JsonUtil.GetPathFloatValue(file, rankPath, -1.0) != 0.0
        Return None
    EndIf
    String[] fields = JsonUtil.PathMembers(file, path)
    If !fields || fields.Length != 4
        Return None
    EndIf

    String plugin = "Skyrim.esm"
    If records[3] == 1
        plugin = "Dragonborn.esm"
    EndIf
    If !Matches(file, path + "........faction", plugin, records[0]) || !Matches(file, path + "........cell", plugin, records[1]) || !Matches(file, path + "........witness", plugin, records[2])
        Return None
    EndIf

    Faction owner = Game.GetFormFromFile(records[0], plugin) as Faction
    Cell home = Game.GetFormFromFile(records[1], plugin) as Cell
    ObjectReference witness = Game.GetFormFromFile(records[2], plugin) as ObjectReference
    If !owner || !home || !witness || witness.IsDeleted() || !home.IsInterior() || home.GetFactionOwner() != owner || witness.GetParentCell() != home || witness.GetFactionOwner() != owner
        Return None
    EndIf
    ; IsFactionFlagSet reads TESFaction's raw flags (Can Be Owner, Track Crime, Vendor).
    If !owner.IsFactionFlagSet(0x8000) || owner.IsFactionFlagSet(0x40) || owner.IsFactionFlagSet(0x4000)
        Return None
    EndIf
    Return owner
EndFunction

String Function Status(Actor player, String file, String familyId) Global
    String recorded = RecordedFamily(player)
    Int[] records = ApprovedHousehold(familyId)
    Faction owner = VerifiedFaction(file, records)
    If recorded == ""
        If owner
            If player.GetFactionRank(owner) >= 0
                Return "available-existing"
            EndIf
            Return "available"
        ElseIf records
            Return "incompatible"
        ElseIf JsonUtil.GetPathStringValue(file, "........home.name", "") == "No single residence recorded"
            Return "no-home"
        EndIf
        Return "unsupported"
    ElseIf recorded != familyId
        Return "blocked"
    EndIf

    Int stage = StorageUtil.GetIntValue(player, LedgerKey("Stage"), 0)
    If !owner || owner != StorageUtil.GetFormValue(player, LedgerKey("Faction")) || (stage != 2 && stage != 3)
        Return "partial"
    EndIf
    If player.GetFactionRank(owner) != StorageUtil.GetIntValue(player, LedgerKey("Applied"), -128)
        Return "changed"
    EndIf
    If stage == 3
        Return "existing"
    EndIf
    Return "active"
EndFunction

String Function Claim(Actor player, String file, String familyId) Global
    If familyId == "" || LP_FamilyState.Read("FamilyId") != familyId
        Return "unavailable"
    EndIf
    If RecordedFamily(player) != ""
        Return Status(player, file, familyId)
    EndIf
    Faction owner = VerifiedFaction(file, ApprovedHousehold(familyId))
    If !owner
        Return Status(player, file, familyId)
    EndIf

    Int before = player.GetFactionRank(owner)
    If before < -2 || before > 127
        Return "error"
    EndIf
    Int applied = before
    Int stage = 3 ; A sufficient rank already existed. We never own that membership.
    If before < 0
        applied = 0
        stage = 1 ; Record an unconfirmed attempt before changing the actor.
    EndIf

    StorageUtil.SetFormValue(player, LedgerKey("Faction"), owner)
    StorageUtil.SetIntValue(player, LedgerKey("Before"), before)
    StorageUtil.SetIntValue(player, LedgerKey("Applied"), applied)
    StorageUtil.SetIntValue(player, LedgerKey("Stage"), stage)
    If StorageUtil.GetFormValue(player, LedgerKey("Faction")) != owner || StorageUtil.GetIntValue(player, LedgerKey("Before"), -128) != before || StorageUtil.GetIntValue(player, LedgerKey("Applied"), -128) != applied || StorageUtil.GetIntValue(player, LedgerKey("Stage"), 0) != stage
        Return "error"
    EndIf
    StorageUtil.SetStringValue(player, LedgerKey("Family"), familyId)
    If RecordedFamily(player) != familyId
        Return "error"
    EndIf
    If stage == 3
        Return Status(player, file, familyId)
    EndIf
    If player.GetFactionRank(owner) != before
        Return "partial"
    EndIf

    player.SetFactionRank(owner, applied)
    Int after = player.GetFactionRank(owner)
    If after == applied
        StorageUtil.SetIntValue(player, LedgerKey("Stage"), 2)
        Return Status(player, file, familyId)
    ElseIf after == before && ClearRecord(player)
        Return "error"
    EndIf
    Return "partial"
EndFunction

Bool Function ClearRecord(Actor player) Global
    StorageUtil.UnsetStringValue(player, LedgerKey("Family"))
    If RecordedFamily(player) != ""
        Return False
    EndIf
    StorageUtil.UnsetFormValue(player, LedgerKey("Faction"))
    StorageUtil.UnsetIntValue(player, LedgerKey("Before"))
    StorageUtil.UnsetIntValue(player, LedgerKey("Applied"))
    StorageUtil.UnsetIntValue(player, LedgerKey("Stage"))
    Return True
EndFunction

String Function Release(Actor player, String familyId) Global
    If familyId == "" || RecordedFamily(player) != familyId
        Return "none"
    EndIf
    Faction owner = StorageUtil.GetFormValue(player, LedgerKey("Faction")) as Faction
    Int stage = StorageUtil.GetIntValue(player, LedgerKey("Stage"), 0)
    Int before = StorageUtil.GetIntValue(player, LedgerKey("Before"), -128)
    Int applied = StorageUtil.GetIntValue(player, LedgerKey("Applied"), -128)
    If !owner || stage < 1 || stage > 3 || before < -2 || before > 127 || (stage < 3 && (before >= 0 || applied != 0)) || (stage == 3 && (before < 0 || applied != before))
        Return "partial"
    EndIf

    Int current = player.GetFactionRank(owner)
    String result = "released"
    If stage == 2 && current == applied
        If before == -2
            player.RemoveFromFaction(owner)
        Else
            player.SetFactionRank(owner, before)
        EndIf
        If player.GetFactionRank(owner) != before
            Return "partial"
        EndIf
    ElseIf stage == 3 || current != before
        ; An existing, externally changed, or unconfirmed rank is left intact.
        result = "preserved"
    EndIf
    If !ClearRecord(player)
        Return "partial"
    EndIf
    Return result
EndFunction
