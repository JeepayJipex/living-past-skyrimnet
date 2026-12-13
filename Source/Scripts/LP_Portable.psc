Scriptname LP_Portable Hidden
{Save-side validation and publication for journal copy and paste.}

Bool Function ProfileEnabled(Actor player) Global
    Return StorageUtil.GetIntValue(player, "LivingPast.Profile.ProjectionDisabled", 0) == 0
EndFunction

Bool Function CharacterEmpty(Actor player) Global
    Return LP_FamilyState.ReadPersonal() == "" && LP_FamilyState.ReadProfile() == "" && ProfileEnabled(player)
EndFunction

Int Function BondCount(Actor player) Global
    Return StorageUtil.StringListCount(player, LP_Bonds.IndexKey())
EndFunction

Int Function LegacyRevision(Actor player) Global
    Return StorageUtil.GetIntValue(player, LP_Legacy.RevisionKey(), 0)
EndFunction

Bool Function LegacyEmpty(Actor player) Global
    String[] rows = LP_Legacy.Snapshot(player, LegacyRevision(player))
    Return rows && NoEvents(rows)
EndFunction

Bool Function NoEvents(String[] rows) Global
    Int row = 1
    While row < rows.Length
        If rows[row] != "%00"
            Return False
        EndIf
        row += 9
    EndWhile
    Return True
EndFunction

String Function JournalState(Actor player) Global
    Return LP_FamilyState.PersonalRevision() + "|" + LP_FamilyState.ProfileRevision() + "|" + LP_FamilyState.Revision() + "|" + LegacyRevision(player) + "|" + BondCount(player) + "|" + (ProfileEnabled(player) as Int) + "|" + (CharacterEmpty(player) as Int) + "|" + ((LP_FamilyState.Read("FamilyId") == "") as Int) + "|" + (LegacyEmpty(player) as Int)
EndFunction

Bool Function Selected(String selection, Int index) Global
    Return StringUtil.Substring(selection, index, 1) == "1"
EndFunction

Bool Function CanStart(Actor player, String selection) Global
    If StringUtil.GetLength(selection) != 4 || selection == "0000"
        Return False
    EndIf
    Int index = 0
    While index < 4
        String digit = StringUtil.Substring(selection, index, 1)
        If digit != "0" && digit != "1"
            Return False
        EndIf
        index += 1
    EndWhile
    Return (!Selected(selection, 0) || CharacterEmpty(player)) && (!Selected(selection, 1) || LP_FamilyState.Read("FamilyId") == "") && (!Selected(selection, 2) || BondCount(player) == 0) && (!Selected(selection, 3) || LegacyEmpty(player))
EndFunction

String Function FamilyFile(String id) Global
    If LP_FamilyPacks.ValidId(id)
        Return LP_FamilyPacks.FindActiveFile(id)
    EndIf
    Return ""
EndFunction

String Function Character(Actor player, String payload, LP_S0_PlayerAlias journal, String session) Global
    String[] values = LP_Legacy.Parse(payload, 3)
    If !values || (values[2] != "0" && values[2] != "1") || !LP_Legacy.ValidText(values[0], 2048, True) || !LP_Legacy.ValidText(values[1], 2048, True)
        Return "E|Invalid character data."
    EndIf
    Int personal = LP_FamilyState.PersonalRevision()
    Int profile = LP_FamilyState.ProfileRevision()
    If !CharacterEmpty(player) || !journal.OwnsPortableSession(session)
        Return "E|My Character is already filled or the journal session ended."
    EndIf

    ; Disable before publishing any imported profile text.
    Bool disabled = values[2] == "0"
    If disabled
        StorageUtil.SetIntValue(player, "LivingPast.Profile.ProjectionDisabled", 1)
        If ProfileEnabled(player)
            Return "E|Could not save the disabled profile preference."
        EndIf
    EndIf
    String saved = ""
    If disabled
        saved = " The profile projection was disabled."
    EndIf
    If values[1] != ""
        If !journal.OwnsPortableSession(session) || !LP_FamilyState.SaveProfile(values[1], profile, journal, session)
            Return "E|Could not save the imported profile." + saved
        EndIf
        saved += " The profile text was saved."
    EndIf
    If values[0] != "" && (!journal.OwnsPortableSession(session) || !LP_FamilyState.SavePersonal(values[0], personal, journal, session))
        Return "E|Could not save the imported personal history." + saved
    EndIf
    Return "S|"
