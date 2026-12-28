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

Bool Function MatchesIdentity(String file, String path, String plugin, Int formId) Global
    String pluginPath = path + "........plugin"
    String idPath = path + "........formId"
    Return JsonUtil.IsPathObject(file, path) && JsonUtil.IsPathString(file, pluginPath) && JsonUtil.GetPathStringValue(file, pluginPath, "") == plugin && JsonUtil.IsPathNumber(file, idPath) && JsonUtil.GetPathIntValue(file, idPath, 0) == formId && JsonUtil.GetPathFloatValue(file, idPath, 0.0) == formId as Float
EndFunction

Bool Function DoorMatchesKey(String file, Key houseKey) Global
    ObjectReference entrance = Resolve(file, "........home.door") as ObjectReference
    Int[] reviewed = OfficialKey(JsonUtil.GetPathStringValue(file, "........id", ""))
    If MatchesOfficialKey(file, reviewed)
        Return MatchesIdentity(file, "........home.door", KeyPlugin(reviewed), reviewed[1]) && DoorPairMatchesKey(reviewed, houseKey)
    EndIf
    Return ReferenceMatchesKey(entrance, houseKey)
EndFunction

Bool Function IsEnabledDoor(ObjectReference entrance) Global
    Return entrance && !entrance.IsDeleted() && !entrance.IsDisabled() && (entrance.GetBaseObject() as Door)
EndFunction

Bool Function ReferenceMatchesKey(ObjectReference entrance, Key houseKey) Global
    Return houseKey && IsEnabledDoor(entrance) && entrance.GetKey() == houseKey
EndFunction

Key Function AvailableKey(String file) Global
    String path = "........home.key"
    Key houseKey = Resolve(file, path) as Key
    If !houseKey
        Return None
    EndIf
    Int[] reviewed = OfficialKey(JsonUtil.GetPathStringValue(file, "........id", ""))
    If reviewed
        If MatchesOfficialKey(file, reviewed)
            Return houseKey
        EndIf
    ElseIf JsonUtil.GetPathStringValue(file, "........catalog.provenance", "") != "official" && DoorMatchesKey(file, houseKey)
        Return houseKey
    EndIf
    Return None
EndFunction

Bool Function MatchesOfficialKey(String file, Int[] reviewed) Global
    If !reviewed
        Return False
    EndIf
    Return MatchesIdentity(file, "........home.key", KeyPlugin(reviewed), reviewed[0])
EndFunction

String Function KeyPlugin(Int[] reviewed) Global
    If reviewed[3] == 1
        Return "Dragonborn.esm"
    EndIf
    Return "Skyrim.esm"
EndFunction

Int[] Function KeyIdentity(Int formId, Int keyedDoor, Int pairedDoor, Bool dragonborn = False) Global
    Int[] identity = new Int[4]
    identity[0] = formId
    identity[1] = keyedDoor
    identity[2] = pairedDoor
    identity[3] = dragonborn as Int
    Return identity
EndFunction

