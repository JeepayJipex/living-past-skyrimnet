Scriptname LP_S0_PlayerAlias extends ReferenceAlias
{Living Past Stage 0-B bridge.}

int viewId
string familySession = ""
int familySequence = 0
bool familyOperationBusy
bool familyInitializing
bool bondSession
bool legacySession
bool portableSession
String portableSelection
String portableRecord
Int portableBondsAdded
Int portableLegacyRevision
Int portableLegacyCount
String[] portableRows
string legacyDraft
string legacyOperationId
bool openingJournal
bool relationshipsLiveMode
Actor openingTarget

Event OnInit()
    Setup()
EndEvent

Event OnPlayerLoadGame()
    Setup()
EndEvent

Function Setup()
    legacyOperationId = ""
    familySession = ""
    familySequence = 0
    bondSession = False
    legacySession = False
    ResetPortable()
    legacyDraft = ""
    openingJournal = False
    relationshipsLiveMode = False
    openingTarget = None
    familyOperationBusy = True
    familyInitializing = True
    UnregisterForKey(210)
    RegisterForKey(210) ; Insert (DirectInput)
    RegisterForModEvent("Magelight_ViewDomReady", "OnLivingPastDomReady")
    RegisterForModEvent("Magelight_UIModeEntered", "OnLivingPastDomReady")
    RegisterForModEvent("Magelight_UIModeExited", "OnPortableExited")
    RegisterForModEvent("Magelight_JS_lpEvent", "OnLivingPastEvent")
    RegisterForModEvent("Magelight_JS_lpClose", "OnLivingPastClose")
    RegisterForModEvent("LivingPast_WritingResponse", "OnWritingResponse")
    LP_FamilyBridge.Reset()
    StorageUtil.UnsetIntValue(Game.GetPlayer(), "LivingPast.Relationships.ProjectionReady")
    If viewId != 0
        Magelight.Call(viewId, "lpGameLoaded", "")
    EndIf
    viewId = 0
    ; Adopt the manifest before the view opens or the reconciliation can yield.
    Connect()
    LP_FamilyPacks.ClearIndex(Game.GetPlayer())
    LP_FamilyState.Reconcile()
    familyInitializing = False
    familyOperationBusy = False
    If viewId != 0
        AnnounceBridge()
    Else
        Connect()
    EndIf
EndFunction

Function Connect(int readyView = 0)
    If !Magelight.IsReady() || !Magelight.RegisterMod("LivingPast", "Living Past")
        Debug.Trace("[LivingPast] Magelight registration unavailable")
        Return
    EndIf
    int foundView = readyView
    If foundView == 0
        foundView = Magelight.FindView("LivingPast", "livingpastjournal")
    EndIf
    If foundView == 0
        Debug.Trace("[LivingPast] View unavailable: " + Magelight.GetLastError("LivingPast"))
        Return
    EndIf
    bool eventReady = Magelight.RegisterListener(foundView, "lpEvent")
    bool closeReady = Magelight.RegisterListener(foundView, "lpClose")
    If !eventReady || !closeReady
        Debug.Trace("[LivingPast] Listener registration failed: " + Magelight.GetLastError("LivingPast"))
        Return
    EndIf
    viewId = foundView
    AnnounceBridge()
EndFunction

Function AnnounceBridge()
    If familyInitializing
        Magelight.Call(viewId, "lpBridgePending", "")
    Else
        Magelight.Call(viewId, "lpBridgeReady", "")
        Debug.Trace("[LivingPast] Bridge ready for view " + viewId)
    EndIf
EndFunction

Event OnKeyDown(Int keyCode)
    If keyCode != 210 || openingJournal || Utility.IsInMenuMode() || Magelight.IsUIModeActive()
        Return
    EndIf
    openingJournal = True
    openingTarget = None
    If viewId == 0
        ; One registration attempt per explicit press. Setup can have run before Magelight was ready.
        Connect()
    EndIf
    If viewId != 0 && !Magelight.IsUIModeActive()
        ; Capture before Magelight takes focus and pauses the game. The bridge can still be preparing.
        openingTarget = Game.GetCurrentCrosshairRef() as Actor
        relationshipsLiveMode = RelationshipsAvailable() && StorageUtil.GetIntValue(Game.GetPlayer(), "LivingPast.Relationships.Enabled", 0) == 1
        If !Magelight.RequestUIMode(viewId, !relationshipsLiveMode)
            relationshipsLiveMode = False
            openingTarget = None
            Debug.Trace("[LivingPast] Could not open journal: " + Magelight.GetLastError("LivingPast"))
        EndIf
    EndIf
    openingJournal = False
