Scriptname LP_Relationships Hidden
{Optional SkyrimNet Relationships 2.6.1 bridge. This is the only script that references SNRom_Bridge.}

Quest Function GetBridgeQuest() Global
    If SKSE.GetPluginVersion("SkyrimNetRelationships") != 0x02060010
        Return None
    EndIf
    If Game.IsPluginInstalled("SNRom_Integration.esp")
        Return Game.GetFormFromFile(0xD62, "SNRom_Integration.esp") as Quest
    ElseIf Game.IsPluginInstalled("SNRom_Integration.esl")
        Return Game.GetFormFromFile(0xD62, "SNRom_Integration.esl") as Quest
    EndIf
    Return None
EndFunction

String Function EnabledKey() Global
    Return "LivingPast.Relationships.Enabled"
EndFunction

String Function KeyFor(String bondId, String field) Global
    Return "LivingPast.Relationships." + field + "." + bondId
EndFunction

String Function Store(String playthrough) Global
    If playthrough == "" || StorageUtil.GetIntValue(None, "SNRom_SessionId", 0) <= 0
        Return ""
    EndIf
    Int decision = StorageUtil.GetIntValue(None, "SNRom_SaveId", 0)
    String activeStore = SNRom_Bridge.StoreFile()
    String legacy = SNRom_Bridge.LegacyStoreFile()
    If (decision == 1 && activeStore == legacy) || (decision == 2 && activeStore == legacy + "_" + playthrough)
        Return activeStore
    EndIf
    Return ""
EndFunction

String Function Standing(Actor subject, SNRom_Bridge bridge) Global
    Int tier = SNRom_Bridge.TierForPoints(SNRom_Bridge.PointsOf(subject))
    If tier >= 4
        Return bridge.ShownTierName(subject, tier)
    EndIf
    Return SNRom_Bridge.TierName(tier)
EndFunction

String Function Pack(String value) Global
    Return LP_FamilyBridge.FrameField(value)
EndFunction

String Function Roster(Actor player, Int cursor, SNRom_Bridge bridge) Global
    Int total = StorageUtil.FormListCount(None, "SNRom_Roster")
    If cursor < 0 || cursor > total
        Return "E|The Relationships roster changed. Refresh it before continuing."
    EndIf
    Int endAt = cursor + 8
    Int skipped = 0
    String rows = ""
    While cursor < total && cursor < endAt
        Actor subject = StorageUtil.FormListGet(None, "SNRom_Roster", cursor) as Actor
        String bondId = LP_Bonds.Id(subject)
        If bondId == "" || !SNRom_Bridge.IsEnrolled(subject)
            skipped += 1
        ElseIf StorageUtil.GetIntValue(player, KeyFor(bondId, "Detached"), 0) == 0
            rows += Pack(bondId) + Pack(LP_Bonds.NameOf(subject)) + Pack(Standing(subject, bridge))
        EndIf
        cursor += 1
    EndWhile
    If cursor >= total
        cursor = -1
    EndIf
    Return "S|" + Pack(cursor as String) + Pack(total as String) + Pack(skipped as String) + rows
EndFunction

String Function ReadState(Actor player, String bondId, Actor subject, String activeStore, String playthrough, SNRom_Bridge bridge) Global
    Bool enrolled = SNRom_Bridge.IsEnrolled(subject)
    String flag = "0"
    String standingName = ""
    If enrolled
        flag = "1"
        standingName = Standing(subject, bridge)
        StorageUtil.SetIntValue(player, KeyFor(bondId, "SeenEnrolled"), 1)
    EndIf
    String history = SNRom_Bridge.StoreGetText(subject, "History", activeStore)
    String lastShared = ""
    If StorageUtil.GetStringValue(player, KeyFor(bondId, "Playthrough"), "") == playthrough && StorageUtil.GetStringValue(player, KeyFor(bondId, "Store"), "") == activeStore
        lastShared = LP_FamilyState.Decode(StorageUtil.GetStringValue(player, KeyFor(bondId, "Shared"), ""))
    EndIf
    Return "S|" + Pack(flag) + Pack(standingName) + Pack(history) + Pack(lastShared) + Pack(StorageUtil.GetIntValue(player, KeyFor(bondId, "Detached"), 0) as String)
EndFunction

