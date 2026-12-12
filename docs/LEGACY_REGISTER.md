# The Legacy Register

In **My Legacy**, choose **New event**. Give the event a title and optionally
describe what truly happened. NPC prompts receive only the published shared
accounts that match the listener. An event without shared accounts stays private.

Write each shared account as a single paragraph about your character. Open
**Audience** beside the account to choose who knows this version. Search by
label, browse categories, or use the suggestions from your active origins and
bonds. Choose up to four audiences. **Everyone** stands alone. **Done** applies
the choices to the draft, and **Cancel** leaves the draft as it was. Use **Save
changes** to publish the event. A listener who matches several circles hears the
account once. Different accounts about the same event can coexist.

Use **Ask The Scribe** to request optional accounts for an event. Review the
source and add guidance about tone or details to keep private if you wish.
**Generate proposals** sends the selected event’s title and private account,
your guidance, existing account text and static audience IDs for that event,
and the available circles to your configured SkyrimNet model. Review the
results carefully before sharing.
Select the accounts you want and add them to your draft. Edit their text and
audiences in the journal. **Save changes** publishes the result. You can
write accounts manually if the Scribe is unavailable.

**My family** and **My established bonds** follow your current Living Past
family and bonds after SkyrimNet refreshes. **Specific characters** lets you
select the opening target, eligible nearby actors or available actors from your
established bonds. The journal binds the choice to the unique placed reference.
An account can still be heard by that character after you remove their bond.
A missing reference is shown as unavailable. You can remove the choice or keep
it in the draft and save. Save the event again after restoring a missing plugin
if its save-owned binding needs to be restored.

**Discard** reloads the last saved event. Closing or switching chapters asks
before discarding unsaved edits. A rejected write leaves the draft open. After
a lost response, use **Reconnect** to recover the saved revision. If the result
cannot be identified, the journal retains the draft and asks you to discard it
before editing the newer revision. A game load or external hide drops unsaved
edits.

The register supports 12 events, up to three accounts per event, a 96-byte title,
a 2,048-byte private account, and 320 bytes per shared account. Shared account
text across the register caps at 3,840 UTF-8 bytes. Skyrim stores everything in
the matching SKSE co-save. Save in-game after editing. Existing Legacy Register
events, title, private text, IDs and audiences remain readable. The next
successful edit or deletion publishes the new shared snapshot. Keep the matching
pre-update save and co-save if you need to roll back the mod.

## Audience definitions

Geography uses local and hold affiliations recorded by Skyrim factions. A
visitor who enters a city gains no knowledge just by crossing its gate. Actors
can remain affiliated while away. Faction membership can change through quests or
mods. These definitions cover named populations unevenly. An actor can have a
city tie and use a guild or military crime faction that gives them no matching
hold tie. Sharing with both circles covers either. Family pack locations only
suggest choices. They confer no knowledge.

All factions below belong to Skyrim.esm unless marked otherwise.

### Geographic

| Circle | Faction |
| --- | --- |
| Whiterun local ties | `TownWhiterunFaction` |
| Whiterun Hold ties | `CrimeFactionWhiterun` |
| Riften local ties | `TownRiftenFaction` |
| The Rift ties | `CrimeFactionRift` |
| Windhelm local ties | `TownWindhelmFaction` |
| Eastmarch ties | `CrimeFactionEastmarch` |
| Solitude local ties | `TownSolitudeFaction` |
| Haafingar ties | `CrimeFactionHaafingar` |
| Markarth local ties | `TownMarkarthFaction` |
| The Reach ties | `CrimeFactionReach` |
| Morthal local ties | `TownMorthalFaction` |
| Hjaalmarch ties | `CrimeFactionHjaalmarch` |
| Dawnstar local ties | `TownDawnstarFaction` |
| The Pale ties | `CrimeFactionPale` |
| Falkreath local ties | `TownFalkreathFaction` |
| Falkreath Hold ties | `CrimeFactionFalkreath` |
| Winterhold local ties | `TownWinterholdFaction` |
| Winterhold Hold ties | `CrimeFactionWinterhold` |
| Riverwood local ties | `TownRiverwoodFaction` |
| Rorikstead local ties | `TownRoriksteadFaction` |
| Ivarstead local ties | `TownIvarsteadFaction` |
| Dragon Bridge local ties | `TownDragonBridgeFaction` |
| Shor’s Stone local ties | `TownShorsStoneFaction` |

### Organizations