EndEvent

Event OnLivingPastDomReady(string eventName, string strArg, float numArg, Form sender)
    If (strArg == "LivingPast" || StringUtil.Find(strArg, "LivingPast|") == 0) && numArg > 0.0
        Connect(numArg as int)
    EndIf
EndEvent

Event OnPortableExited(String eventName, String strArg, Float numArg, Form sender)
    If portableSession && (numArg as Int) == viewId
        ResetPortable()
    EndIf
EndEvent

Event OnLivingPastEvent(string eventName, string frame, float numArg, Form sender)
    If (numArg as int) == viewId && StringUtil.Substring(frame, 0, 2) == "5|"
        FamilyEvent(frame)
    EndIf
EndEvent

Event OnLivingPastClose(string eventName, string strArg, float numArg, Form sender)
    If numArg as int != viewId
        Return
    EndIf
    familySession = ""
    familySequence = 0
    bondSession = False
    legacySession = False
    ResetPortable()
    legacyDraft = ""
    openingTarget = None
    LP_WritingQuest writer = GetOwningQuest() as LP_WritingQuest
    If writer
        writer.CancelRequest()
    EndIf
    LP_FamilyBridge.Reset()
    If Magelight.GetUIModeView() == viewId
        Magelight.ReleaseUIMode("LivingPast")
    EndIf
    If Magelight.IsVisible(viewId)
        Magelight.ShowView(viewId, False)
    EndIf
EndEvent

Bool Function RelationshipsAvailable()
    Return SKSE.GetPluginVersion("SkyrimNetRelationships") == 0x02060010 && (Game.IsPluginInstalled("SNRom_Integration.esp") || Game.IsPluginInstalled("SNRom_Integration.esl"))
EndFunction

Bool Function OwnsBondSession(String sessionId)
    Return !familyInitializing && bondSession && familySession == sessionId && Magelight.GetUIModeView() == viewId && Magelight.IsVisible(viewId)
EndFunction

Bool Function SetRelationshipsMode(String sessionId, Bool enabled)
    If !OwnsBondSession(sessionId) || !Magelight.RequestUIMode(viewId, !enabled)
        Return False
    EndIf
    relationshipsLiveMode = enabled
    Return True
EndFunction

Bool Function CanSyncRelationships(String sessionId)
    Return relationshipsLiveMode && OwnsBondSession(sessionId)
EndFunction

