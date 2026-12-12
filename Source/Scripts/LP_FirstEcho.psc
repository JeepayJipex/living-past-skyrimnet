Scriptname LP_FirstEcho Hidden
{One save-owned chronicle event. Public accounts and private source text share one commit revision.}

String Function RevisionKey() Global
    Return "LivingPast.FirstEcho.Revision"
EndFunction

Int Function Revision() Global
    Actor player = Game.GetPlayer()
    If !player
        Return -1
    EndIf
    Return StorageUtil.GetIntValue(player, RevisionKey(), 0)
EndFunction

String Function SlotKey(String field, Int slot) Global
    Return "LivingPast.FirstEcho." + field + slot
EndFunction

Bool Function ValidAccount(String value) Global
    Return LP_FamilyPacks.ValidText(value, 320) && LP_FamilyState.ReplaceText(value, " ", "") != ""
EndFunction

Bool Function Publish(Int expectedRevision, String companions, String circle, String privateTruth = "") Global
    If !ValidAccount(companions) || !ValidAccount(circle) || LP_FamilyState.ExactText(companions, circle)
        Return False
    EndIf
    If privateTruth != "" && !LP_FamilyPacks.ValidText(privateTruth, 320)
        Return False
    EndIf
    Return Change(expectedRevision, companions, circle, privateTruth, False)
EndFunction

Bool Function Retract(Int expectedRevision) Global
    If expectedRevision <= 0
        Return False
    EndIf
    Return Change(expectedRevision, "", "", "", True)
EndFunction

Bool Function Change(Int expectedRevision, String companions, String circle, String privateTruth, Bool retracting) Global
    Actor player = Game.GetPlayer()
    If !player || expectedRevision < 0 || expectedRevision >= 2147483647
        Return False
    EndIf
    ; A no-duplicates insertion acquires the save-local writer lock in one native call.
    String lockKey = "LivingPast.FirstEcho.Writer"
    If StorageUtil.IntListAdd(player, lockKey, 1, False) != 0
        Return False
    EndIf
    Bool committed = Commit(player, expectedRevision, companions, circle, privateTruth, retracting)
    StorageUtil.IntListClear(player, lockKey)
    Return committed
EndFunction

Bool Function Commit(Actor player, Int previous, String companions, String circle, String privateTruth, Bool retracting) Global
    If StorageUtil.GetIntValue(player, RevisionKey(), 0) != previous
        Return False
    EndIf
    Int oldSlot = LP_FamilyState.Slot(previous)
    Int revision = previous + 1
    Int slot = LP_FamilyState.Slot(revision)

    ClearSlot(player, slot)
    If !retracting && !Stage(player, slot, revision, companions, circle, privateTruth)
        ClearSlot(player, slot)
        Return False
    EndIf

    If StorageUtil.SetIntValue(player, RevisionKey(), revision) != revision
        ClearSlot(player, slot)
        Return False
    EndIf
    If oldSlot > 0
        ClearSlot(player, oldSlot)
    EndIf
    Return True
EndFunction

Bool Function Stage(Actor player, Int slot, Int revision, String companions, String circle, String privateTruth) Global
    String[] accounts = new String[2]
    accounts[0] = LP_FamilyState.Encode(companions)
    accounts[1] = LP_FamilyState.Encode(circle)
    String accountsKey = SlotKey("Accounts", slot)
    If !StorageUtil.StringListCopy(player, accountsKey, accounts)
        Return False
    EndIf
    String[] stored = StorageUtil.StringListToArray(player, accountsKey)
    If stored.Length != 2 || !LP_FamilyState.ExactText(stored[0], accounts[0]) || !LP_FamilyState.ExactText(stored[1], accounts[1])
        Return False
    EndIf
    String privateKey = SlotKey("PrivateTruth", slot)
    If privateTruth != ""
        StorageUtil.SetStringValue(player, privateKey, LP_FamilyState.Encode(privateTruth))
        If !LP_FamilyState.ExactText(LP_FamilyState.Decode(StorageUtil.GetStringValue(player, privateKey, "")), privateTruth)
            Return False
        EndIf
    EndIf
    Return StorageUtil.SetIntValue(player, SlotKey("Ready", slot), revision) == revision
EndFunction

Function ClearSlot(Actor player, Int slot) Global
    StorageUtil.UnsetIntValue(player, SlotKey("Ready", slot))
    StorageUtil.StringListClear(player, SlotKey("Accounts", slot))
    StorageUtil.UnsetStringValue(player, SlotKey("PrivateTruth", slot))
EndFunction
