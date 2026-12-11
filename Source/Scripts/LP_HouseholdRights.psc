Scriptname LP_HouseholdRights Hidden
{Opt-in household faction membership and its save-local restoration record.}

String Function LedgerKey(String field) Global
    Return "LivingPast.HouseholdRights." + field
EndFunction

String Function RecordedFamily(Actor player) Global
    Return StorageUtil.GetStringValue(player, LedgerKey("Family"), "")
EndFunction

Bool Function Matches(String file, String path, Int formId) Global
    String pluginPath = path + "........plugin"
    String idPath = path + "........formId"
    Return JsonUtil.IsPathObject(file, path) && JsonUtil.IsPathString(file, pluginPath) && JsonUtil.GetPathStringValue(file, pluginPath, "") == "Skyrim.esm" && JsonUtil.IsPathNumber(file, idPath) && JsonUtil.GetPathIntValue(file, idPath, 0) == formId && JsonUtil.GetPathFloatValue(file, idPath, 0.0) == formId as Float
EndFunction

Faction Function VerifiedFaction(String file, String familyId) Global
    String path = "........home.rights"
    String rankPath = path + "........rank"
    If file == "" || familyId == "" || !JsonUtil.IsPathObject(file, path) || !JsonUtil.IsPathNumber(file, rankPath) || JsonUtil.GetPathFloatValue(file, rankPath, -1.0) != 0.0
        Return None
    EndIf
    String[] fields = JsonUtil.PathMembers(file, path)
    If !fields || fields.Length != 4
        Return None
    EndIf

    ; Review each tuple against record ownership and faction usage before adding it.
    Int factionId = 0x093B1B
    Int cellId = 0x0165AF
    Int witnessId = 0x016647
    If familyId == "jeepayjipex.gray-mane"
        factionId = 0x093B1C
        cellId = 0x0165B2
        witnessId = 0x016617
    ElseIf familyId == "jeepayjipex.fellstar-farm-family"
        ; IvarsteadFellstarFarmFaction, Fellstar Farm interior and owned persistent interior door.
        factionId = 0x084409
        cellId = 0x013A48
        witnessId = 0x01709B
    ElseIf familyId != "jeepayjipex.battle-born"
        Return None
    EndIf
    If !Matches(file, path + "........faction", factionId) || !Matches(file, path + "........cell", cellId) || !Matches(file, path + "........witness", witnessId)
        Return None
    EndIf

    Faction owner = Game.GetFormFromFile(factionId, "Skyrim.esm") as Faction
    Cell home = Game.GetFormFromFile(cellId, "Skyrim.esm") as Cell
    ObjectReference witness = Game.GetFormFromFile(witnessId, "Skyrim.esm") as ObjectReference
    If !owner || !home || !witness || !home.IsInterior() || home.GetFactionOwner() != owner || witness.GetParentCell() != home || witness.GetFactionOwner() != owner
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
    Faction owner = VerifiedFaction(file, familyId)
    If recorded == ""
        If owner
            Return "available"
        EndIf
        Return "unavailable"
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
    Faction owner = VerifiedFaction(file, familyId)
    If !owner
        Return "unavailable"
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