EndFunction

String Function Family(String payload, LP_S0_PlayerAlias journal, String session) Global
    String[] values = LP_Legacy.Parse(payload, 4)
    If !values || (values[1] != "" && !LP_Legacy.ValidText(values[1], 96)) || !LP_Legacy.ValidText(values[2], 2048, True) || !LP_Legacy.ValidText(values[3], 2048, True)
        Return "E|Invalid family data."
    EndIf
    String file = FamilyFile(values[0])
    Int revision = LP_FamilyState.Revision()
    If file == "" || LP_FamilyState.Read("FamilyId") != "" || !journal.OwnsPortableSession(session)
        Return "E|The family pack is unavailable, the chapter is filled, or the journal session ended."
    EndIf
    If !LP_FamilyState.Activate(file, values[0], values[1], values[2], values[3], revision, True, journal, session)
        Return "E|Could not publish the family origin."
    EndIf
    Return "S|"
EndFunction

String Function Bond(Actor player, String payload, Int imported, LP_S0_PlayerAlias journal, String session) Global
    String[] values = LP_Legacy.Parse(payload, 4)
    If !values || !LP_Legacy.SpecificId("@" + values[0]) || !LP_Legacy.ValidText(values[3], 2048, True)
        Return "E|Invalid bond data."
    EndIf
    If !LP_Bonds.Resolve(values[0]) || (values[1] == "custom" && !LP_Legacy.ValidText(values[2], 96)) || (values[1] != "custom" && values[2] != "") || LP_Bonds.NatureOf(values[1], values[2]) == ""
        Return "E|A bond character is unavailable or the bond nature is invalid."
    EndIf
    Int revision = LP_Bonds.Revision(player, values[0])
    If revision > 0 || imported >= 128 || BondCount(player) != imported || !journal.OwnsPortableSession(session)
        Return "E|My Bonds changed or the journal session ended."
    EndIf
    Return LP_Bonds.Commit(player, values[0], revision, values[1], values[2], values[3], journal, session)
EndFunction

Bool Function StageEvent(String[] rows, Int index, Int revision, String payload) Global
    String[] values = LP_Legacy.Parse(payload, 10)
    If !rows || index < 0 || index >= 12 || revision < 0 || revision >= 2147483647 || !values || values[0] != "0" || values[1] != "" || !LP_Legacy.ValidEvent(values, "|")
        Return False
    EndIf
    Int row = 1 + index * 9
    rows[row] = (index + 1) as String
    Int column = 1
    While column < 9
        rows[row + column] = LP_Legacy.EncodeCell(values[column + 1])
        column += 1
    EndWhile
    Return True
EndFunction

String Function PublishLegacy(Actor player, String[] rows, Int count, Int previous, LP_S0_PlayerAlias journal, String session) Global
    If count < 1 || count > 12 || previous >= 2147483647 || LegacyRevision(player) != previous || !LegacyEmpty(player) || !journal.OwnsPortableSession(session)
        Return "E|My Legacy changed or the journal session ended."
    EndIf
    ; Use the inactive buffer and keep every regenerated event ID in range.
    Int revision = previous + 1
    If revision < 12
        revision += ((13 - revision) / 2) * 2
    EndIf
    rows[0] = revision as String
    String error = LP_Legacy.Stage(player, rows, revision, journal, session)
    If error != ""
        Return "E|" + error
    EndIf
    If LegacyRevision(player) != previous || !journal.OwnsPortableSession(session)
        Return "E|The journal session ended before publication."
    EndIf
    If StorageUtil.SetIntValue(player, LP_Legacy.RevisionKey(), revision) != revision
        Return "E|Could not publish My Legacy."
    EndIf
    Return "S|"
EndFunction
