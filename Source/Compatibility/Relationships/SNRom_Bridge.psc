Scriptname SNRom_Bridge extends Quest
{Compile-only declarations from SkyrimNet Relationships v2.6.1.
This stub is never compiled or distributed. The installed mod supplies the script.}

String Function PlaythroughId() Global
    Return ""
EndFunction
String Function StoreFile() Global
    Return ""
EndFunction
String Function LegacyStoreFile() Global
    Return ""
EndFunction
Faction Function ResolveBondFaction() Global
    Return None
EndFunction
Bool Function IsEnrolled(Actor akActor) Global
    Return False
EndFunction
Int Function PointsOf(Actor akActor) Global
    Return 0
EndFunction
Int Function TierForPoints(Int aiPoints) Global
    Return 0
EndFunction
String Function TierName(Int aiTier) Global
    Return ""
EndFunction
String Function ShownTierName(Actor akActor, Int aiTier)
    Return ""
EndFunction
String Function StoreGetText(Actor akActor, String asField, String asStoreName = "", Int aiFormId = 0) Global
    Return ""
EndFunction
Bool Function IsPerson(Actor akActor)
    Return False
EndFunction
Bool Function SeedReadInFlight()
    Return False
EndFunction
Function SetPlayerHistory(Actor akActor, String asText)
EndFunction
String Function EnrollByHand(Actor akActor)
    Return ""
EndFunction