Int[] Function OfficialKey(String familyId) Global
    ; Official key fallback is limited to the reviewed family and key form.
    If familyId == "jeepayjipex.addvar-and-greta"
        Return KeyIdentity(0x0C13C3, 0x016A9A, 0x037F46)
    ElseIf familyId == "jeepayjipex.ainethachs-family"
        Return KeyIdentity(0x06565C, 0x0170CD, 0x01779B)
    ElseIf familyId == "jeepayjipex.alor"
        Return KeyIdentity(0x018453, 0x017F29, 0x017EF5, True)
    ElseIf familyId == "jeepayjipex.alvor-and-sigrid"
        Return KeyIdentity(0x036A3D, 0x0133FB, 0x013420)
    ElseIf familyId == "jeepayjipex.amren-and-saffir"
        Return KeyIdentity(0x093B06, 0x016687, 0x01A6F2)
    ElseIf familyId == "jeepayjipex.atheron"
        Return KeyIdentity(0x09C7DA, 0x01683E, 0x016969)
    ElseIf familyId == "jeepayjipex.avenicci-and-war-bear"
        Return KeyIdentity(0x093B12, 0x06181C, 0x0252CD)
    ElseIf familyId == "jeepayjipex.battle-born"
        Return KeyIdentity(0x093B0C, 0x016647, 0x056F99)
    ElseIf familyId == "jeepayjipex.beirand-and-sayma"
        Return KeyIdentity(0x0C13CC, 0x016A78, 0x037F27)
    ElseIf familyId == "jeepayjipex.beitild-and-leigelf"
        Return KeyIdentity(0x09DA2D, 0x013C11, 0x017744)
    ElseIf familyId == "jeepayjipex.birna-and-ranmir"
        Return KeyIdentity(0x09E28F, 0x0177F7, 0x0175AE)
    ElseIf familyId == "jeepayjipex.black-briar"
        Return KeyIdentity(0x0FDEB7, 0x104BA8, 0x104BA6)
    ElseIf familyId == "jeepayjipex.bolli-and-nivenor"
        Return KeyIdentity(0x0FDEB6, 0x016CBE, 0x042281)
    ElseIf familyId == "jeepayjipex.bothela-and-odvan"
        Return KeyIdentity(0x065678, 0x016F08, 0x016E48)
    ElseIf familyId == "jeepayjipex.caerellius-and-velothi"
        Return KeyIdentity(0x018455, 0x017F0B, 0x017EF3, True)
    ElseIf familyId == "jeepayjipex.corpselight-farm-family"
        Return KeyIdentity(0x0C1395, 0x0141F5, 0x01776A)
    ElseIf familyId == "jeepayjipex.cruel-sea"
        Return KeyIdentity(0x09C86A, 0x01688C, 0x01695A)
    ElseIf familyId == "jeepayjipex.daighre-and-erith"
        Return KeyIdentity(0x065667, 0x019994, 0x019961)
    ElseIf familyId == "jeepayjipex.dengeirs-family"
        Return KeyIdentity(0x0C13A5, 0x014072, 0x01775F)
    ElseIf familyId == "jeepayjipex.deor-and-yrsa"
        Return KeyIdentity(0x018FA4, 0x018F90, 0x019B57, True)
    ElseIf familyId == "jeepayjipex.dushnikh-yal-clan"
        Return KeyIdentity(0x06566A, 0x019919, 0x097E59)
    ElseIf familyId == "jeepayjipex.edla-and-nikulas"
        Return KeyIdentity(0x018FBB, 0x018F59, 0x019C73, True)
    ElseIf familyId == "jeepayjipex.elgrim-and-hafjorg"
        Return KeyIdentity(0x0FDEBA, 0x016D3E, 0x016C1B)
    ElseIf familyId == "jeepayjipex.endon-and-kerah"
        Return KeyIdentity(0x065672, 0x07609C, 0x07609B)
    ElseIf familyId == "jeepayjipex.enmon-and-mena"
        Return KeyIdentity(0x06565E, 0x0E3391, 0x0E3459)
    ElseIf familyId == "jeepayjipex.erikur-and-gisli"
        Return KeyIdentity(0x0C13E1, 0x05F1BF, 0x090E58)
    ElseIf familyId == "jeepayjipex.falion-and-jonna"
        Return KeyIdentity(0x09E298, 0x0177B9, 0x01737A)
    ElseIf familyId == "jeepayjipex.fellstar-farm-family"
        Return KeyIdentity(0x106E23, 0x01709B, 0x017793)
    ElseIf familyId == "jeepayjipex.fire-tamer"
        Return KeyIdentity(0x0FDEBE, 0x053087, 0x053099)
    ElseIf familyId == "jeepayjipex.gerdur-and-hod"
        Return KeyIdentity(0x036A40, 0x013407, 0x013423)
    ElseIf familyId == "jeepayjipex.gray-mane"
        Return KeyIdentity(0x093B0B, 0x016617, 0x01A6FF)
    ElseIf familyId == "jeepayjipex.gray-pine-goods-family"
        Return KeyIdentity(0x0C13A7, 0x0AED4F, 0x0AED50)
    ElseIf familyId == "jeepayjipex.hilde-and-sven"
        Return KeyIdentity(0x036A41, 0x01CBAF, 0x01CBB0)
    ElseIf familyId == "jeepayjipex.honey-hand"
        Return KeyIdentity(0x0FDEB3, 0x016C8E, 0x04228D)
    ElseIf familyId == "jeepayjipex.horgeir-and-olda"
        Return KeyIdentity(0x0B8761, 0x013F21, 0x017755)
    ElseIf familyId == "jeepayjipex.ienth"
        Return KeyIdentity(0x018457, 0x018296, 0x018685, True)
    ElseIf familyId == "jeepayjipex.katlas-farm-family"
        Return KeyIdentity(0x098B7D, 0x016462, 0x01635C)
    ElseIf familyId == "jeepayjipex.lemkils-family"
        Return KeyIdentity(0x09E133, 0x0177CD, 0x0174D5)
    ElseIf familyId == "jeepayjipex.loreius"
        Return KeyIdentity(0x065651, 0x01649A, 0x016365)
    ElseIf familyId == "jeepayjipex.lylvieve"
        Return KeyIdentity(0x0B8764, 0x013DD2, 0x01775B)
    ElseIf familyId == "jeepayjipex.mor-khazgur-clan"
        Return KeyIdentity(0x065669, 0x05B682, 0x05B18D)
    ElseIf familyId == "jeepayjipex.morrard-and-onis"
        Return KeyIdentity(0x0C13C6, 0x016A68, 0x037F24)
    ElseIf familyId == "jeepayjipex.oslaf-and-finna"
        Return KeyIdentity(0x018F9F, 0x018F7A, 0x019B58, True)
    ElseIf familyId == "jeepayjipex.radiant-raiment-sisters"
        Return KeyIdentity(0x0C13F3, 0x016A7A, 0x037F26)
    ElseIf familyId == "jeepayjipex.rock-chucker-and-crag-jumper"
        Return KeyIdentity(0x09C6FD, 0x013B0A, 0x076B48)
    ElseIf familyId == "jeepayjipex.rustleif-and-seren"
        Return KeyIdentity(0x09DA39, 0x013D01, 0x01774A)
    ElseIf familyId == "jeepayjipex.sable-hilt"
        Return KeyIdentity(0x093B0F, 0x016729, 0x01A81E)
    ElseIf familyId == "jeepayjipex.sadri"
        Return KeyIdentity(0x09C86F, 0x01682E, 0x016968)
    ElseIf familyId == "jeepayjipex.salvius"
        Return KeyIdentity(0x065661, 0x01650A, 0x016374)
    ElseIf familyId == "jeepayjipex.san"
        Return KeyIdentity(0x0C13E4, 0x016AEA, 0x037F45)
    ElseIf familyId == "jeepayjipex.shatter-shield"
        Return KeyIdentity(0x09C86C, 0x01686E, 0x01695B)
    ElseIf familyId == "jeepayjipex.silver-blood"
        Return KeyIdentity(0x06566C, 0x079AF2, 0x07BDBE)
    ElseIf familyId == "jeepayjipex.skaggi-and-sosia"
        Return KeyIdentity(0x065663, 0x0199A3, 0x01996B)
    ElseIf familyId == "jeepayjipex.snow-shod"
        Return KeyIdentity(0x0FDEC0, 0x016C3E, 0x04227F)
    ElseIf familyId == "jeepayjipex.stonehills-family"
        Return KeyIdentity(0x09E2A2, 0x0177E7, 0x017532)
    ElseIf familyId == "jeepayjipex.thonnirs-family"
        Return KeyIdentity(0x09E299, 0x0177BB, 0x0173F0)
    ElseIf familyId == "jeepayjipex.valentia"
        Return KeyIdentity(0x093B09, 0x016627, 0x01A6FC)
    ElseIf familyId == "jeepayjipex.valerius"
        Return KeyIdentity(0x036A3F, 0x070E68, 0x070E69)
    ElseIf familyId == "jeepayjipex.windhelm-stable-family"
        Return KeyIdentity(0x09C870, 0x0E2C72, 0x0E2BE3)
    EndIf
    Return None
