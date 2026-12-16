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
    Bool atSegmentStart = True
    While index < size
        Int code = StringUtil.AsOrd(StringUtil.GetNthChar(value, index))
        If !(((code >= 97 && code <= 122) || (code >= 65 && code <= 90)) || (code >= 48 && code <= 57) || code == 46 || code == 95 || code == 45)
            Debug.Trace("[LivingPast] Family ID rejected at byte " + index + ": " + code + ", value=" + value)
            Return False
        EndIf
        If atSegmentStart && !((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122))
            Return False
        EndIf
        atSegmentStart = code == 46 && dot < 0
        If atSegmentStart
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
    If JsonUtil.CanResolvePath(file, "........catalog") && !JsonUtil.IsPathObject(file, "........catalog")
        Return "Invalid catalog metadata"
    EndIf
    If !ValidCatalogField(file, "........catalog.region", 32) || !ValidCatalogField(file, "........catalog.category", 24) || !ValidCatalogField(file, "........catalog.keywords", 128)
        Return "Invalid catalog fields"
    EndIf
    If JsonUtil.CanResolvePath(file, "........catalog.provenance")
        String provenance = JsonUtil.GetPathStringValue(file, "........catalog.provenance", "")
        If provenance != "community" && (provenance != "official" || StringUtil.Find(id, "jeepayjipex.") != 0)
            Return "Invalid catalog provenance"
        EndIf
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
    If !houseKey || !entrance || entrance.IsDeleted() || entrance.GetKey() != houseKey
        Return None
    EndIf
    Return houseKey
EndFunction



String Function CatalogKey(String suffix) Global
    Return "LivingPast.Family.Catalog." + suffix
EndFunction

Function ClearIndex(Actor player) Global
    StorageUtil.ClearObjIntValuePrefix(player, CatalogKey(""))
    StorageUtil.ClearObjStringListPrefix(player, CatalogKey(""))
    StorageUtil.UnsetStringValue(player, CatalogKey("ActiveFile"))
EndFunction

Int Function IndexCount(Actor player) Global
    Return StorageUtil.GetIntValue(player, CatalogKey("Count"), -1)
EndFunction

String Function IndexFile(Actor player, Int index) Global
    If index < 0 || index >= IndexCount(player)
        Return ""
    EndIf
    If StorageUtil.GetIntValue(player, CatalogKey("Error." + index), 0)
        Return ""
    EndIf
    Return FilePath(StorageUtil.StringListGet(player, CatalogKey("Files"), index))
EndFunction

Int Function IndexOf(Actor player, String id) Global
    If id == ""
        Return -1
    EndIf
    Int index = StorageUtil.GetIntValue(player, CatalogKey("Id." + id), -1)
    If IndexFile(player, index) == ""
        Return -1
    EndIf
    Return index
EndFunction

String Function ActiveFile(Actor player, String id) Global
    If IndexCount(player) >= 0
        Return IndexFile(player, IndexOf(player, id))
    EndIf
    String file = StorageUtil.GetStringValue(player, CatalogKey("ActiveFile"), "")
    If file != "" && JsonUtil.GetPathStringValue(file, "........id", "") == id
        Return file
    EndIf
    Return ""
EndFunction

String Function FindActiveFile(String id) Global
    Float started = Utility.GetCurrentRealTime()
    String[] files = Discover()
    String selected = ""
    Int index = 0
    While files && index < files.Length
        String filename = files[index]
        String file = FilePath(filename)
        JsonUtil.Unload(file, False)
        JsonUtil.Load(file)
        ; Only a second valid pack with the same ID invalidates a match.
        If JsonUtil.GetPathStringValue(file, "........id", "") == id && Error(filename) == ""
            If selected != ""
                selected = ""
                index = files.Length
            Else
                selected = file
            EndIf
        EndIf
        index += 1
    EndWhile
    Debug.Trace("[LivingPast performance] active_origin_lookup_ms=" + ((Utility.GetCurrentRealTime() - started) * 1000.0))
    Return selected
EndFunction

Bool Function BuildIndex(Actor player) Global
    If IndexCount(player) >= 0
        Return True
    EndIf
    ClearIndex(player)
    Float started = Utility.GetCurrentRealTime()
    String[] files = Discover()
    Int count = 0
    If files
        count = files.Length
    ElseIf JsonUtil.JsonExists(FilePath("battle-born.json")) || JsonUtil.JsonExists(FilePath("gray-mane.json"))
        Debug.Trace("[LivingPast] Family folder returned no array but installed packs exist")
        Return False
    EndIf
    String fileKey = CatalogKey("Files")
    If count > 0 && !StorageUtil.StringListCopy(player, fileKey, files)
        Return False
    EndIf
    If StorageUtil.StringListCount(player, fileKey) != count
        Return False
    EndIf
    Int index = 0
    While index < count
        String filename = files[index]
        String file = FilePath(filename)
        JsonUtil.Unload(file, False)
        String problem = Error(filename)
        If problem == ""
            String id = JsonUtil.GetPathStringValue(file, "........id", "")
            String idKey = CatalogKey("Id." + id)
            Int previous = StorageUtil.GetIntValue(player, idKey, -1)
            If previous >= 0
                problem = "Duplicate family ID: " + id
                StorageUtil.SetIntValue(player, CatalogKey("Error." + previous), 1)
            Else
                StorageUtil.SetIntValue(player, idKey, index)
            EndIf
        EndIf
        If problem != ""
            Debug.Trace("[LivingPast] Family pack skipped: " + filename + ": " + problem)
            StorageUtil.SetIntValue(player, CatalogKey("Error." + index), 1)
        EndIf
        index += 1
    EndWhile
    StorageUtil.SetIntValue(player, CatalogKey("Count"), count)
    Debug.Trace("[LivingPast performance] family_index_files=" + count + " elapsed_ms=" + ((Utility.GetCurrentRealTime() - started) * 1000.0))
    Return IndexCount(player) == count
EndFunction

String Function CatalogText(String file, String path, Int maximum) Global
    String value = JsonUtil.GetPathStringValue(file, path, "")
    If ValidText(value, maximum)
        Return value
    EndIf
    Return ""
EndFunction

Bool Function ValidCatalogField(String file, String path, Int maximum) Global
    Return !JsonUtil.CanResolvePath(file, path) || (JsonUtil.IsPathString(file, path) && ValidText(JsonUtil.GetPathStringValue(file, path, ""), maximum))
EndFunction