Function FamilyEvent(string frame)
    If !Magelight.IsVisible(viewId) || StringUtil.GetLength(frame) < 32
        Return
    EndIf
    string id = StringUtil.Substring(frame, 2, 20)
    string op = StringUtil.Substring(frame, 23, 1)
    int i = 0
    While i < 20
        string c = StringUtil.Substring(id, i, 1)
        If (i < 16 && StringUtil.Find("0123456789abcdef", c) < 0) || (i >= 16 && StringUtil.Find("0123456789", c) < 0)
            Return
        EndIf
        i += 1
    EndWhile
    string digits = StringUtil.Substring(frame, 27, 4)
    i = 0
    While i < 4
        If StringUtil.Find("0123456789", StringUtil.Substring(digits, i, 1)) < 0
            Return
        EndIf
        i += 1
    EndWhile
    int count = digits as int
    If StringUtil.Substring(frame, 22, 1) != "|" || StringUtil.Substring(frame, 24, 3) != "|Q|" || StringUtil.Substring(frame, 31, 1) != "|" || count > 1200 || StringUtil.GetLength(frame) != 32 + count
        Return
    EndIf
    string session = StringUtil.Substring(id, 0, 16)
    int sequence = StringUtil.Substring(id, 16, 4) as int
    If familyInitializing || familyOperationBusy
        ; The operation did not consume this sequence. The view must start a fresh handshake.
        SendFamilyResponse(id, op, "E", "BRIDGE_BUSY")
        Return
    EndIf
    String arg = StringUtil.Substring(frame, 32)
    If op == "O" && sequence == 1
        familySession = session
        familySequence = 1
        If legacySession || arg == "legacy"
            familyOperationBusy = True
            StorageUtil.UnsetStringValue(Game.GetPlayer(), LP_FamilyBridge.Temp("AIContext"))
            familyOperationBusy = False
        EndIf
        ResetPortable()
        portableSession = arg == "portable"
        If portableSession
            bondSession = False
            legacySession = False
            legacyDraft = ""
            SendFamilyResponse(id, op, "S", "")
            Return
        EndIf
        bondSession = arg == "bonds"
        legacySession = arg == "legacy"
        legacyDraft = ""
        If legacySession
            SendFamilyResponse(id, op, "S", "")
            Return
        EndIf
        If bondSession
            familyOperationBusy = True
            LP_FamilyBridge.Reset()
            Int version = SKSE.GetPluginVersion("SkyrimNetRelationships")
            familyOperationBusy = False
            SendFamilyResponse(id, op, "S", version as String)
            Return
        EndIf
    ElseIf session == familySession && sequence == familySequence + 1
        familySequence = sequence
    Else
        SendFamilyResponse(id, op, "E", "BRIDGE_SESSION")
        Return
    EndIf
    If portableSession || op == "C"
        If !OwnsPortableSession(session)
            SendFamilyResponse(id, op, "E", "BRIDGE_SESSION")
            Return
        EndIf
        familyOperationBusy = True
        String portableResult = RunPortable(op, arg, session)
        familyOperationBusy = False
        If familySession == session
            SendFamilyResponse(id, op, StringUtil.Substring(portableResult, 0, 1), StringUtil.Substring(portableResult, 2))
        EndIf
        Return
    EndIf
    If op == "E"
        If !legacySession
            SendFamilyResponse(id, op, "E", "This operation is unavailable in this chapter.")
            Return
        EndIf
        RunLegacyEvent(id, arg, session, count)
        Return
    EndIf
    If legacySession && !IsLegacyWritingOperation(op, arg)
        SendFamilyResponse(id, op, "E", "This operation is unavailable in this chapter.")
        Return
    EndIf
    If op == "N"
        familyOperationBusy = True
        LP_WritingQuest writer = GetOwningQuest() as LP_WritingQuest
        string writingContext = LP_FamilyBridge.GetWork("AIContext")
        StorageUtil.UnsetStringValue(Game.GetPlayer(), LP_FamilyBridge.Temp("AIContext"))
        If writer && !writer.HasAvailableSlot()
            familyOperationBusy = False
            SendFamilyResponse(id, op, "E", "The Scribe cannot generate: all 32 request slots are occupied. You can continue writing manually. See the Living Past documentation for recovery.")
            Return
        EndIf
        Bool started = writer && writer.StartRequest(id, writingContext)
        familyOperationBusy = False
        If !started
            SendFamilyResponse(id, op, "E", "Writing assistant is unavailable or still finishing a request.")
        EndIf
        Return
    EndIf
    If (op == "J" && !bondSession) || (bondSession && op != "J" && op != "B" && op != "D")
        SendFamilyResponse(id, op, "E", "This operation is unavailable in this chapter.")
        Return
    EndIf
    float operationStart = Utility.GetCurrentRealTime()
    familyOperationBusy = True
    string response
    If op == "J" && StringUtil.Substring(arg, 0, 1) == "Z"
        ; Keep the optional script out of the core path. The DLL version is the v2.6.1 SKSE build.
        If RelationshipsAvailable()
            response = LP_Relationships.Run(StringUtil.Substring(arg, 1), Self, session)
        Else
            response = "E|Relationships 2.6.1 with the integration plugin is required."
        EndIf
    ElseIf op == "J"
        response = LP_Bonds.Run(arg, openingTarget)
    Else
        response = LP_FamilyBridge.Run(op, arg)
    EndIf
    familyOperationBusy = False
    string status = StringUtil.Substring(response, 0, 1)
    string value = StringUtil.Substring(response, 2)
    string outcome = " response_status=" + status
    ; These replies contain only fixed outcomes and revisions.
    If op == "H" || op == "K" || op == "X"
        outcome += " outcome=" + value
    ElseIf op == "J" && arg != ""
        outcome += " bond_operation=" + StringUtil.Substring(arg, 0, 1)
    EndIf
    Debug.Trace("[LivingPast performance] op=" + op + " papyrus_ms=" + ((Utility.GetCurrentRealTime() - operationStart) * 1000.0) + " request_bytes=" + count + outcome)
    SendFamilyResponse(id, op, status, value)
