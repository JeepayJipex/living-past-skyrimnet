Scriptname LP_WritingQuest extends Quest
{Receives SkyrimNet callbacks using slots that survive save changes.}

String Function Registry()
    Return "LivingPast/Runtime/WritingRequests"
EndFunction

Bool Function HasAvailableSlot()
    String registryFile = Registry()
    Int slot = 0
    While slot < 32
        If JsonUtil.GetStringValue(registryFile, "slot" + slot, "") == ""
            Return True
        EndIf
        slot += 1
    EndWhile
    Return False
EndFunction

Bool Function StartRequest(String requestId, String contextJson)
    If requestId == "" || contextJson == ""
        Return False
    EndIf
    String registryFile = Registry()
    Int slot = 0
    While slot < 32 && JsonUtil.GetStringValue(registryFile, "slot" + slot, "") != ""
        slot += 1
    EndWhile
    If slot >= 32
        Debug.Trace("[LivingPast] No free writing callback slots")
        Return False
    EndIf
    String keyName = "slot" + slot
    JsonUtil.SetStringValue(registryFile, keyName, requestId)
    If JsonUtil.GetStringValue(registryFile, keyName, "") != requestId || !JsonUtil.Save(registryFile)
        JsonUtil.UnsetStringValue(registryFile, keyName)
        Return False
    EndIf
    Int result = SkyrimNetApi.SendCustomPromptToLLM("living_past_writing", "", contextJson, Self, "LP_WritingQuest", "OnWritingResponse" + slot)
    If result != 1
        JsonUtil.UnsetStringValue(registryFile, keyName)
        JsonUtil.Save(registryFile)
        Return False
    EndIf
    Return True
EndFunction

Function CancelRequest()
    ; Responses retain their original request IDs. The view drops cancelled IDs.
EndFunction

Function CompleteRequest(Int slot, String response, Int success)
    String registryFile = Registry()
    String keyName = "slot" + slot
    String requestId = JsonUtil.GetStringValue(registryFile, keyName, "")
    If requestId == ""
        Return
    EndIf
    JsonUtil.UnsetStringValue(registryFile, keyName)
    JsonUtil.Save(registryFile)
    Int eventHandle = ModEvent.Create("LivingPast_WritingResponse")
    If eventHandle
        ModEvent.PushString(eventHandle, requestId)
        ModEvent.PushString(eventHandle, response)
        ModEvent.PushInt(eventHandle, success)
        ModEvent.Send(eventHandle)
    EndIf
EndFunction

Function OnWritingResponse0(String response, Int success)
    CompleteRequest(0, response, success)
EndFunction

Function OnWritingResponse1(String response, Int success)
    CompleteRequest(1, response, success)
EndFunction

Function OnWritingResponse2(String response, Int success)
    CompleteRequest(2, response, success)
EndFunction

Function OnWritingResponse3(String response, Int success)
    CompleteRequest(3, response, success)
EndFunction

Function OnWritingResponse4(String response, Int success)
    CompleteRequest(4, response, success)
EndFunction

Function OnWritingResponse5(String response, Int success)
    CompleteRequest(5, response, success)
EndFunction

Function OnWritingResponse6(String response, Int success)
    CompleteRequest(6, response, success)
EndFunction

Function OnWritingResponse7(String response, Int success)
    CompleteRequest(7, response, success)
EndFunction

Function OnWritingResponse8(String response, Int success)
    CompleteRequest(8, response, success)
EndFunction

Function OnWritingResponse9(String response, Int success)
    CompleteRequest(9, response, success)
EndFunction

Function OnWritingResponse10(String response, Int success)
    CompleteRequest(10, response, success)
EndFunction

Function OnWritingResponse11(String response, Int success)
    CompleteRequest(11, response, success)
EndFunction

Function OnWritingResponse12(String response, Int success)
    CompleteRequest(12, response, success)
EndFunction

Function OnWritingResponse13(String response, Int success)
    CompleteRequest(13, response, success)
EndFunction

Function OnWritingResponse14(String response, Int success)
    CompleteRequest(14, response, success)
EndFunction

Function OnWritingResponse15(String response, Int success)
    CompleteRequest(15, response, success)
EndFunction

Function OnWritingResponse16(String response, Int success)
    CompleteRequest(16, response, success)
EndFunction

Function OnWritingResponse17(String response, Int success)
    CompleteRequest(17, response, success)
EndFunction

Function OnWritingResponse18(String response, Int success)
    CompleteRequest(18, response, success)
EndFunction

Function OnWritingResponse19(String response, Int success)
    CompleteRequest(19, response, success)
EndFunction

Function OnWritingResponse20(String response, Int success)
    CompleteRequest(20, response, success)
EndFunction

Function OnWritingResponse21(String response, Int success)
    CompleteRequest(21, response, success)
EndFunction

Function OnWritingResponse22(String response, Int success)
    CompleteRequest(22, response, success)
EndFunction

Function OnWritingResponse23(String response, Int success)
    CompleteRequest(23, response, success)
EndFunction

Function OnWritingResponse24(String response, Int success)
    CompleteRequest(24, response, success)
EndFunction

Function OnWritingResponse25(String response, Int success)
    CompleteRequest(25, response, success)
EndFunction

Function OnWritingResponse26(String response, Int success)
    CompleteRequest(26, response, success)
EndFunction

Function OnWritingResponse27(String response, Int success)
    CompleteRequest(27, response, success)
EndFunction

Function OnWritingResponse28(String response, Int success)
    CompleteRequest(28, response, success)
EndFunction

Function OnWritingResponse29(String response, Int success)
    CompleteRequest(29, response, success)
EndFunction

Function OnWritingResponse30(String response, Int success)
    CompleteRequest(30, response, success)
EndFunction

Function OnWritingResponse31(String response, Int success)
    CompleteRequest(31, response, success)
EndFunction
