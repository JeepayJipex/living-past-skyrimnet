Scriptname LP_Bonds Hidden
{Save-scoped relationships keyed by defining plugin and placed reference.}

String Function Id(Actor subject) Global
    If !subject || subject == Game.GetPlayer()
        Return ""
    EndIf
    ActorBase base = subject.GetActorBase()
    ; Shared/leveled population records can respawn as a different individual.
    If !base || !base.IsUnique()
        Return ""
    EndIf
    Int formId = subject.GetFormID()
    Int index = Math.LogicalAnd(Math.RightShift(formId, 24), 255)
    If index == 255
        Return ""
    EndIf
    String plugin
    Int localId
    If index == 254
        plugin = Game.GetLightModName(Math.LogicalAnd(Math.RightShift(formId, 12), 4095))
        localId = Math.LogicalAnd(formId, 4095)
    Else
        plugin = Game.GetModName(index)
        localId = Math.LogicalAnd(formId, 16777215)
    EndIf
    If localId <= 0 || plugin == "" || StringUtil.GetLength(plugin) > 160 || Game.GetFormFromFile(localId, plugin) != subject
        Return ""
    EndIf
    Return localId + ":" + plugin
EndFunction

Actor Function Resolve(String bondId) Global
    Int split = StringUtil.Find(bondId, ":")
    If split < 1 || split > 8 || StringUtil.GetLength(bondId) > 169
        Return None
    EndIf
    Int localId = StringUtil.Substring(bondId, 0, split) as Int
    String plugin = StringUtil.Substring(bondId, split + 1)
    If localId <= 0 || localId > 16777215 || !Game.IsPluginInstalled(plugin)
        Return None
    EndIf
    Actor subject = Game.GetFormFromFile(localId, plugin) as Actor
    If subject && Id(subject) == bondId
        Return subject
    EndIf
    Return None
EndFunction

String Function NameOf(Actor subject) Global
    String label = subject.GetDisplayName()
    If label == "" || StringUtil.GetLength(label) > 160
        Return "Unnamed character"
    EndIf
    Return label
EndFunction

String Function KeyFor(String bondId, String field) Global
    Return "LivingPast.Bond." + field + "." + bondId
EndFunction

String Function IndexKey() Global
    Return "LivingPast.Bond.Index"
EndFunction

Int Function Revision(Actor player, String bondId) Global
    Return StorageUtil.GetIntValue(player, KeyFor(bondId, "Revision"), 0)
EndFunction

String Function Field(Actor player, String bondId, String field) Global
    Return StorageUtil.GetStringValue(player, KeyFor(bondId, field), "")
EndFunction

String Function Pack(String value) Global
    Return LP_FamilyBridge.FrameField(value)
EndFunction

String Function ListBonds(Actor player, Int cursor, Bool availableOnly = False) Global
    Int total = StorageUtil.StringListCount(player, IndexKey())
    If cursor < 0 || cursor > total
        Return "E|Invalid bond list position."
    EndIf
    String rows = ""
    Int stop = cursor + 8
    While cursor < total && cursor < stop
        String bondId = StorageUtil.StringListGet(player, IndexKey(), cursor)
        Int rev = Revision(player, bondId)
        If rev > 0 && (!availableOnly || Resolve(bondId))
            Int slot = LP_FamilyState.Slot(rev)
            rows += Pack(bondId) + Pack(Field(player, bondId, "Name")) + Pack(Field(player, bondId, "Kind" + slot)) + Pack(LP_FamilyState.Decode(Field(player, bondId, "Nature" + slot)))
        EndIf
        cursor += 1
    EndWhile
    If cursor == total
        cursor = -1
    EndIf
    Return "S|" + Pack(cursor as String) + rows
EndFunction

String Function ReadBond(Actor player, String bondId) Global
    Int rev = Revision(player, bondId)
    Actor subject = Resolve(bondId)
    If rev <= 0 && !subject
        Return "E|This character is unavailable or has no durable reference."
    EndIf
    String available = "0"
    If subject
        available = "1"
    EndIf
    If rev <= 0
        Return "S|" + Pack(rev as String) + Pack(available) + Pack(NameOf(subject)) + Pack("friend") + Pack("") + Pack("")
    EndIf
    Int slot = LP_FamilyState.Slot(rev)
    Return "S|" + Pack(rev as String) + Pack(available) + Pack(Field(player, bondId, "Name")) + Pack(Field(player, bondId, "Kind" + slot)) + Pack(LP_FamilyState.Decode(Field(player, bondId, "Nature" + slot))) + Pack(LP_FamilyState.Decode(Field(player, bondId, "History" + slot)))
