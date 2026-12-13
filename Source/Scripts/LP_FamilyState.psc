Scriptname LP_FamilyState Hidden
{Save-scoped, double-buffered family origin and recipient projection.}

String Function ReplaceText(String value, String needle, String replacement) Global
    Int cursor = 0
    Int found = StringUtil.Find(value, needle)
    String result = ""
    While found >= 0
        If found > cursor
            result += StringUtil.Substring(value, cursor, found - cursor)
        EndIf
        result += replacement
        cursor = found + StringUtil.GetLength(needle)
        found = StringUtil.Find(value, needle, cursor)
    EndWhile
    If cursor < StringUtil.GetLength(value)
        result += StringUtil.Substring(value, cursor)
    EndIf
    Return result
EndFunction

String Function Encode(String value) Global
    value = ReplaceText(value, "%", "%25")
    value = ReplaceText(value, " ", "%20")
    value = ReplaceText(value, StringUtil.AsChar(9), "%09")
    value = ReplaceText(value, StringUtil.AsChar(10), "%0A")
    Return ReplaceText(value, StringUtil.AsChar(13), "%0D")
EndFunction

String Function Decode(String value) Global
    value = ReplaceText(value, "%20", " ")
    value = ReplaceText(value, "%09", StringUtil.AsChar(9))
    value = ReplaceText(value, "%0A", StringUtil.AsChar(10))
    value = ReplaceText(value, "%0D", StringUtil.AsChar(13))
    Return ReplaceText(value, "%25", "%")
EndFunction

Bool Function ExactText(String left, String right) Global
    Int size = StringUtil.GetLength(left)
    If size != StringUtil.GetLength(right)
        Return False
    EndIf
    Int index = 0
    While index < size
        If StringUtil.AsOrd(StringUtil.GetNthChar(left, index)) != StringUtil.AsOrd(StringUtil.GetNthChar(right, index))
            Return False
        EndIf
        index += 1
    EndWhile
    Return True
EndFunction

String Function SlotKey(String field, Int slot) Global
    Return "LivingPast.Family." + field + slot
EndFunction

Int Function Revision() Global
    Return StorageUtil.GetIntValue(Game.GetPlayer(), "LivingPast.Family.Revision", 0)
EndFunction

Int Function Slot(Int revision) Global
    If revision <= 0
        Return 0
    EndIf
    Return ((revision - 1) % 2) + 1
EndFunction

String Function Read(String field) Global
    Int active = Slot(Revision())
    If active == 0
        Return ""
    EndIf
    Return Decode(StorageUtil.GetStringValue(Game.GetPlayer(), SlotKey(field, active), ""))
EndFunction

Bool Function StageText(Actor player, String field, Int slot, String value) Global
    String keyName = SlotKey(field, slot)
    StorageUtil.SetStringValue(player, keyName, Encode(value))
    Return ExactText(Decode(StorageUtil.GetStringValue(player, keyName, "")), value)
EndFunction

Function ClearStagedMembers(Actor player, Int slot) Global
    Int index = 0
    String marker = SlotKey("MemberRevision", slot)
    While index < 16
        String keyName = "LivingPast.Family.Member" + slot + "." + index
        Actor member = StorageUtil.GetFormValue(player, keyName, None) as Actor
        If member
            StorageUtil.UnsetIntValue(member, marker)
        EndIf
        StorageUtil.UnsetFormValue(player, keyName)
        index += 1
    EndWhile
EndFunction

Bool Function Activate(String file, String familyId, String role, String history, String sharedPersonal, Int expectedRevision, Bool portable = False, LP_S0_PlayerAlias journal = None, String session = "") Global
    Actor player = Game.GetPlayer()
    Int previous = Revision()
    If !player || previous != expectedRevision || previous >= 2147483646
        Return False
    EndIf
    If !LP_FamilyPacks.ValidText(familyId, 96) || (!LP_FamilyPacks.ValidText(role, 96) && !(portable && role == "")) || StringUtil.GetLength(history) > 2048 || StringUtil.GetLength(sharedPersonal) > 2048
        Return False
    EndIf
    Int nextRevision = previous + 1
    Int target = Slot(nextRevision)
    ClearStagedMembers(player, target)
    If !StageText(player, "FamilyId", target, familyId) || !StageText(player, "FamilyName", target, JsonUtil.GetPathStringValue(file, "........name", "")) || !StageText(player, "FamilyContext", target, JsonUtil.GetPathStringValue(file, "........description", "")) || !StageText(player, "Role", target, role) || !StageText(player, "History", target, history) || !StageText(player, "SharedPersonal", target, sharedPersonal)
        Return False
    EndIf
    Int count = JsonUtil.PathCount(file, "........members")
    If count < 1 || count > 16
        Return False
    EndIf
    Int index = 0
    String marker = SlotKey("MemberRevision", target)
    While index < count
        Actor member = LP_FamilyPacks.ResolveMember(file, index)
        If member
            String memberKey = "LivingPast.Family.Member" + target + "." + index
            StorageUtil.SetFormValue(player, memberKey, member)
            If StorageUtil.GetFormValue(player, memberKey, None) != member
                Return False
            EndIf
            StorageUtil.SetIntValue(member, marker, nextRevision)
            If StorageUtil.GetIntValue(member, marker, 0) != nextRevision
                Return False
            EndIf
        EndIf
        index += 1
    EndWhile
    If Revision() != expectedRevision || (portable && (!journal || !journal.OwnsPortableSession(session)))
        Return False
    EndIf
    StorageUtil.SetIntValue(player, "LivingPast.Family.Revision", nextRevision)
    Return Revision() == nextRevision