EndFunction


Bool Function IsLegacyWritingOperation(String op, String arg)
    If op == "B"
        Return LP_FamilyState.ExactText(arg, "AIContext")
    ElseIf op == "D"
        Int size = StringUtil.GetLength(arg)
        Return size > 10 && size <= 1034 && LP_FamilyState.ExactText(StringUtil.Substring(arg, 0, 10), "AIContext|")
    EndIf
    Return op == "N" && arg == ""
EndFunction

Bool Function OwnsLegacySession(String session)
    Bool visible = Magelight.IsVisible(viewId)
    Return visible && !familyInitializing && familySession == session && (legacySession || (portableSelection != "" && OwnsPortableSession(session)))
EndFunction

Function RunLegacyEvent(String id, String arg, String session, Int requestBytes)
    If familyOperationBusy || !legacySession || familySession != session
        SendFamilyResponse(id, "E", "E", "BRIDGE_SESSION")
        Return
    EndIf
    familyOperationBusy = True
    legacyOperationId = id
    Float started = Utility.GetCurrentRealTime()
    String result = "E|This event operation is unavailable."
    String command = StringUtil.Substring(arg, 0, 1)
    String value = StringUtil.Substring(arg, 1)
    Actor player = Game.GetPlayer()
    If player && OwnsLegacySession(session)
        If command == "L" && value == ""
            result = LP_Legacy.List(player)
        ElseIf command == "R" || command == "A"
            result = LP_Legacy.Read(player, value, command == "A")
        ElseIf command == "G" && value == ""
            result = LP_Legacy.AudienceContext(player)
        ElseIf command == "Q" && value == ""
            result = LP_Bonds.Discover(player, openingTarget)
        ElseIf command == "T" && value != "" && value == (value as Int) as String
            result = LP_Bonds.ListBonds(player, value as Int, True)
        ElseIf command == "N"
            result = LP_Legacy.RecipientLabel(value)
        ElseIf command == "B"
            legacyDraft = ""
            result = "S|"
        ElseIf command == "D" && StringUtil.GetLength(legacyDraft) + StringUtil.GetLength(value) <= 5211
            legacyDraft += value
            result = "S|" + value
        ElseIf command == "S" && value == ""
            String payload = legacyDraft
            legacyDraft = ""
            result = LP_Legacy.Commit(player, payload, False, Self, session)
        ElseIf command == "X"
            result = LP_Legacy.Commit(player, value, True, Self, session)
        EndIf
    EndIf
    If legacyOperationId == id
        legacyOperationId = ""
        familyOperationBusy = False
    EndIf
    String status = StringUtil.Substring(result, 0, 1)
    Debug.Trace("[LivingPast performance] op=E legacy_operation=" + command + " papyrus_ms=" + ((Utility.GetCurrentRealTime() - started) * 1000.0) + " request_bytes=" + requestBytes + " response_bytes=" + (StringUtil.GetLength(result) - 2) + " response_status=" + status)
    If familySession == session
        SendFamilyResponse(id, "E", status, StringUtil.Substring(result, 2))
    EndIf
EndFunction

Function ResetPortable()
    portableSession = False
    portableSelection = ""
    portableRecord = ""
    portableBondsAdded = 0
    portableLegacyRevision = 0
    portableLegacyCount = 0
    portableRows = None
EndFunction

Bool Function OwnsPortableSession(String session)
    Return portableSession && !familyInitializing && familySession == session && Magelight.GetUIModeView() == viewId && Magelight.IsVisible(viewId)
EndFunction

