# Bonds of the Past

Open Living Past with **Insert** during gameplay. Choose **My Bonds → New bond**
to select the character at your crosshair when the journal opened or one of the
nearby characters. **Refresh** searches the current loaded area again. Close the
journal and aim at another character to change the opening target.

Choose the nature of the bond and optionally write your shared history. The
Scribe offers an editable proposal on request. Accept the proposal into the
draft, then select **Save bond** and save Skyrim normally. Saved bonds can be
edited or removed from anywhere. An unavailable character keeps their saved
name, nature and history in the journal. Drafts survive in-journal navigation.
New unsaved bonds appear under **New drafts** and can be reopened or discarded there.
Closing the UI or loading a save clears unsaved drafts.

## Compatibility

- SKSE provides the opening crosshair reference. A character is eligible if the
  defining full or light plugin and its local placed-reference ID round-trip
  through SKSE, and the actor's base record is marked Unique. The check is
  intentionally conservative while there is no portable way to distinguish
  reusable placed actors from actors with stable individual identities. Runtime
  spawns and shared population records are excluded. Two supported references
  may share a name or base and still have separate bonds.
- The optional [powerofthree's Papyrus Extender](https://github.com/powerof3/PapyrusExtenderSSE/blob/v6.5.1/src/Papyrus/Functions/Game.cpp)
  performs the nearby search over loaded references within 2,048 game units.
  The journal checks up to 64 candidates and keeps up to eight, ordered by
  distance then reference ID. The crosshair and saved journal are available
  when this lookup is absent. Use the Extender's Papyrus sources in the compile
  imports in addition to the usual Living Past sources.
- [Relationships 2.6.1](https://fateless.ai/plugins/deadohiosky/relationships)
  exposes general bond state to third-party SKSE plugins through its public
  read-only C++ API. The optional Living Past adapter uses the v2.6.1
  Papyrus quest methods for history and enrollment. Relationships owns
  standing and its current roster.

Each playthrough holds up to 128 bonds. The custom nature supports 96 UTF-8 bytes
and shared history supports 2,048 UTF-8 bytes.

## Sync with Relationships 2.6.1

In **My Bonds**, open **Settings** in the sidebar connection card and enable
**Sync with Relationships**. This setting is saved with the current Skyrim save. The integration checks the v2.6.1 SKSE build and quest
before accessing the roster. The journal keeps Skyrim running while sync is
enabled because Relationships calls SkyrimNet to identify the active store.
**Refresh** in the connection card reads current standing and roster membership. **Load more** continues large rosters, and the sidebar
reports unsupported placed references. Linked rows and the character header show standing from Relationships.
Reading the roster creates no local story or prompt.

Open **Review shared history** on a linked actor to see the current Relationships
account and the preview to share. Conflicts and overlong previews expand this
section automatically. Use **Use this history in my draft** to adopt the current
Relationships account into your full Living Past story.
An actor with no authored past starts with an empty editor. Choose a nature
before saving a new established bond.

For linked records, **Save bond** saves the full Living Past story and sends
the shown history preview to Relationships. A preview combines the bond
nature and shared history. Edit or shorten it explicitly when it exceeds
400 UTF-8 bytes. The local story retains up to 2,048 UTF-8 bytes. Apply checks
the current upstream history, preserves a conflicting value until you confirm
replacement, and verifies the stored text before enrolling a new actor.
Existing enrollees can be reassessed through Relationships when the history
changes. Standing is measured by that mod. Preserving or retrying the same
verified text does not request another re-read.

Open **Link options** and uncheck **Link this bond to Relationships** to save a
local-only bond. Detaching
also removes an imported row from My Bonds. Reopen a local entry or select the
actor again to reattach. **Remove bond** deletes the Living Past story. It does
not remove the actor or history from Relationships. Characters deliberately
removed from Relationships stay removed until you enroll them in its own UI.

Relationships history is shared by saves within the same SkyrimNet
playthrough. Older branches can see the history saved by a later branch.
Living Past keeps its full text and synchronization choices in the current
save. When a complete export is still identical to the live Relationships
history, the direct-dialogue prompt avoids injecting that account a second
time. A shortened export leaves the full chronicle account available.

The adapter uses the installed v2.6.1 quest's internal methods. Its compile-only
declarations are excluded from the package, and the core never calls the
adapter without the matching SKSE build and integration plugin.
[Relationships setter](https://github.com/deadohiosky48/SkyrimNet-Relationships/blob/v2.6.1/src/scripts/SNRom_Bridge.psc#L8704-L8736),
[enrollment](https://github.com/deadohiosky48/SkyrimNet-Relationships/blob/v2.6.1/src/scripts/SNRom_Bridge.psc#L1181-L1210)
and [store selection](https://github.com/deadohiosky48/SkyrimNet-Relationships/blob/v2.6.1/src/scripts/SNRom_Bridge.psc#L3380-L3409).

## In-game verification

1. Press **Insert** soon after starting or loading a disposable game, including
   while the register is preparing. Press again if Magelight was unavailable on
   the first attempt. Confirm a single journal opens, pending text clears when
   the bridge is ready, and reopening captures a fresh target. Repeat with an
   empty crosshair, a reusable actor and a named mod-added actor. Confirm
   the opening snapshot and refresh while the journal is paused. Check a pair
   of active placed references that share a displayed name if available.
2. Save two bonds, close, travel and edit one from a distance. Save Skyrim as
   **A**, load unrelated **B**, and return to **A**. Confirm that the journal,
   Scribe context and prompt data stay with their own save. Where possible
   remove a target plugin in a disposable setup, then check orphan editing
   and removal. Never save a normal playthrough with its dependencies removed.
3. Inspect SkyrimNet's recipient prompt with an empty and then a populated
   history, combined with an active family origin and player profile. Check a
   third-party NPC, non-player dialogue, and a removed bond. Treat a rendered
   fact and the model's resulting reply as separate observations.
4. Switch between two bonds and the other chapters while using The Scribe.
   Cancel a pending proposal, then accept an edited proposal on the correct
   target. Confirm manual writing still works if generation is unavailable.
5. In a disposable playthrough, enable sync and check that an enrolled NPC with
   no authored history appears with live standing and no Living Past projection.
   Save a new linked bond for a never-enrolled NPC. Confirm their roster entry
   and inspect the first seed request for the supplied history and PLAYER_STATED.
   Check the resulting standing separately. Refresh repeatedly, edit each
   journal, test conflicting and shortened previews, and detach or remove a
   local entry. Load A/B/A and an older branch of A. Test the original chapters
   and a profile with Relationships absent or at an incompatible version.