String Function WriteHistory(Actor player, Actor subject, String bondId, String payload, SNRom_Bridge bridge, String activeStore, String playthrough, LP_S0_PlayerAlias journal, String sessionId) Global
    Int revEnd = StringUtil.Find(payload, "|")
    Int sizeEnd = StringUtil.Find(payload, "|", revEnd + 1)
    If revEnd < 1 || sizeEnd <= revEnd + 1
        Return "E|Invalid Relationships request."
    EndIf
    Int rev = StringUtil.Substring(payload, 0, revEnd) as Int
    Int expectedSize = StringUtil.Substring(payload, revEnd + 1, sizeEnd - revEnd - 1) as Int
    Int shareStart = sizeEnd + 1 + expectedSize
    If rev <= 0 || rev != LP_Bonds.Revision(player, bondId) || expectedSize < 0 || expectedSize > 400 || shareStart >= StringUtil.GetLength(payload)
        Return "E|The saved bond changed or has an invalid Relationships preview."
    EndIf
    String expected = ""
    If expectedSize > 0
        expected = StringUtil.Substring(payload, sizeEnd + 1, expectedSize)
    EndIf
    String preview = StringUtil.Substring(payload, shareStart)
    If StringUtil.GetLength(preview) > 400 || StringUtil.Find(preview, "{") >= 0 || StringUtil.Find(preview, "}") >= 0 || subject.IsDead() || subject.IsCommandedActor() || !bridge.IsPerson(subject)
        Return "E|This character or preview cannot be shared with Relationships."
    EndIf
    Bool enrolled = SNRom_Bridge.IsEnrolled(subject)
    If !enrolled && (StorageUtil.GetIntValue(player, KeyFor(bondId, "SeenEnrolled"), 0) == 1 || StorageUtil.GetIntValue(subject, "SNRom_NoAutoEnroll", 0) != 0)
        Return "E|This character was removed from Relationships. Use its dashboard if you want to enroll them again."
    EndIf
    String currentHistory = SNRom_Bridge.StoreGetText(subject, "History", activeStore)
    Bool samePreview = LP_FamilyState.ExactText(preview, currentHistory)
    If !samePreview && !LP_FamilyState.ExactText(expected, currentHistory)
        Return "E|Relationships history changed. Reopen this bond and review both versions."
    EndIf
    If !samePreview && enrolled && bridge.SeedReadInFlight()
        Return "E|Relationships is reading a record. The local bond is saved. Try syncing again after it finishes."
    EndIf
    If !journal.CanSyncRelationships(sessionId) || SNRom_Bridge.PlaythroughId() != playthrough || Store(playthrough) != activeStore
        Return "E|The active playthrough changed. Reopen the journal before syncing."
    EndIf
    If !samePreview
        Float shareStarted = Utility.GetCurrentRealTime()
        bridge.SetPlayerHistory(subject, preview)
        Debug.Trace("[LivingPast performance] relationships_history_ms=" + ((Utility.GetCurrentRealTime() - shareStarted) * 1000.0))
    EndIf
    If !journal.CanSyncRelationships(sessionId) || SNRom_Bridge.PlaythroughId() != playthrough || Store(playthrough) != activeStore
        Return "E|The playthrough changed during the transfer. Reopen to check Relationships before retrying."
    EndIf
    If !LP_FamilyState.ExactText(SNRom_Bridge.StoreGetText(subject, "History", activeStore), preview)
        Return "E|Relationships history could not be verified. The local bond is saved."
    EndIf
    StorageUtil.SetStringValue(player, KeyFor(bondId, "Playthrough"), playthrough)
    StorageUtil.SetStringValue(player, KeyFor(bondId, "Store"), activeStore)
    StorageUtil.SetStringValue(player, KeyFor(bondId, "Shared"), LP_FamilyState.Encode(preview))
    If !SNRom_Bridge.IsEnrolled(subject)
        Float enrollStarted = Utility.GetCurrentRealTime()
        String refusal = bridge.EnrollByHand(subject)
        Debug.Trace("[LivingPast performance] relationships_enroll_ms=" + ((Utility.GetCurrentRealTime() - enrollStarted) * 1000.0))
        If !SNRom_Bridge.IsEnrolled(subject)
            Return "E|Relationships history is saved, but enrollment was not verified. " + refusal
        EndIf
    EndIf
    If !journal.CanSyncRelationships(sessionId) || SNRom_Bridge.PlaythroughId() != playthrough || Store(playthrough) != activeStore
        Return "E|The playthrough changed during enrollment. Reopen to check Relationships before retrying."
    EndIf
    Int slot = LP_FamilyState.Slot(rev)
    String fullShare = LP_FamilyState.Decode(LP_Bonds.Field(player, bondId, "Nature" + slot))
    String story = LP_FamilyState.Decode(LP_Bonds.Field(player, bondId, "History" + slot))
    If story != ""
        fullShare += ": " + story
    EndIf
    fullShare = LP_FamilyState.ReplaceText(LP_FamilyState.ReplaceText(fullShare, "{", "("), "}", ")")
    If LP_FamilyState.ExactText(preview, fullShare)
        StorageUtil.SetIntValue(player, KeyFor(bondId, "FullShareRevision"), rev)
    Else
        StorageUtil.UnsetIntValue(player, KeyFor(bondId, "FullShareRevision"))
    EndIf
    Return ReadState(player, bondId, subject, activeStore, playthrough, bridge)
