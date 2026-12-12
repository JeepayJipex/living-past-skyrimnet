Scriptname LP_Legacy Hidden
{Save-owned legacy register and its speaker projections. The player alias is the sole writer.}

String Function RevisionKey() Global
    Return "LivingPast.Legacy.Revision"
EndFunction

String Function Key(String field, Int revision) Global
    Return "LivingPast.Legacy." + field + LP_FamilyState.Slot(revision)
EndFunction

String Function Field(String value) Global
    Return LP_FamilyBridge.FrameField(value)
EndFunction

String[] Function Snapshot(Actor player, Int revision) Global
    If revision == 0
        Return Utility.CreateStringArray(109, "%00")
    ElseIf revision < 0
        Return None
    EndIf
    String[] rows = StorageUtil.StringListToArray(player, Key("Register", revision))
    If rows.Length == 109 && rows[0] == revision as String && StorageUtil.GetIntValue(player, RevisionKey(), 0) == revision
        Return rows
    EndIf
    Return None
EndFunction

; PapyrusUtil StringListCopy can dereference a null VM string. Use an explicit
; nonempty representation for every unused cell. Encode escapes literal percent.
String Function EncodeCell(String value) Global
    If value == ""
        Return "%00"
    EndIf
    Return LP_FamilyState.Encode(value)
EndFunction

String Function DecodeCell(String value) Global
    If value == "%00"
        Return ""
    EndIf
    Return LP_FamilyState.Decode(value)
EndFunction

Bool Function ValidId(String value, Int revision) Global
    Int id = value as Int
    Return id > 0 && id <= revision && value == id as String
EndFunction

Int Function Find(String[] rows, String eventId) Global
    If eventId == ""
        eventId = "%00"
    EndIf
    Int row = 1
    While row < rows.Length
        If rows[row] == eventId
            Return row
        EndIf
        row += 9
    EndWhile
    Return -1
EndFunction

Int Function AccountCount(String[] rows, Int row) Global
    Int count = 0
    Int account = row + 3
    While account < row + 9
        If rows[account] != "%00"
            count += 1
        EndIf
        account += 2
    EndWhile
    Return count
EndFunction

String Function List(Actor player) Global
    Int revision = StorageUtil.GetIntValue(player, RevisionKey(), 0)
    String[] rows = Snapshot(player, revision)
    If !rows
        Return "E|The saved register could not be read."
    EndIf
    String value = Field(revision as String)
    Int row = 1
    While row < rows.Length
        If rows[row] != "%00"
            value += Field(rows[row]) + Field(DecodeCell(rows[row + 1])) + Field(AccountCount(rows, row) as String)
        EndIf
        row += 9
    EndWhile
    Return "S|" + value
EndFunction

; The private and shared halves each fit into one response, even at their byte limits.
String Function Read(Actor player, String eventId, Bool accounts) Global
    Int revision = StorageUtil.GetIntValue(player, RevisionKey(), 0)
    If !ValidId(eventId, revision)
        Return "E|This event could not be read. Reconnect to refresh the register."
    EndIf
    String[] rows = Snapshot(player, revision)
    Int row = Find(rows, eventId)
    If row < 0
        Return "E|This event could not be read. Reconnect to refresh the register."
    EndIf
    String value = Field(revision as String) + Field(rows[row])
    If !accounts
        Return "S|" + value + Field(DecodeCell(rows[row + 1])) + Field(DecodeCell(rows[row + 2]))
    EndIf
    Int account = 3
    While account < 9
        value += Field(AudienceList(DecodeCell(rows[row + account]))) + Field(DecodeCell(rows[row + account + 1]))
        account += 2
    EndWhile
    Return "S|" + value
EndFunction

; A canonical byte-length frame for revision, event ID, title, private text and three pairs.
String[] Function Parse(String payload, Int fields) Global
    String[] values = Utility.CreateStringArray(fields)
    Int cursor = 0
    Int total = StringUtil.GetLength(payload)
    Int index = 0
    While index < fields
        Int colon = StringUtil.Find(payload, ":", cursor)
        If colon <= cursor || colon - cursor > 4
            Return None
        EndIf
        String header = StringUtil.Substring(payload, cursor, colon - cursor)
        Int size = header as Int
        If size < 0 || header != size as String || colon + 1 + size > total
            Return None
        EndIf
        If size > 0
            values[index] = StringUtil.Substring(payload, colon + 1, size)
        EndIf
        cursor = colon + 1 + size
        index += 1
    EndWhile
    If cursor != total
        Return None
    EndIf
    Return values