EndFunction

String Function NatureOf(String kind, String customNature) Global
    If kind == "friend"
        Return "Childhood friend"
    ElseIf kind == "mentor"
        Return "Former mentor"
    ElseIf kind == "rival"
        Return "Old rival"
    ElseIf kind == "love"
        Return "Former love"
    ElseIf kind == "arms"
        Return "Companion-in-arms"
    ElseIf kind == "colleague"
        Return "Former colleague"
    ElseIf kind == "family"
        Return "Family friend"
    ElseIf kind == "enemy"
        Return "Old enemy"
    ElseIf kind == "custom" && StringUtil.GetLength(customNature) <= 96
        Return customNature
    EndIf
    Return ""
EndFunction

Bool Function Stage(Actor player, String bondId, String field, String value) Global
    String storageKey = KeyFor(bondId, field)
    String encoded = LP_FamilyState.Encode(value)
    StorageUtil.SetStringValue(player, storageKey, encoded)
    Return LP_FamilyState.ExactText(LP_FamilyState.Decode(StorageUtil.GetStringValue(player, storageKey, "")), value)
EndFunction

String Function Commit(Actor player, String bondId, Int expected, String kind, String customNature, String history, LP_S0_PlayerAlias journal = None, String session = "") Global
    Int rev = Revision(player, bondId)
    If expected != rev
        Return "E|This bond changed. Reopen the journal to read the saved version."
    EndIf
    Actor subject = Resolve(bondId)
    If rev <= 0 && !subject
        Return "E|This character no longer has a durable reference."
    EndIf
    String nature = NatureOf(kind, customNature)
    If nature == "" || StringUtil.GetLength(history) > 2048 || rev >= 2147483646 || rev <= -2147483646
        Return "E|Invalid bond details."
    EndIf
    Int nextRev
    ; Keep the counter in integer arithmetic to avoid loss of precision.
    If rev < 0
        nextRev = -rev + 1
    Else
        nextRev = rev + 1
    EndIf
    Int slot = LP_FamilyState.Slot(nextRev)
    If rev <= 0
        If !StorageUtil.StringListHas(player, IndexKey(), bondId)
            If StorageUtil.StringListCount(player, IndexKey()) >= 128
                Return "E|The journal holds up to 128 bonds. Remove a bond to make room."
            EndIf
        EndIf
        StorageUtil.SetStringValue(player, KeyFor(bondId, "Name"), NameOf(subject))
        StorageUtil.SetStringValue(subject, "LivingPast.Bond.Recipient", bondId)
        If StorageUtil.GetStringValue(subject, "LivingPast.Bond.Recipient", "") != bondId || Field(player, bondId, "Name") == ""
            Return "E|Could not bind the bond to this character."
        EndIf
    EndIf
    StorageUtil.SetStringValue(player, KeyFor(bondId, "Kind" + slot), kind)
    If Field(player, bondId, "Kind" + slot) != kind || !Stage(player, bondId, "Nature" + slot, nature) || !Stage(player, bondId, "History" + slot, history)
        Return "E|The bond could not be verified. Your previous bond is still saved."
    EndIf
    If journal && !journal.OwnsPortableSession(session)
        Return "E|The journal session ended before publication."
    EndIf
    If rev <= 0 && !StorageUtil.StringListHas(player, IndexKey(), bondId)
        If StorageUtil.StringListAdd(player, IndexKey(), bondId, False) < 0
            Return "E|Could not index this bond."
        EndIf
    EndIf
    StorageUtil.SetIntValue(player, KeyFor(bondId, "Revision"), nextRev)
    If Revision(player, bondId) != nextRev
        If rev <= 0
            StorageUtil.StringListRemove(player, IndexKey(), bondId, True)
        EndIf
        Return "E|Could not publish the bond."
    EndIf
    Return ReadBond(player, bondId)
EndFunction

String Function Remove(Actor player, String bondId, Int expected) Global
    Int rev = Revision(player, bondId)
    If rev <= 0 || expected != rev
        Return "E|This bond changed. Reopen the journal to read the saved version."
    EndIf
    StorageUtil.SetIntValue(player, KeyFor(bondId, "Revision"), -rev)
    If Revision(player, bondId) != -rev
        Return "E|Could not remove the bond."
    EndIf
    StorageUtil.StringListRemove(player, IndexKey(), bondId, True)
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "Name"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "Kind1"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "Kind2"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "Nature1"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "Nature2"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "History1"))
    StorageUtil.UnsetStringValue(player, KeyFor(bondId, "History2"))
    Return "S|"
