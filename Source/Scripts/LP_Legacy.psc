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

String Function Read(Actor player, String eventId) Global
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
    Int index = 1
    While index < 9
        value += Field(DecodeCell(rows[row + index]))
        index += 1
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

; Each account stores a canonical list of stable audience IDs.
Bool Function ValidAudiences(String audience) Global
    Return audience == "everyone" || audience == "companions" || audience == "circle" || audience == "companions,circle"
EndFunction

Bool Function ValidEvent(String[] values) Global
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
        ElseIf ended || !ValidAudiences(audience) || !ValidText(passage, 320)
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
        If !ValidEvent(values)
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
    String[] views = new String[4]
    Bool companionsUsed = False
    Bool circleUsed = False
    Int total = 0
    Int row = 1
    While row < rows.Length
        If rows[row] != "%00"
            Int account = row + 3
            While account < row + 9
                String audience = rows[account]
                If audience != "%00"
                    String passage = DecodeCell(rows[account + 1])
                    total += StringUtil.GetLength(passage)
                    If total > 3840
                        Return "Shared accounts exceed 3,840 UTF-8 bytes. Shorten or remove an account."
                    EndIf
                    ; Keep one bullet per account. The same account can match both factions.
                    String line = "-%20" + rows[account + 1] + "%0A"
                    If audience == "everyone"
                        views[0] = views[0] + line
                    ElseIf ValidAudiences(audience)
                        If audience != "circle"
                            views[1] = views[1] + line
                            companionsUsed = True
                        EndIf
                        If audience != "companions"
                            views[2] = views[2] + line
                            circleUsed = True
                        EndIf
                        views[3] = views[3] + line
                    Else
                        Return "The saved register contains an unsupported audience."
                    EndIf
                EndIf
                account += 2
            EndWhile
        EndIf
        row += 9
    EndWhile
    ; The public account order is stable within each group. Every view includes public accounts.
    Int audiences = 0
    If companionsUsed
        audiences += 1
    EndIf
    If circleUsed
        audiences += 2
    EndIf
    String registerKey = Key("Register", revision)
    If !journal.OwnsLegacySession(session) || !StorageUtil.StringListCopy(player, registerKey, rows)
        Return "The game could not stage the register."
    EndIf
    Int view = 0
    While view < 4
        String[] snapshot = new String[2]
        snapshot[0] = revision as String
        snapshot[1] = views[0]
        If view > 0
            snapshot[1] = snapshot[1] + views[view]
        EndIf
        If snapshot[1] == ""
            snapshot[1] = "%00"
        EndIf
        String viewKey = Key("View" + view + ".", revision)
        If !journal.OwnsLegacySession(session) || !StorageUtil.StringListCopy(player, viewKey, snapshot)
            Return "The game could not stage the shared accounts."
        EndIf
        view += 1
    EndWhile
    String audienceKey = Key("Audiences", revision)
    If !journal.OwnsLegacySession(session) || StorageUtil.SetIntValue(player, audienceKey, audiences) != audiences
        Return "The game could not stage the audiences."
    EndIf
    Return ""
EndFunction