| Circle | Faction |
| --- | --- |
| The Companions | `CompanionsFaction` |
| The Circle | `CompanionsCircle` |
| The Thieves Guild | `ThievesGuildFaction` |
| College of Winterhold | `CollegeofWinterholdFaction` |
| The Dark Brotherhood | `DarkBrotherhoodFaction` |
| The Imperial Legion | `CWImperialFaction` |
| The Stormcloaks | `CWSonsFaction` |
| The Dawnguard | `DLC1HunterFaction` (Dawnguard.esm) |
| The Volkihar clan | `DLC1VampireCrimeFaction` (Dawnguard.esm) |

### Professions

| Circle | Faction |
| --- | --- |
| Merchants and traders | `JobMerchantFaction` |
| Innkeepers | `JobInnkeeperFaction` |
| Guards | `IsGuardFaction` |
| Bards | `JobBardFaction` |
| Blacksmiths | `JobBlacksmithFaction` |

The checked plugin records distinguish Ysolda (Whiterun city and hold), Faendal
(Whiterun Hold and Riverwood), and Mjoll (Riften and the Rift). Alfhild
Battle-Born has a Whiterun city tie while working on a farm. Adrianne and Lod
carry smith and merchant factions, Sapphire carries the Thieves Guild faction,
and Hadvar carries the Imperial Legion faction. Coverage depends on the active
records and runtime ranks. A faction may include an actor serving multiple roles
or omit a plausible member. For example, Hulda has rank −1 in both the
innkeeper and merchant factions in the inspected NPC record. A character
introduced by a mod needs the corresponding membership to qualify. The
Dawnguard uses the hunter affiliation and the Volkihar circle uses the clan's
crime affiliation. The optional factions require Dawnguard.esm.

## Verification

Run the repository tests and build, the Papyrus compiler, and the package
validator. Test the journal in Chromium and render the speaker template with
controlled inputs using the SkyrimNet DevKit.

```powershell
node tests/legacy-visual-preview.mjs $playwrightModule $chromiumExe $evidenceDirectory
node tests/legacy-prompt-preview.mjs $contentValidator $evidenceDirectory
node tests/legacy-writing-preview.mjs $contentValidator $evidenceDirectory $preScribeRevision
```

The DevKit fixtures simulate the SkyrimNet decorators and exercise the speaker
template's logic. They cover overlap, different versions, outsiders, current
family and bond revisions, missing packages and bindings, stale or partial
slots, maximum text and account count, and route exclusions. The Scribe
fixture also renders the Legacy writing prompt and compares seven historical
writing routes with the pre-Scribe revision.

The bridge sends event details in two revision-checked replies. At the maximum
field lengths, the private reply is 2,178 bytes and the shared reply is 3,059
bytes. A complete save payload is at most 5,211 bytes, sent as UTF-8-safe echoed
chunks of at most 1,024 bytes each. A full event list is at most 1,393 bytes. The
shared snapshot contains at most 75 cells. It stores passages once and omits the
title and truth. An eligible route for an empty save reads the Legacy revision
once. The new format makes at most 15 storage decorator reads and tests up to
37 distinct static faction predicates on an eligible render, with one query for
each faction in use. The template checks family, bonds and specific-recipient
markers only when an account uses that circle. The account body is capped at
3,948 bytes including bullet prefixes and line breaks. These are source bounds.
Local compiler and render timings do not establish native Skyrim performance.

### In-game Scribe check

Install the production ZIP in MO2 and use a disposable copy of a save from
Circles of Knowledge with its matching SKSE co-save. Open a saved event, choose
**Ask The Scribe**, and make one authorized generation with the configured
model. Review the proposals, add one or two to the draft, edit an audience,
and use **Save changes**. Close and reopen the journal to confirm the saved
draft and its previous accounts. Keep any personal prompt or log local.

### In-game audience check

Use the production ZIP in MO2 and load a disposable copy of a save containing
previously saved Legacy Register events with its matching SKSE co-save.

1. Open a previous event and confirm its title, text, ID and audience chips.
   Add a departure account for family and Whiterun local ties, then a different
   version for Whiterun Hold. Try the search, selection, Cancel, save and reopen
   in Magelight. Check another chapter still reads normally.
2. In the installed game, compare an eligible town member, an outside-town
   hold member and a speaker outside the hold. Check one profession or
   organization, Everyone, and a specific unique actor. A precise result
   includes one copy of each eligible version and no title or private truth.
   Verify the speaker remains the recipient in NPC-to-NPC dialogue. Check
   changes to family and bonds after the normal SkyrimNet refresh.
3. When available, inspect a naturally generated eligible NPC Thoughts request
   for the same recipient rules. Keep request captures local. Named template
   previews and browser mocks provide separate evidence.

For read-only MCP discovery and context checks, see the
[Echoes tooling procedures](research/echoes/tooling/procedures.md).
