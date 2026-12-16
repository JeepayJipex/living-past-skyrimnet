Scriptname LP_FamilyBridge Hidden
{Family protocol operations. Session and frame validation are owned by the player alias.}

String Function Temp(String field) Global
    Return "LivingPast.Family.Work." + field
EndFunction

String Function GetWork(String field) Global
    Return StorageUtil.GetStringValue(Game.GetPlayer(), Temp(field), "")
EndFunction

Function PutWork(String field, String value) Global
    StorageUtil.SetStringValue(Game.GetPlayer(), Temp(field), value)
EndFunction

Function Reset() Global
    Actor player = Game.GetPlayer()
    StorageUtil.ClearObjStringValuePrefix(player, "LivingPast.Family.Work.")
    StorageUtil.ClearObjIntValuePrefix(player, "LivingPast.Family.Work.")
    StorageUtil.ClearObjStringListPrefix(player, "LivingPast.Family.Work.")
EndFunction

String Function SelectedFile() Global
    Return GetWork("File")
EndFunction

String Function FrameField(String value) Global
    Return StringUtil.GetLength(value) + ":" + value
EndFunction

String Function KeyStatus(Actor player, String file) Global
    Key houseKey = LP_FamilyPacks.AvailableKey(file)
    Int[] additional = LP_FamilyPacks.AdditionalOfficialKey(JsonUtil.GetPathStringValue(file, "........id", ""))
    Key extraKey = LP_FamilyPacks.AvailableAdditionalKey(file, additional)
    If !houseKey && !extraKey
        If JsonUtil.CanResolvePath(file, "........home.key")
            Return "3"
        EndIf
        Return "0"
    EndIf
    Int status = 1
    If !LP_FamilyPacks.DoorMatchesKey(file, houseKey) || (additional && !LP_FamilyPacks.DoorPairMatchesKey(additional, extraKey))
        status = 4
    EndIf
    If (!houseKey || player.GetItemCount(houseKey) > 0) && (!extraKey || player.GetItemCount(extraKey) > 0)
        status += 1
    EndIf
    Return status as String
EndFunction

Bool Function GiveKey(Actor player, Key houseKey) Global
    If !houseKey
        Return True
    EndIf
    If player.GetItemCount(houseKey) == 0
        player.AddItem(houseKey, 1, True)
    EndIf
    Return player.GetItemCount(houseKey) > 0
EndFunction

String Function RightsOperation(Actor player, String arg) Global
    String file = SelectedFile()
    String selected = ""
    If file != ""
        selected = JsonUtil.GetPathStringValue(file, "........id", "")
    EndIf
    If arg == "status"
        If selected == "" || LP_FamilyState.Read("FamilyId") != selected
            Return "S|unavailable"
        EndIf
        Return "S|" + LP_HouseholdRights.Status(player, file, selected)
    EndIf
    Int actionEnd = StringUtil.Find(arg, "|")
    Int revisionEnd = StringUtil.Find(arg, "|", actionEnd + 1)
    If actionEnd < 1 || revisionEnd <= actionEnd + 1
        Return "E|Invalid household rights request"
    EndIf
    String command = StringUtil.Substring(arg, 0, actionEnd)
    String expected = StringUtil.Substring(arg, actionEnd + 1, revisionEnd - actionEnd - 1)
    String familyId = StringUtil.Substring(arg, revisionEnd + 1)
    If expected != LP_FamilyState.Revision() as String || !LP_FamilyPacks.ValidId(familyId)
        Return "E|Origin changed. Reopen the journal."
    EndIf
    If command == "claim" && selected == familyId
        Return "S|" + LP_HouseholdRights.Claim(player, file, familyId)
    ElseIf command == "release" && LP_HouseholdRights.RecordedFamily(player) == familyId
        Return "S|" + LP_HouseholdRights.Release(player, familyId)
    EndIf
    Return "E|Household rights changed. Reopen the journal."
EndFunction

String Function OriginResult(Actor player, String previousFamily, String nextFamily) Global
    String result = "S|" + LP_FamilyState.Revision()
    If previousFamily != nextFamily
        String cleanup = LP_HouseholdRights.Release(player, previousFamily)
        If cleanup == "partial" || cleanup == "preserved"
            Return result + "|" + cleanup
        EndIf
    EndIf
    Return result
EndFunction

