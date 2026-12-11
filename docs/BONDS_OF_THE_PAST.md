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
  read-only C++ API. The installed Papyrus sources expose internal dashboard
  and marriage operations. Living Past detects the loaded version through
  SKSE and leaves mechanical relationship state under Relationships' control.

Each playthrough holds up to 128 bonds. The custom nature supports 96 UTF-8 bytes
and shared history supports 2,048 UTF-8 bytes.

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
5. Check the original character and family chapters. Exercise Relationships
   both absent and detected if supported by your test setup.