EndFunction

String Function Run(String arg, LP_S0_PlayerAlias journal, String sessionId) Global
    Actor player = Game.GetPlayer()
    String operation = StringUtil.Substring(arg, 0, 1)
    String payload = StringUtil.Substring(arg, 1)
    If operation == "I"
        If payload == "0" || payload == "1"
            If !journal.SetRelationshipsMode(sessionId, payload == "1")
                Return "E|Could not change the journal's pause mode. Close and reopen before retrying."
            EndIf
            StorageUtil.SetIntValue(player, EnabledKey(), payload as Int)
        EndIf
        Return "S|" + (StorageUtil.GetIntValue(player, EnabledKey(), 0) as String)
    EndIf
    If StorageUtil.GetIntValue(player, EnabledKey(), 0) != 1
        Return "E|Relationships synchronization is disabled."
    EndIf
    ; SkyrimNet may refuse its playthrough call when another menu pauses the game.
    If !journal.CanSyncRelationships(sessionId)
        Return "E|Reopen the journal with synchronization enabled before calling Relationships."
    EndIf
    Quest questForm = GetBridgeQuest()
    If !questForm || !questForm.IsRunning()
        Return "E|Relationships is not ready. Try Refresh after it initializes."
    EndIf
    SNRom_Bridge bridge = questForm as SNRom_Bridge
    If !bridge || !SNRom_Bridge.ResolveBondFaction()
        Return "E|The Relationships 2.6.1 quest could not be bound."
    EndIf
    String playthrough = SNRom_Bridge.PlaythroughId()
    String activeStore = Store(playthrough)
    If activeStore == ""
        Return "E|Relationships has not identified this playthrough. Try Refresh after it initializes."
    EndIf
    StorageUtil.SetIntValue(player, "LivingPast.Relationships.ProjectionReady", 1)
    If operation == "P"
        Return Roster(player, payload as Int, bridge)
    EndIf
    Int separator = StringUtil.Find(payload, "|")
    String bondId = payload
    If separator >= 1
        bondId = StringUtil.Substring(payload, 0, separator)
    EndIf
    Actor subject = LP_Bonds.Resolve(bondId)
    If !subject
        Return "E|This character is unavailable for Relationships synchronization."
    EndIf
    If operation == "G" && separator < 0
        Return ReadState(player, bondId, subject, activeStore, playthrough, bridge)
    ElseIf operation == "T" && separator >= 1
        String setting = StringUtil.Substring(payload, separator + 1)
        If setting == "0" || setting == "1"
            StorageUtil.SetIntValue(player, KeyFor(bondId, "Detached"), setting as Int)
            Return ReadState(player, bondId, subject, activeStore, playthrough, bridge)
        EndIf
    ElseIf operation == "A" && separator >= 1 && StorageUtil.GetIntValue(player, KeyFor(bondId, "Detached"), 0) == 0
        Return WriteHistory(player, subject, bondId, StringUtil.Substring(payload, separator + 1), bridge, activeStore, playthrough, journal, sessionId)
    EndIf
    Return "E|This Relationships operation is unavailable."
EndFunction
