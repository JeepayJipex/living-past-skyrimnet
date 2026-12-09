Scriptname LP_FamilyPacks Hidden
{Read-only discovery and validation of installed family definitions.}

; Repeated dots are ignored by JsonUtil path parsing and keep complete path
; literals distinct from common case-insensitive Papyrus string-pool entries.

String Function Folder() Global
    Return "LivingPast/Families/"
EndFunction

String Function FilePath(String filename) Global
    Return Folder() + filename
EndFunction

String[] Function Discover() Global
    Return JsonUtil.JsonInFolder(Folder())
EndFunction

Bool Function ValidText(String value, Int maximum) Global
    Int size = StringUtil.GetLength(value)
    If size < 1 || size > maximum
        Return False
    EndIf
    Int index = 0
    While index < size
        Int code = StringUtil.AsOrd(StringUtil.GetNthChar(value, index))
        If code < 0
            code += 256
        EndIf
        If code < 32 || code == 127
            Return False
        EndIf
        index += 1
    EndWhile
    Return True
EndFunction

Bool Function ValidId(String value) Global
    Int size = StringUtil.GetLength(value)
    If size < 3 || size > 96
        Return False
    EndIf
    Int index = 0
    Int dot = -1
    While index < size
        Int code = StringUtil.AsOrd(StringUtil.GetNthChar(value, index))
        If !(((code >= 97 && code <= 122) || (code >= 65 && code <= 90)) || (code >= 48 && code <= 57) || code == 46 || code == 95 || code == 45)
            Debug.Trace("[LivingPast] Family ID rejected at byte " + index + ": " + code + ", value=" + value)
            Return False
        EndIf
        If code == 46 && dot < 0
            dot = index
        EndIf
        index += 1
    EndWhile
    Return dot > 0 && dot < size - 1
EndFunction

Bool Function ValidPlugin(String plugin) Global
    If !ValidText(plugin, 128) || StringUtil.Find(plugin, "/") >= 0 || StringUtil.Find(plugin, "\\") >= 0 || StringUtil.Find(plugin, ":") >= 0
        Return False
    EndIf
    String lower = plugin
    Int nameLength = StringUtil.GetLength(lower)
    If nameLength < 5
        Return False
    EndIf
    String extension = StringUtil.Substring(lower, nameLength - 4, 4)
    Return extension == ".esm" || extension == ".esp" || extension == ".esl"
EndFunction

Bool Function ValidIdentity(String file, String path) Global
    String plugin = JsonUtil.GetPathStringValue(file, path + "........plugin", "")
    Int formId = JsonUtil.GetPathIntValue(file, path + "........formId", 0)
    Return ValidPlugin(plugin) && formId > 0 && formId <= 0xFFFFFF
EndFunction

Form Function Resolve(String file, String path) Global
    If !ValidIdentity(file, path)
        Return None
    EndIf
    Return Game.GetFormFromFile(JsonUtil.GetPathIntValue(file, path + "........formId"), JsonUtil.GetPathStringValue(file, path + "........plugin"))
EndFunction

Actor Function ResolveMember(String file, Int index) Global
    String path = "........members[" + index + "]"
    ActorBase expected = Resolve(file, path + "........base") as ActorBase
    Actor placed = Resolve(file, path + "........reference") as Actor
    If !expected || !placed || placed.GetActorBase() != expected
        Return None
    EndIf
    Return placed
EndFunction

String Function Error(String filename) Global
    String file = FilePath(filename)
    JsonUtil.Load(file)
    If !JsonUtil.IsGood(file)
        Return "Could not read pack: " + JsonUtil.GetErrors(file)
    EndIf
    If JsonUtil.GetPathIntValue(file, "........schemaVersion", 0) != 1
        Return "Unsupported schema version"
    EndIf
    String id = JsonUtil.GetPathStringValue(file, "........id", "")
    If !ValidId(id)
        Debug.Trace("[LivingPast] Invalid family ID in " + file + ", value=" + id + ", bytes=" + StringUtil.GetLength(id))
        Return "Invalid family ID in " + filename
    EndIf
    If !ValidText(JsonUtil.GetPathStringValue(file, "........name", ""), 96) || !ValidText(JsonUtil.GetPathStringValue(file, "........description", ""), 1024) || !ValidText(JsonUtil.GetPathStringValue(file, "........location", ""), 128) || !ValidText(JsonUtil.GetPathStringValue(file, "........home.name", ""), 128)
        Return "Invalid family description"
    EndIf
    Int dependencies = JsonUtil.PathCount(file, "........requiredPlugins")
    If dependencies < 0 || dependencies > 8
        Return "Invalid required plugin list"
    EndIf
    Int index = 0
    While index < dependencies
        String plugin = JsonUtil.GetPathStringValue(file, "........requiredPlugins[" + index + "]", "")
        If !ValidPlugin(plugin)
            Return "Invalid required plugin name"
        EndIf
        If !Game.IsPluginInstalled(plugin)
            Return "Required plugin is missing: " + plugin
        EndIf
        index += 1
    EndWhile
    Int count = JsonUtil.PathCount(file, "........members")
    If count < 1 || count > 16
        Return "Family must have one to sixteen members"
    EndIf
    index = 0
    While index < count
        String path = "........members[" + index + "]"
        If !ValidText(JsonUtil.GetPathStringValue(file, path + "........name", ""), 96) || !ValidIdentity(file, path + "........base") || !ValidIdentity(file, path + "........reference")
            Return "Invalid member " + (index + 1)
        EndIf
        index += 1
    EndWhile
    Bool hasKey = JsonUtil.CanResolvePath(file, "........home.key")
    Bool hasDoor = JsonUtil.CanResolvePath(file, "........home.door")
    If hasKey != hasDoor || (hasKey && (!ValidIdentity(file, "........home.key") || !ValidIdentity(file, "........home.door")))
        Return "Invalid home key or door"
    EndIf
    Return ""
EndFunction

Key Function VerifiedKey(String file) Global
    Key houseKey = Resolve(file, "........home.key") as Key
    ObjectReference entrance = Resolve(file, "........home.door") as ObjectReference
    If !houseKey || !entrance || entrance.GetKey() != houseKey
        Return None
    EndIf
    Return houseKey
EndFunction



String Function DiscoveryError(String[] files, Int selected) Global
    If !files || files.Length > 32
        Return "Family folder contains more than 32 JSON files"
    EndIf
    If selected < 0 || selected >= files.Length
        Return "Invalid family selection"
    EndIf
    String problem = Error(files[selected])
    If problem != ""
        Return problem
    EndIf
    String id = JsonUtil.GetPathStringValue(FilePath(files[selected]), "........id", "")
    Int index = 0
    While index < files.Length
        If index != selected && Error(files[index]) == "" && JsonUtil.GetPathStringValue(FilePath(files[index]), "........id", "") == id
            Return "Duplicate family ID: " + id
        EndIf
        index += 1
    EndWhile
    Return ""
EndFunction