EndFunction

Bool Function Deactivate(Int expectedRevision) Global
    Actor player = Game.GetPlayer()
    Int previous = Revision()
    If !player || previous != expectedRevision || previous >= 2147483646
        Return False
    EndIf
    Int nextRevision = previous + 1
    Int target = Slot(nextRevision)
    If !StageText(player, "FamilyId", target, "") || !StageText(player, "FamilyName", target, "") || !StageText(player, "FamilyContext", target, "") || !StageText(player, "Role", target, "") || !StageText(player, "History", target, "") || !StageText(player, "SharedPersonal", target, "")
        Return False
    EndIf
    StorageUtil.SetIntValue(player, "LivingPast.Family.Revision", nextRevision)
    Return Revision() == nextRevision
EndFunction
Function Reconcile() Global
    Actor player = Game.GetPlayer()
    Int revision = Revision()
    String familyId = Read("FamilyId")
    If !player || revision <= 0 || familyId == ""
        Return
    EndIf
    ClearStagedMembers(player, Slot(revision))
    String selected = LP_FamilyPacks.ActiveFile(player, familyId)
    If LP_FamilyPacks.IndexCount(player) < 0
        selected = LP_FamilyPacks.FindActiveFile(familyId)
    EndIf
    If selected == "" || Revision() != revision
        Return
    EndIf
    StorageUtil.SetStringValue(player, LP_FamilyPacks.CatalogKey("ActiveFile"), selected)
    Int index = 0
    Int active = Slot(revision)
    Int count = JsonUtil.PathCount(selected, "........members")
    String marker = SlotKey("MemberRevision", active)
    index = 0
    While index < count && Revision() == revision
        Actor member = LP_FamilyPacks.ResolveMember(selected, index)
        If member
            String memberKey = "LivingPast.Family.Member" + active + "." + index
            StorageUtil.SetFormValue(player, memberKey, member)
            If StorageUtil.GetFormValue(player, memberKey, None) == member
                StorageUtil.SetIntValue(member, marker, revision)
            EndIf
        EndIf
        index += 1
    EndWhile
EndFunction
Int Function PersonalRevision() Global
    Return StorageUtil.GetIntValue(Game.GetPlayer(), "LivingPast.Personal.Revision", 0)
EndFunction

String Function ReadPersonal() Global
    Int active = Slot(PersonalRevision())
    If active == 0
        Return ""
    EndIf
    Return Decode(StorageUtil.GetStringValue(Game.GetPlayer(), "LivingPast.Personal.History" + active, ""))
EndFunction

Bool Function HasPersonal() Global
    Int active = Slot(PersonalRevision())
    Return active > 0 && StorageUtil.GetStringValue(Game.GetPlayer(), "LivingPast.Personal.History" + active, "") != ""
EndFunction

Bool Function SavePersonal(String history, Int expectedRevision, LP_S0_PlayerAlias journal = None, String session = "") Global
    Actor player = Game.GetPlayer()
    Int previous = PersonalRevision()
    If !player || previous != expectedRevision || previous >= 2147483646 || StringUtil.GetLength(history) > 2048
        Return False
    EndIf
    Int nextRevision = previous + 1
    String field = "LivingPast.Personal.History" + Slot(nextRevision)
    StorageUtil.SetStringValue(player, field, Encode(history))
    If !ExactText(Decode(StorageUtil.GetStringValue(player, field, "")), history) || PersonalRevision() != previous || (journal && !journal.OwnsPortableSession(session))
        Return False
    EndIf
    StorageUtil.SetIntValue(player, "LivingPast.Personal.Revision", nextRevision)
    Return PersonalRevision() == nextRevision
EndFunction
Int Function ProfileRevision() Global
    Return StorageUtil.GetIntValue(Game.GetPlayer(), "LivingPast.Profile.Revision", 0)
EndFunction

String Function ReadProfile() Global
    Int active = Slot(ProfileRevision())
    If active == 0
        Return ""
    EndIf
    Return Decode(StorageUtil.GetStringValue(Game.GetPlayer(), "LivingPast.Profile.Text" + active, ""))
EndFunction

Bool Function SaveProfile(String profile, Int expectedRevision, LP_S0_PlayerAlias journal = None, String session = "") Global
    Actor player = Game.GetPlayer()
    Int previous = ProfileRevision()
    If !player || previous != expectedRevision || previous >= 2147483646 || StringUtil.GetLength(profile) > 2048
        Return False
    EndIf
    Int nextRevision = previous + 1
    String field = "LivingPast.Profile.Text" + Slot(nextRevision)
    StorageUtil.SetStringValue(player, field, Encode(profile))
    If !ExactText(Decode(StorageUtil.GetStringValue(player, field, "")), profile) || ProfileRevision() != previous || (journal && !journal.OwnsPortableSession(session))
        Return False
    EndIf
    StorageUtil.SetIntValue(player, "LivingPast.Profile.Revision", nextRevision)
    Return ProfileRevision() == nextRevision
EndFunction