EndFunction

Int Function ByteAt(String value, Int index) Global
    Int byteValue = StringUtil.AsOrd(StringUtil.GetNthChar(value, index))
    If byteValue < 0
        byteValue += 256
    EndIf
    Return byteValue
EndFunction

Bool Function ValidText(String value, Int limit, Bool optionalMultiline = False) Global
    Int size = StringUtil.GetLength(value)
    If size > limit
        Return False
    EndIf
    Bool hasText = False
    Int index = 0
    While index < size
        Int first = ByteAt(value, index)
        Int point = first
        Int extra = 0
        Int minimum = 0
        If first >= 194 && first <= 223
            extra = 1
            minimum = 128
            point -= 192
        ElseIf first >= 224 && first <= 239
            extra = 2
            minimum = 2048
            point -= 224
        ElseIf first >= 240 && first <= 244
            extra = 3
            minimum = 65536
            point -= 240
        ElseIf first >= 128
            Return False
        EndIf
        If index + extra >= size
            Return False
        EndIf
        Int remaining = extra
        While remaining > 0
            index += 1
            Int nextByte = ByteAt(value, index)
            If nextByte < 128 || nextByte > 191
                Return False
            EndIf
            point = point * 64 + nextByte - 128
            remaining -= 1
        EndWhile
        If point < minimum || point > 1114111 || (point >= 55296 && point <= 57343)
            Return False
        EndIf
        If (point < 32 && !(optionalMultiline && (point == 9 || point == 10 || point == 13))) || (point >= 127 && point <= 159)
            Return False
        EndIf
        If point > 32 && point != 160 && point != 5760 && (point < 8192 || point > 8202) && point != 8232 && point != 8233 && point != 8239 && point != 8287 && point != 12288 && point != 65279
            hasText = True
        EndIf
        index += 1
    EndWhile
    Return optionalMultiline || hasText
EndFunction

String Function AudienceList(String value) Global
    If value == "companions,circle"
        Return "companions|circle"
    EndIf
    String result = ""
    Int cursor = 0
    While cursor < StringUtil.GetLength(value)
        String token = NextAudience(value, cursor)
        If StringUtil.Substring(token, 0, 1) != "@"
            token = LowercaseId(token)
        EndIf
        If cursor > 0
            result += "|"
        EndIf
        result += token
        cursor += StringUtil.GetLength(token) + 1
    EndWhile
    Return result
EndFunction

String Function LowercaseId(String value) Global
    String result = ""
    Int index = 0
    While index < StringUtil.GetLength(value)
        Int letter = ByteAt(value, index)
        If letter >= 65 && letter <= 90
            result += StringUtil.AsChar(letter + 32)
        Else
            result += StringUtil.GetNthChar(value, index)
        EndIf
        index += 1
    EndWhile
    Return result
EndFunction

String Function KnownAudiences() Global
    Return "|everyone|companions|circle|family|bonds|whiterun-city|whiterun-hold|riften|rift|windhelm|eastmarch|solitude|haafingar|markarth|reach|morthal|hjaalmarch|dawnstar|pale|falkreath-town|falkreath-hold|winterhold-town|winterhold-hold|riverwood|rorikstead|ivarstead|dragon-bridge|shors-stone|thieves-guild|college|dark-brotherhood|imperial-legion|stormcloaks|dawnguard|volkihar|merchants|innkeepers|guards|bards|blacksmiths|"
EndFunction

Bool Function SpecificId(String token) Global
    If StringUtil.Substring(token, 0, 1) != "@"
        Return False
    EndIf
    Int colon = StringUtil.Find(token, ":")
    If colon < 2 || colon > 9
        Return False
    EndIf
    String number = StringUtil.Substring(token, 1, colon - 1)
    Int localId = number as Int
    String plugin = StringUtil.Substring(token, colon + 1)
    Return localId > 0 && localId <= 16777215 && number == localId as String && StringUtil.Find(plugin, ":") < 0 && ValidText(plugin, 160)
EndFunction

String Function NextAudience(String value, Int cursor) Global
    Int end = StringUtil.Find(value, "|", cursor)
    If end >= 0
        Return StringUtil.Substring(value, cursor, end - cursor)
    EndIf
    Return StringUtil.Substring(value, cursor)
EndFunction