EndFunction

Int[] Function AdditionalOfficialKey(String familyId) Global
    ; Second key where the official records verify another keyed family property.
    If familyId == "jeepayjipex.beirand-and-sayma"
        Return KeyIdentity(0x0C13CF, 0x037F3A, 0x037F3C)
    ElseIf familyId == "jeepayjipex.black-briar"
        Return KeyIdentity(0x0FDEB9, 0x04228B, 0x04228C)
    ElseIf familyId == "jeepayjipex.bolli-and-nivenor"
        Return KeyIdentity(0x0FDEBF, 0x094E71, 0x098E6A)
    ElseIf familyId == "jeepayjipex.horgeir-and-olda"
        Return KeyIdentity(0x0F49BE, 0x013E3E, 0x017752)
    ElseIf familyId == "jeepayjipex.rock-chucker-and-crag-jumper"
        Return KeyIdentity(0x0F18F9, 0x017515, 0x0177DE)
    ElseIf familyId == "jeepayjipex.shatter-shield"
        Return KeyIdentity(0x09C867, 0x01E186, 0x0A17DB)
    EndIf
    Return None
EndFunction

Key Function AvailableAdditionalKey(String file, Int[] reviewed) Global
    If !reviewed || !MatchesOfficialKey(file, OfficialKey(JsonUtil.GetPathStringValue(file, "........id", "")))
        Return None
    EndIf
    Return Game.GetFormFromFile(reviewed[0], KeyPlugin(reviewed)) as Key
EndFunction

Bool Function DoorPairMatchesKey(Int[] reviewed, Key houseKey) Global
    String plugin = KeyPlugin(reviewed)
    ObjectReference entrance = Game.GetFormFromFile(reviewed[1], plugin) as ObjectReference
    ObjectReference paired = Game.GetFormFromFile(reviewed[2], plugin) as ObjectReference
    Return ReferenceMatchesKey(entrance, houseKey) && IsEnabledDoor(paired)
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