String Function RunPortable(String op, String arg, String session)
    Actor player = Game.GetPlayer()
    If !player
        Return "E|Player unavailable."
    EndIf
    String command = StringUtil.Substring(arg, 0, 1)
    String value = StringUtil.Substring(arg, 1)

    ; The portable session exposes only these read paths from existing chapters.
    If op == "L" && portableSelection == ""
        Return LP_FamilyBridge.Run(op, arg)
    ElseIf op == "J" && portableSelection == ""
        If command == "L" && value != "" && value == (value as Int) as String
            Return LP_Bonds.ListBonds(player, value as Int)
        ElseIf command == "R" && LP_Bonds.Revision(player, value) > 0
            Return LP_Bonds.ReadBond(player, value)
        EndIf
    ElseIf op == "E" && portableSelection == ""
        If command == "L" && value == ""
            Return LP_Legacy.List(player)
        ElseIf command == "R" || command == "A"
            Return LP_Legacy.Read(player, value, command == "A")
        EndIf
    ElseIf op == "C"
        If command == "I" && value == ""
            Return "S|" + LP_Portable.JournalState(player)
        ElseIf command == "P" && portableSelection == ""
            Return "S|" + ((LP_Portable.FamilyFile(value) != "") as Int)
        ElseIf command == "N" && portableSelection == ""
            Return "S|" + ((LP_Legacy.SpecificId("@" + value) && LP_Bonds.Resolve(value) != None) as Int)
        ElseIf command == "A" && portableSelection == ""
            String selection = StringUtil.Substring(value, 0, 4)
            If !LP_Portable.CanStart(player, selection) || StringUtil.Substring(value, 4) != LP_Portable.JournalState(player) || !OwnsPortableSession(session)
                Return "E|The journal changed. Review the pasted chronicle again."
            EndIf
            portableLegacyRevision = LP_Portable.LegacyRevision(player)
            portableSelection = selection
            Return "S|"
        ElseIf portableSelection != ""
            If command == "B" && value == ""
                portableRecord = ""
                Return "S|"
            ElseIf command == "D" && StringUtil.GetLength(portableRecord) + StringUtil.GetLength(value) <= 5211
                portableRecord += value
                Return "S|" + value
            ElseIf command == "S"
                String payload = portableRecord
                portableRecord = ""
                Return ApplyPortable(player, value, payload, session)
            ElseIf command == "W" && value == "" && LP_Portable.Selected(portableSelection, 3) && portableRows
                String result = LP_Portable.PublishLegacy(player, portableRows, portableLegacyCount, portableLegacyRevision, Self, session)
                portableRows = None
                portableLegacyCount = 0
                Return result
            EndIf
        EndIf
    EndIf
    Return "E|This portable chronicle operation is unavailable."
EndFunction

String Function ApplyPortable(Actor player, String chapter, String payload, String session)
    If !OwnsPortableSession(session)
        Return "E|The journal session ended."
    EndIf
    If chapter == "C" && LP_Portable.Selected(portableSelection, 0)
        Return LP_Portable.Character(player, payload, Self, session)
    ElseIf chapter == "F" && LP_Portable.Selected(portableSelection, 1)
        Return LP_Portable.Family(payload, Self, session)
    ElseIf chapter == "J" && LP_Portable.Selected(portableSelection, 2)
        String result = LP_Portable.Bond(player, payload, portableBondsAdded, Self, session)
        If StringUtil.Substring(result, 0, 1) == "S" && OwnsPortableSession(session)
            portableBondsAdded += 1
        EndIf
        Return result
    ElseIf chapter == "L" && LP_Portable.Selected(portableSelection, 3)
        If !portableRows
            portableRows = Utility.CreateStringArray(109, "%00")
        EndIf
        If LP_Portable.StageEvent(portableRows, portableLegacyCount, portableLegacyRevision, payload)
            portableLegacyCount += 1
            Return "S|"
        EndIf
        Return "E|A Legacy event was invalid or its audience was unavailable."
    EndIf
    Return "E|This chapter was not selected for import."
EndFunction

Event OnWritingResponse(string requestId, string response, int success)
    If StringUtil.Substring(requestId, 0, 16) != familySession || !Magelight.IsVisible(viewId)
        Return
    EndIf
    If success == 1
        SendFamilyResponse(requestId, "N", "S", response)
    Else
        SendFamilyResponse(requestId, "N", "E", response)
    EndIf
EndEvent

Function SendFamilyResponse(string id, string op, string status, string value)
    int size = StringUtil.GetLength(value)
    If size > 4096
        status = "E"
        value = "Response exceeds limit"
        size = StringUtil.GetLength(value)
    EndIf
    string n = size as string
    If size < 10
        n = "000" + n
    ElseIf size < 100
        n = "00" + n
    ElseIf size < 1000
        n = "0" + n
    EndIf
    Magelight.Call(viewId, "lpReceive", "5|" + id + "|" + op + "|" + status + "|" + n + "|" + value)
EndFunction