EndFunction

String Function Discover(Actor player, Actor target) Global
    String targetKey = ""
    If target && !target.IsDead() && !target.IsDisabled()
        targetKey = Id(target)
    EndIf
    String targetName = ""
    If targetKey != ""
        targetName = NameOf(target)
    EndIf
    String targetState = "none"
    If targetKey != ""
        targetState = "ready"
    ElseIf target
        targetState = "unstable"
    EndIf
    String header = Pack(targetState) + Pack(targetKey) + Pack(targetName)
    If SKSE.GetPluginVersion("powerofthree's Papyrus Extender") <= 0
        Debug.Trace("[LivingPast bonds] target=" + targetState + " nearby=unavailable")
        Return "S|" + header + Pack("unavailable")
    EndIf
    ; ACHR (62), loaded space only, a single local query on demand.
    ObjectReference[] refs = PO3_SKSEFunctions.FindAllReferencesOfFormType(player, 62, 2048.0)
    String[] keys = new String[8]
    String[] names = new String[8]
    Int[] distances = new Int[8]
    Int[] formIds = new Int[8]
    Int used = 0
    Int index = 0
    Int hidden = 0
    While index < refs.Length && index < 64
        Actor subject = refs[index] as Actor
        If subject && subject != player && !subject.IsDead() && !subject.IsDisabled()
            String bondId = Id(subject)
            If bondId == ""
                hidden += 1
            ElseIf bondId != targetKey && keys.Find(bondId) < 0
                Int distance = (subject.GetDistance(player) * 10.0) as Int
                Int formId = subject.GetFormID()
                Int insertAt = 0
                While insertAt < used && (distances[insertAt] < distance || (distances[insertAt] == distance && formIds[insertAt] < formId))
                    insertAt += 1
                EndWhile
                If insertAt < keys.Length
                    If used < keys.Length
                        used += 1
                    EndIf
                    Int move = used - 1
                    While move > insertAt
                        keys[move] = keys[move - 1]
                        names[move] = names[move - 1]
                        distances[move] = distances[move - 1]
                        formIds[move] = formIds[move - 1]
                        move -= 1
                    EndWhile
                    keys[insertAt] = bondId
                    names[insertAt] = NameOf(subject)
                    distances[insertAt] = distance
                    formIds[insertAt] = formId
                EndIf
            EndIf
        EndIf
        index += 1
    EndWhile
    String nearbyState = "ready"
    If refs.Length > 64
        nearbyState = "limited"
    ElseIf hidden > 0
        nearbyState = "filtered"
    EndIf
    Debug.Trace("[LivingPast bonds] target=" + targetState + " nearby=" + nearbyState + " scanned=" + index + " shown=" + used + " excluded=" + hidden)
    String rows = ""
    index = 0
    While index < used
        rows += Pack(keys[index]) + Pack(names[index])
        index += 1
    EndWhile
    Return "S|" + header + Pack(nearbyState) + rows
EndFunction

String Function Run(String arg, Actor target) Global
    Actor player = Game.GetPlayer()
    String operation = StringUtil.Substring(arg, 0, 1)
    String payload = StringUtil.Substring(arg, 1)
    If operation == "L"
        Return ListBonds(player, payload as Int)
    ElseIf operation == "D" && payload == ""
        Return Discover(player, target)
    ElseIf operation == "R"
        Return ReadBond(player, payload)
    EndIf
    Int separator = StringUtil.Find(payload, "|")
    If separator < 1 || separator > 169
        Return "E|Invalid bond request."
    EndIf
    String bondId = StringUtil.Substring(payload, 0, separator)
    String rest = StringUtil.Substring(payload, separator + 1)
    If operation == "X"
        Return Remove(player, bondId, rest as Int)
    EndIf
    Int revisionEnd = StringUtil.Find(rest, "|")
    Int kindEnd = StringUtil.Find(rest, "|", revisionEnd + 1)
    If operation != "S" || revisionEnd < 1 || kindEnd <= revisionEnd + 1
        Return "E|Invalid bond request."
    EndIf
    String history = LP_FamilyBridge.GetWork("BondHistory")
    StorageUtil.UnsetStringValue(player, LP_FamilyBridge.Temp("BondHistory"))
    Return Commit(player, bondId, StringUtil.Substring(rest, 0, revisionEnd) as Int, StringUtil.Substring(rest, revisionEnd + 1, kindEnd - revisionEnd - 1), StringUtil.Substring(rest, kindEnd + 1), history)
EndFunction
