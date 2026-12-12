# The Legacy Register

Open **My Legacy** in the Living Past journal. Use **New event**, add a title and
optionally describe what truly happened. Only the journal receives the title and
private account. An event with no shared accounts remains private.

Write each shared account as a single paragraph about your character. Each
account needs at least one audience. **Everyone** stands alone. **The Companions**
and **The Circle** can be combined. Membership in either grants the same account
once. A character can hear multiple versions of an event. SkyrimNet receives
those versions as accounts the speaker has heard and decides how to use them.

**Save changes** publishes the whole event after Skyrim acknowledges it. **Discard**
reloads the last saved event. Closing the journal from its own controls or
switching chapters asks before discarding edits. If the game rejects a save,
the draft stays open. Use **Reconnect** after a lost response to reread the saved
revision. If the register changed and the result cannot be confirmed, the
journal keeps the draft visible and asks you to discard it before editing the
new revision. A game load or external hide drops unsaved edits.

The register allows 12 events, up to three accounts per event, a 96-byte title,
a 2,048-byte private account, and up to 320 bytes per shared account. All shared
account text together can use up to 3,840 UTF-8 bytes. Skyrim saves the register
with its SKSE co-save. Save the game after editing. Older saves start with an
empty register. First Echo qualification data remains separate.

## Install and verify in Skyrim

Install the production ZIP as a replacement in MO2. Disable the previous Living
Past mod entry or use MO2's replace option so that the installed external bundle
contains the single Legacy system-head submodule. Keep the prior mod and a
matching advanced save and co-save available for rollback. Use the normal MO2
launch and a disposable manual save for verification.

1. Open the journal with Insert. Check all four chapters. In My Legacy create a
   private event and another event with one account for both factions, one for
   the Circle alone, and one for Everyone. Use distinct marker words. Check
   scrolling, Save, Discard, deletion confirmation and close. Close and reopen
   the journal and confirm the saved state. Edit the shared text and delete the
   event after the audience tests.
2. On the active copy, check the direct section **Accounts you have heard about
   the player** with read-only SkyrimNet MCP Dialogue previews. Resolve live
   actor UUIDs and current faction membership first. For a speaker in both
   factions, expect each account exactly once. For a speaker in neither, expect
   the Everyone account. For NPC-to-NPC dialogue, the speaker is the recipient.
   Check marker counts in the direct section and check that the private title
   and truth are absent. Repeat after editing and deletion with normal context
   refresh. Cache freshness can vary. A persistent mismatch after refresh is
   a defect.
3. Inspect the Thoughts system-head context, including warmup and hidden-player
   exclusions. First Echo evidence covers native Thoughts payloads with the old
   projection. Check the new section in a naturally occurring eligible NPC
   Thoughts request when available. Named Thoughts previews can lack context
   present in a native request. Use a request capture only with authorization.
4. Save checkpoint A with active shared data. Load an older checkpoint B with
   its matching SKSE co-save. Confirm the register is empty and the same eligible
   dialogue speaker has no direct section after refresh. Reload A and confirm
   the register and the same section return. Keep other SkyrimNet data and
   caching settings as they were. Use this single A/B/A check for save isolation.

For local MCP discovery and read-only previews, use the
[Echoes tooling procedures](research/echoes/tooling/procedures.md). No fixture,
provider request or save-load automation is part of the production package.

## Offline verification

The existing test, build and package validation commands cover the portable
checks. The browser test takes a Playwright module path, Chromium executable and
an optional output directory.

```powershell
node tests/legacy-visual-preview.mjs $playwrightModule $chromiumExe $evidenceDirectory
```

With a simulated bridge, opening the chapter uses one handshake and one list
request. Opening an event uses one detail request. Saving uses a reset, one to
four draft chunks and one commit acknowledgement. Deleting uses one request.
Papyrus reads the register as one bounded list snapshot. The template makes at
most four storage decorator reads and two faction checks, with only relevant
factions checked. An inactive save makes one storage read on an eligible route.
The added account body is capped at 3,948 UTF-8 bytes including bullet prefixes
and line breaks, with a fixed heading and guidance above it. These are source
bounds and browser observations. Native timings, persistence and cache behavior
are checked in the game.