Bool Function ValidAudiences(String value, String existing) Global
    If value == "everyone"
        Return True
    EndIf
    String allowed = KnownAudiences()
    String seen = "|"
    Int cursor = 0
    Int count = 0
    While cursor <= StringUtil.GetLength(value)
        String token = NextAudience(value, cursor)
        String tag = "|" + token + "|"
        count += 1
        If count > 4 || token == "" || token == "everyone" || StringUtil.Find(seen, tag) >= 0
            Return False
        EndIf
        If StringUtil.Find(allowed, tag) < 0
            If !SpecificId(token)
                Return False
            EndIf
            If StringUtil.Find(existing, tag) < 0 && !LP_Bonds.Resolve(StringUtil.Substring(token, 1))
                Return False
            EndIf
        EndIf
        seen += token + "|"
        cursor += StringUtil.GetLength(token) + 1
    EndWhile
    Return count > 0
EndFunction

Bool Function ValidEvent(String[] values, String existing) Global
    If !ValidText(values[2], 96) || !ValidText(values[3], 2048, True)
        Return False
    EndIf
    Bool ended = False
    Int i = 4
    While i < 10
        String audience = values[i]
        String passage = values[i + 1]
        If audience == "" && passage == ""
            ended = True
        ElseIf ended || !ValidAudiences(audience, existing) || !ValidText(passage, 320)
            Return False
        EndIf
        i += 2
    EndWhile
    Return True
EndFunction

String Function Commit(Actor player, String payload, Bool deleting, LP_S0_PlayerAlias journal, String session) Global
    Int fields = 10
    If deleting
        fields = 2
    EndIf
    String[] values = Parse(payload, fields)
    If !values
        Return "E|Invalid event transfer."
    EndIf
    Int previous = StorageUtil.GetIntValue(player, RevisionKey(), 0)
    If previous < 0 || previous >= 2147483647 || values[0] != previous as String
        Return "E|The saved register changed. Reconnect to check your edits."
    EndIf
    String[] rows = Snapshot(player, previous)
    If !rows
        Return "E|The saved register could not be read."
    EndIf
    String eventId = values[1]
    If (eventId != "" || deleting) && !ValidId(eventId, previous)
        Return "E|Invalid event ID."
    EndIf
    Int revision = previous + 1
    Int row = Find(rows, eventId)
    If row < 0
        Return "E|This event is no longer available or the register is full."
    EndIf
    If deleting
        Int i = 0
        While i < 9
            rows[row + i] = "%00"
            i += 1
        EndWhile
    Else
        String existing = "|"
        Int old = row + 3
        While old < row + 9
            existing += AudienceList(DecodeCell(rows[old])) + "|"
            old += 2
        EndWhile
        If !ValidEvent(values, existing)
            Return "E|Check the event title and add a supported audience to each account."
        EndIf
        If eventId == ""
            eventId = revision as String
        EndIf
        rows[row] = eventId
        Int i = 1
        While i < 9
            rows[row + i] = EncodeCell(values[i + 1])
            i += 1
        EndWhile
    EndIf
    rows[0] = revision as String
    String result = Stage(player, rows, revision, journal, session)
    If result != ""
        Return "E|" + result
    EndIf
    ; A load or close invalidates the alias session. The staged slot stays invisible.
    String selector = RevisionKey()
    If StorageUtil.GetIntValue(player, selector, 0) != previous || !journal.OwnsLegacySession(session)
        Return "E|The journal session ended before publication."
    EndIf
    If StorageUtil.SetIntValue(player, selector, revision) != revision
        Return "E|The game could not publish this event."
    EndIf
    Return "S|" + Field(revision as String) + Field(eventId)
EndFunction

String Function Stage(Actor player, String[] rows, Int revision, LP_S0_PlayerAlias journal, String session) Global
    String[] shared = Utility.CreateStringArray(75, "%00")
    shared[0] = revision as String
    String used = "|"
    Int total = 0
    Int position = 3
    Int row = 1
    While row < rows.Length
        If rows[row] != "%00"
            Int account = row + 3
            While account < row + 9
                If rows[account] != "%00"
                    String audience = AudienceList(DecodeCell(rows[account]))
                    total += StringUtil.GetLength(DecodeCell(rows[account + 1]))
                    If total > 3840
                        Return "Shared accounts exceed 3,840 UTF-8 bytes. Shorten or remove an account."
                    EndIf
                    used = UsedAudiences(used, audience)
                    shared[position] = EncodeCell("|" + audience + "|")
                    shared[position + 1] = rows[account + 1]
                    position += 2
                EndIf
                account += 2
            EndWhile
        EndIf
        row += 9
    EndWhile
    shared[1] = used
    shared[2] = position as String
    shared = Utility.ResizeStringArray(shared, position, "%00")
    ; This slot is inactive. Its last shared list tracks bindings even after an interrupted write.
    String[] previousShared = StorageUtil.StringListToArray(player, Key("Shared", revision))
    If previousShared && !ApplyBindings(previousShared, revision, journal, session, True)
        Return "The game could not clear old character bindings."
    EndIf
    If !journal.OwnsLegacySession(session) || !StorageUtil.StringListCopy(player, Key("Register", revision), rows)
        Return "The game could not stage the register."
    EndIf
    If !journal.OwnsLegacySession(session) || !StorageUtil.StringListCopy(player, Key("Shared", revision), shared)
        Return "The game could not stage the shared accounts."
    EndIf
    If !ApplyBindings(shared, revision, journal, session, False)
        Return "The game could not stage the characters."
    EndIf
    If !journal.OwnsLegacySession(session) || StorageUtil.SetIntValue(player, Key("Circles", revision), revision) != revision
        Return "The game could not stage the new register format."
    EndIf
    Return ""