String Function Run(String op, String arg) Global
    Actor player = Game.GetPlayer()
    If !player
        Return "E|Player unavailable"
    EndIf
    If op == "O"
        Reset()
        String familyId = LP_FamilyState.Read("FamilyId")
        If arg == "home"
            String familyName = ""
            String activeFile = LP_FamilyPacks.ActiveFile(player, familyId)
            If activeFile != ""
                familyName = JsonUtil.GetPathStringValue(activeFile, "........name", "")
            ElseIf familyId != ""
                familyName = "Saved origin unavailable"
            EndIf
            String story = "0"
            If LP_FamilyState.HasPersonal()
                story = "1"
            EndIf
            Return "S|" + FrameField(story) + FrameField(familyName)
        ElseIf arg == "personal"
            Return "S|-1|" + LP_FamilyState.Revision() + "|" + LP_FamilyState.PersonalRevision() + "|" + LP_FamilyState.ProfileRevision() + "||-1"
        EndIf
        If arg == "refresh"
            LP_FamilyPacks.ClearIndex(player)
        EndIf
        If !LP_FamilyPacks.BuildIndex(player)
            LP_FamilyPacks.ClearIndex(player)
            If arg == "refresh"
                LP_FamilyState.ClearStagedMembers(player, LP_FamilyState.Slot(LP_FamilyState.Revision()))
            EndIf
        ElseIf arg == "refresh"
            LP_FamilyState.Reconcile()
        EndIf
        Return "S|" + LP_FamilyPacks.IndexCount(player) + "|" + LP_FamilyState.Revision() + "|" + LP_FamilyState.PersonalRevision() + "|" + LP_FamilyState.ProfileRevision() + "|" + LP_HouseholdRights.RecordedFamily(player) + "|" + LP_FamilyPacks.IndexOf(player, familyId)
    ElseIf op == "F"
        PutWork("File", "")
        Int index = arg as Int
        If (index as String) != arg
            Return "E|Invalid family selection"
        EndIf
        String file = LP_FamilyPacks.IndexFile(player, index)
        If file == ""
            Return "E|Family pack unavailable"
        EndIf
        PutWork("File", file)
        Return "S|" + JsonUtil.GetPathStringValue(file, "........id", "")
    ElseIf op == "Q"
        Int index = arg as Int
        Int count = LP_FamilyPacks.IndexCount(player)
        If (index as String) != arg || index < 0 || index >= count
            Return "E|Invalid catalog page"
        EndIf
        String result = ""
        Int start = index
        While index < count && index - start < 12
            String file = LP_FamilyPacks.IndexFile(player, index)
            String row = FrameField(index as String)
            If file != ""
                String id = JsonUtil.GetPathStringValue(file, "........id", "")
                row += FrameField(id)
                row += FrameField(JsonUtil.GetPathStringValue(file, "........name", ""))
                row += FrameField(JsonUtil.GetPathStringValue(file, "........location", ""))
                row += FrameField(LP_FamilyPacks.CatalogText(file, "........visual.emblem", 16))
                row += FrameField(LP_FamilyPacks.CatalogText(file, "........visual.accent", 16))
                row += FrameField(JsonUtil.GetPathStringValue(file, "........catalog.region", ""))
                row += FrameField(JsonUtil.GetPathStringValue(file, "........catalog.category", ""))
                row += FrameField(JsonUtil.GetPathStringValue(file, "........catalog.keywords", ""))
                String provenance = "community"
                If StringUtil.Find(id, "jeepayjipex.") == 0
                    provenance = JsonUtil.GetPathStringValue(file, "........catalog.provenance", "")
                EndIf
                row += FrameField(provenance)
            EndIf
            String framed = FrameField(row)
            If StringUtil.GetLength(result) + StringUtil.GetLength(framed) > 4000
                Return "S|" + FrameField(index as String) + result
            EndIf
            result += framed
            index += 1
        EndWhile
        Return "S|" + FrameField(index as String) + result
    ElseIf op == "V"
        String id = ""
        If arg == "active"
            id = LP_FamilyState.Read("FamilyId")
            PutWork("File", LP_FamilyPacks.ActiveFile(player, id))
        Else
            String chosen = Run("F", arg)
            If StringUtil.Substring(chosen, 0, 2) != "S|"
                Return chosen
            EndIf
            id = StringUtil.Substring(chosen, 2)
        EndIf
        String file = SelectedFile()
        If file == ""
            Return "E|Family pack unavailable"
        EndIf
        Int count = JsonUtil.PathCount(file, "........members")
        String result = FrameField(id)
        result += FrameField(JsonUtil.GetPathStringValue(file, "........description", ""))
        result += FrameField(JsonUtil.GetPathStringValue(file, "........home.name", ""))
        result += FrameField(KeyStatus(player, file))
        result += FrameField(count as String)
        Int i = 0
        While i < count
            String available = "0"
            If LP_FamilyPacks.ResolveMember(file, i)
                available = "1"
            EndIf
            result += FrameField(available + "|" + JsonUtil.GetPathStringValue(file, "........members[" + i + "]........name", ""))
            i += 1
        EndWhile
        Return "S|" + result
    ElseIf op == "G"
        String file = SelectedFile()
        If file == ""
            Return "E|Select a family first"
        EndIf
        If arg == "name" || arg == "location" || arg == "description" || arg == "home.name" || arg == "visual.emblem" || arg == "visual.accent"
            String fieldPath = ""
            If arg == "name"
                fieldPath = "........name"
            ElseIf arg == "location"
                fieldPath = "........location"
            ElseIf arg == "description"
                fieldPath = "........description"
            ElseIf arg == "visual.emblem"
                fieldPath = "........visual.emblem"
            ElseIf arg == "visual.accent"
                fieldPath = "........visual.accent"
            Else
                fieldPath = "........home.name"
            EndIf
            Return "S|" + JsonUtil.GetPathStringValue(file, fieldPath, "")
        ElseIf arg == "members"
            Return "S|" + JsonUtil.PathCount(file, "........members")
        ElseIf arg == "key"
            Return "S|" + KeyStatus(player, file)
        EndIf
        Return "E|Unknown family field"
    ElseIf op == "M"
        String file = SelectedFile()
        Int index = arg as Int
        If file == "" || index < 0 || index >= JsonUtil.PathCount(file, "........members") || (index as String) != arg
            Return "E|Invalid member"
        EndIf
        String available = "0"
        If LP_FamilyPacks.ResolveMember(file, index)
            available = "1"
        EndIf
        Return "S|" + available + "|" + JsonUtil.GetPathStringValue(file, "........members[" + index + "]........name", "")
    ElseIf op == "L"
        Int separator = StringUtil.Find(arg, "|")
        If separator < 1
            Return "E|Invalid read request"
        EndIf
        String field = StringUtil.Substring(arg, 0, separator)
        String expectedText = StringUtil.Substring(arg, separator + 1)
        Int expected = expectedText as Int
        If (expected as String) != expectedText
            Return "E|Invalid revision"
        EndIf
        Int revision = LP_FamilyState.Revision()
        String value = ""
        If field == "Personal"
            revision = LP_FamilyState.PersonalRevision()
            value = LP_FamilyState.ReadPersonal()
        ElseIf field == "Profile"
            revision = LP_FamilyState.ProfileRevision()
            value = LP_FamilyState.ReadProfile()
        ElseIf field == "FamilyId" || field == "Role" || field == "History" || field == "SharedPersonal"
            value = LP_FamilyState.Read(field)
        Else
            Return "E|Unknown saved field"
        EndIf
        If revision != expected || StringUtil.GetLength(value) > 2048
            Return "E|Saved data changed; reopen the journal"
        EndIf
        Return "S|" + StringUtil.GetLength(value) + "|" + value
    ElseIf op == "R"
        Int first = StringUtil.Find(arg, "|")
        Int second = StringUtil.Find(arg, "|", first + 1)
        If first < 1 || second <= first + 1
            Return "E|Invalid read request"
        EndIf
        String field = StringUtil.Substring(arg, 0, first)
        String offsetText = StringUtil.Substring(arg, first + 1, second - first - 1)
        String revisionText = StringUtil.Substring(arg, second + 1)
        Int offset = offsetText as Int
        Int expected = revisionText as Int
        If (offset as String) != offsetText || (expected as String) != revisionText || offset < 0
            Return "E|Invalid read offset or revision"
        EndIf
        If field != "FamilyId" && field != "Role" && field != "History" && field != "SharedPersonal" && field != "Personal" && field != "Profile"
            Return "E|Unknown saved field"
        EndIf
        Int revision = LP_FamilyState.Revision()
        String value = LP_FamilyState.Read(field)
        If field == "Personal"
            revision = LP_FamilyState.PersonalRevision()
            value = LP_FamilyState.ReadPersonal()
        EndIf
        If field == "Profile"
            revision = LP_FamilyState.ProfileRevision()
            value = LP_FamilyState.ReadProfile()
        EndIf
        If revision != expected || offset > StringUtil.GetLength(value)
            Return "E|Saved data changed; reopen the journal"
        EndIf
        Int remaining = StringUtil.GetLength(value) - offset
        Int take = remaining
        If take > 128
            take = 128
            Int nextByte = StringUtil.AsOrd(StringUtil.GetNthChar(value, offset + take))
            If nextByte < 0
                nextByte += 256
            EndIf
            While take > 0 && nextByte >= 128 && nextByte <= 191
                take -= 1
                nextByte = StringUtil.AsOrd(StringUtil.GetNthChar(value, offset + take))
                If nextByte < 0
                    nextByte += 256
                EndIf
            EndWhile
        EndIf
        Return "S|" + StringUtil.Substring(value, offset, take)
    ElseIf op == "B"
        If arg != "Role" && arg != "History" && arg != "SharedPersonal" && arg != "Personal" && arg != "Profile" && arg != "AIContext" && arg != "BondHistory"
            Return "E|Unknown draft field"
        EndIf
        PutWork(arg, "")
        Return "S|"
    ElseIf op == "D"
        Int separator = StringUtil.Find(arg, "|")
        If separator < 1
            Return "E|Invalid draft chunk"
        EndIf
        String field = StringUtil.Substring(arg, 0, separator)
        Bool replaceDraft = StringUtil.Substring(field, 0, 1) == "="
        If replaceDraft
            field = StringUtil.Substring(field, 1)
        EndIf
        If field != "Role" && field != "History" && field != "SharedPersonal" && field != "Personal" && field != "Profile" && field != "AIContext" && field != "BondHistory"
            Return "E|Unknown draft field"
        EndIf
        String value = StringUtil.Substring(arg, separator + 1)
        If !replaceDraft
            value = GetWork(field) + value
        EndIf
        If (field != "AIContext" && StringUtil.GetLength(value) > 2048) || (field == "AIContext" && StringUtil.GetLength(value) > 12000) || (field == "Role" && StringUtil.GetLength(value) > 96)
            Return "E|Draft exceeds its limit"
        EndIf
        PutWork(field, value)
        If !LP_FamilyState.ExactText(GetWork(field), value)
            Return "E|Could not verify draft chunk"
        EndIf
        Return "S|" + arg
    ElseIf op == "K"
        String file = SelectedFile()
        String familyId = JsonUtil.GetPathStringValue(file, "........id", "")
        String previousFamily = LP_FamilyState.Read("FamilyId")
        If (arg as Int) as String != arg || file == "" || !LP_FamilyState.Activate(file, familyId, GetWork("Role"), GetWork("History"), GetWork("SharedPersonal"), arg as Int)
            Return "E|Origin was not activated; reopen to check its state"
        EndIf
        Return OriginResult(player, previousFamily, familyId)
    ElseIf op == "X"
        String previousFamily = LP_FamilyState.Read("FamilyId")
        If (arg as Int) as String != arg || !LP_FamilyState.Deactivate(arg as Int)
            Return "E|Origin changed; reopen to check its state"
        EndIf
        Return OriginResult(player, previousFamily, "")
    ElseIf op == "P"
        If (arg as Int) as String != arg || !LP_FamilyState.SavePersonal(GetWork("Personal"), arg as Int)
            Return "E|Personal history changed; reopen to check its state"
        EndIf
        Return "S|" + LP_FamilyState.PersonalRevision()
    ElseIf op == "U"
        If (arg as Int) as String != arg || !LP_FamilyState.SaveProfile(GetWork("Profile"), arg as Int)
            Return "E|Player profile changed; reopen to check its state"
        EndIf
        StorageUtil.SetIntValue(player, "LivingPast.Profile.ProjectionDisabled", 0)
        Return "S|" + LP_FamilyState.ProfileRevision()
    ElseIf op == "T"
        If arg != "disable"
            Return "E|Invalid profile action"
        EndIf
        StorageUtil.SetIntValue(player, "LivingPast.Profile.ProjectionDisabled", 1)
        If StorageUtil.GetIntValue(player, "LivingPast.Profile.ProjectionDisabled", 0) != 1
            Return "E|Could not update profile projection"
        EndIf
        Return "S|disabled"
    ElseIf op == "H"
        Return RightsOperation(player, arg)
    ElseIf op == "Y"
        String file = SelectedFile()
        If file == "" || LP_FamilyState.Read("FamilyId") != JsonUtil.GetPathStringValue(file, "........id", "")
            Return "E|Activate this family first"
        EndIf
        Key houseKey = LP_FamilyPacks.AvailableKey(file)
        Int[] additional = LP_FamilyPacks.AdditionalOfficialKey(JsonUtil.GetPathStringValue(file, "........id", ""))
        Key extraKey = LP_FamilyPacks.AvailableAdditionalKey(file, additional)
        If !houseKey && !extraKey
            Return "E|No family key is available"
        EndIf
        If GiveKey(player, houseKey) && GiveKey(player, extraKey)
            Return "S|" + KeyStatus(player, file)
        EndIf
        Return "E|Could not deliver every available family key. Request again to retry."
    EndIf
    Return "E|Unknown request"
EndFunction
