# Character journal validation

Install `LivingPast-Character-Journal-v0.3.zip` as a winning MO2 mod, replacing the previous Living Past package. Enable the plugin and the Living Past SkyrimNet content bundle. SkyrimNet 1.1.1, Magelight, SKSE and PapyrusUtil remain required. Use disposable saves and retain their SKSE co-saves.

1. Open the journal, switch between My Character and My Family and verify unsaved edits survive navigation. Close or load another save and verify unsaved edits are discarded.
2. Select Battle-Born or Gray-Mane. Test role, shared family history, family-only personal passage, activation, recognition in dialogue, save/reload and duplicate key protection.
3. Try the writing assistant on each field. Generate, edit, cancel, retry and accept a proposal. Confirm cancellation and failures preserve the original draft and that nothing is saved until explicitly activated.
4. Start generation, close the journal or load a different save, then verify a late response cannot overwrite the other character's draft.
5. Save distinct Living Past profiles in two saves, reload each and inspect SkyrimNet prompts. The profile is a Living Past prompt projection; it does not edit SkyrimNet's native Save-Specific biography. Verify unrelated NPCs do not receive private backstory or family-only text.
6. Check a third-party family pack and verify unavailable packs do not erase the existing origin.

SkyrimNet's public callback does not include a request identifier. The implementation uses a bounded persistent callback-slot registry so callbacks can be associated with their original requests across save loads. A provider that never calls back can leave a slot occupied; after 32 such requests, generation is unavailable until the game has stopped and the runtime registry file `SKSE/Plugins/StorageUtilData/LivingPast/Runtime/WritingRequests.json` is removed. Do not remove it while the game is running because outstanding callbacks could be misidentified. The public callback supplies only response and success, with no request identifier or documented process/save lifetime guarantee. Automatic safe recovery remains deferred to a future reliability milestone before public release. The provider callback behavior and actual prompt rendering require in-game validation.
