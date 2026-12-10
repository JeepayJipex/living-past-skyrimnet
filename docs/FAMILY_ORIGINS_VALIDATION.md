# Family Origins v0.1 manual validation

Install the archive as a winning MO2 mod with SKSE, PapyrusUtil, Magelight 1.8.0 and SkyrimNet 1.1.1. Enable the Living Past SkyrimNet bundle. Use disposable saves and preserve their SKSE co-saves.

1. Open the journal with Insert. Confirm Gray-Mane and Battle-Born appear with their members and home. Choose a family, select a custom relationship, enter a multiline Unicode history and activate it. Save the game.
2. Reload the save and reopen the origin. Compare the relationship and history exactly. Edit the history, save again, then reload the earlier save to verify rollback.
3. Speak to a listed family member. Inspect the full SkyrimNet request and confirm the declared relationship and current shared history appear. Repeat after editing to confirm the previous version is absent. Inspect an unrelated NPC, hidden-player dialogue and nondialogue requests for private text.
4. Add a distinct personal backstory and explicitly shared family passage. Reload and verify both. Confirm the personal backstory alone does not appear in unrelated NPC requests.
5. Request the house key twice and verify a single key is held. Deactivate the origin and confirm the key remains while the family history stops appearing. Verify cancellation of deactivation and unsaved edits inside the view.
6. Create save A and save B with different origins and equal revision counts. Begin an unsaved draft in A, hide or close the view, load B and reopen. Confirm A's draft and family projection do not appear in B. Repeat when loading while the view is open.
7. Install a separate valid third-party family pack and reopen the journal. Confirm automatic discovery, members and missing-form handling. Test duplicate IDs and a missing required plugin on a disposable profile. Remove a selected family pack and confirm the saved origin survives.

Automated checks cover source and package structure. Skyrim save/load, Magelight transport, key delivery and actual SkyrimNet recognition require the game checks above.