EndFunction

String Function UsedAudiences(String used, String audience) Global
    Int cursor = 0
    String known = KnownAudiences()
    While cursor < StringUtil.GetLength(audience)
        String token = NextAudience(audience, cursor)
        String tag = "|" + token + "|"
        If StringUtil.Find(known, tag) >= 0
            If StringUtil.Find(used, tag) < 0
                used += token + "|"
            EndIf
        ElseIf SpecificId(token) && StringUtil.Find(used, "|specific|") < 0
            used += "specific|"
        EndIf
        cursor += StringUtil.GetLength(token) + 1
    EndWhile
    Return used
EndFunction

Bool Function ApplyBindings(String[] shared, Int revision, LP_S0_PlayerAlias journal, String session, Bool clear) Global
    If shared.Length < 3 || shared.Length > 75 || shared.Length % 2 == 0
        Return clear
    EndIf
    If StringUtil.Find(shared[1], "|specific|") < 0
        Return True
    EndIf
    String recipientKey = Key("Recipient", revision)
    String pluginKey = Key("RecipientPlugin", revision)
    String markerKey = Key("RecipientRevision", revision)
    Int position = 3
    While position < shared.Length
        String audience = DecodeCell(shared[position])
        Int cursor = 1
        While cursor < StringUtil.GetLength(audience)
            String token = NextAudience(audience, cursor)
            If SpecificId(token)
                String id = StringUtil.Substring(token, 1)
                Actor subject = LP_Bonds.Resolve(id)
                If subject
                    If !journal.OwnsLegacySession(session)
                        Return False
                    EndIf
                    If clear
                        StorageUtil.UnsetIntValue(subject, markerKey)
                        StorageUtil.UnsetStringValue(subject, recipientKey)
                        StorageUtil.UnsetStringValue(subject, pluginKey)
                    Else
                        String plugin = StringUtil.Substring(id, StringUtil.Find(id, ":") + 1)
                        If !LP_FamilyState.ExactText(StorageUtil.SetStringValue(subject, recipientKey, EncodeCell(token)), EncodeCell(token))
                            Return False
                        EndIf
                        If !LP_FamilyState.ExactText(StorageUtil.SetStringValue(subject, pluginKey, EncodeCell(plugin)), EncodeCell(plugin)) || StorageUtil.SetIntValue(subject, markerKey, revision) != revision
                            Return False
                        EndIf
                    EndIf
                EndIf
            EndIf
            cursor += StringUtil.GetLength(token) + 1
        EndWhile
        position += 2
    EndWhile
    Return True
EndFunction

String Function AudienceContext(Actor player) Global
    String id = LP_FamilyState.Read("FamilyId")
    String file = LP_FamilyPacks.ActiveFile(player, id)
    String place = ""
    String region = ""
    If file != ""
        place = JsonUtil.GetPathStringValue(file, "........location", "")
        region = JsonUtil.GetPathStringValue(file, "........catalog.region", "")
    EndIf
    Int hasBonds = 0
    If StorageUtil.StringListCount(player, LP_Bonds.IndexKey()) > 0
        hasBonds = 1
    EndIf
    Return "S|" + Field(id) + Field(place) + Field(region) + Field(hasBonds as String)
EndFunction

String Function RecipientLabel(String token) Global
    If !SpecificId(token)
        Return "E|Invalid character reference."
    EndIf
    Actor subject = LP_Bonds.Resolve(StringUtil.Substring(token, 1))
    If !subject
        Return "S|"
    EndIf
    Return "S|" + LP_Bonds.NameOf(subject)
EndFunction
