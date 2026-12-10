# Family Register validation

## Offline evidence

- The validator accepted all 99 shipped packs. The load fixture validates 100 Unicode-capable version 1 packs and isolates a corrupt file and an invalid metadata file in the same directory.
- The transport fixture reads all 100 synthetic rows with nine page requests. The browser requests at most 12 rows and 4,000 payload bytes at a time. Larger summary rows can reduce the page size. Requests carry at most 1,200 UTF-8 bytes and Magelight replies are capped at 4,096.
- Each index build enumerates the folder once, validates each returned file once and performs direct StorageUtil lookups for IDs and duplicate flags. With bounded member counts the number of validations and index operations grows linearly with the number of packs. Filtering, sorting, clearing filters and changing UI pages send zero bridge requests. The personal editor can look up the active origin by index without reading the catalog pages. Named actor resolution is deferred to family details and reconciliation of the active projection.
- The public PapyrusUtil source enumerates JSON files into a native result array, and the SKSE marshaler requests an array sized to the result. The repository has no folder-count cap. Compilation exercises the installed PapyrusUtil 4.6 script signatures. The native VM allocation and returned counts still require a game test on the installed runtime. [PapyrusUtil enumeration](https://github.com/eeveelo/PapyrusUtil/blob/master/JsonUtil.cpp) · [SKSE native result arrays](https://github.com/ianpatt/skse64/blob/master/skse64/PapyrusArgs.h)
- Production screenshots use the shipped JSON fixtures and a simulated Magelight bridge. Eight states were captured at widths of 1280, 1920 and 2560 pixels. These cover the dense register, a clan page showing multiple major motifs, combined filters, no matches, loading, a partial failure, active details and missing-origin recovery. Run the existing production build and supply the path to a local Playwright module to reproduce.

    npm run build
    node tests/register-visual-preview.mjs PATH/TO/playwright/index.mjs PATH/TO/chrome.exe

## Visual comparison

The production layout follows the original two-panel SVG composition. The chapter sidebar takes 24% of the journal content width at each desktop size. It carries the two navigation entries and keeps the current-origin card visible from the register and the family detail. The right pane uses the reference's slate toolbar, ivory serif heading and two-column grid with six heraldic cards per page. The count and pagination sit outside the scrolling result area. The existing journal header and shell dimensions supply the surrounding frame.

The clan capture uses the shipped data and the default alphabetical order inside the Clan filter. Original SVG crests represent the reference motifs in the shared shield frame. The browser check verifies the six distinct major clan motifs, keyboard paging, focus after returning to the register, detail action reachability, and sidebar recovery. Browser checks use a simulated bridge.

## MO2 smoke test

Use the installable ZIP in a disposable profile with SkyrimNet 1.1.1, Magelight, SKSE and PapyrusUtil. Use independent saves A and B. Keep their co-saves paired.

1. Open the register on A. Record the displayed count, the Papyrus log entry for family_index_files and its elapsed time, the O and Q operation times and the number of Q replies. Open again and travel to another location. Confirm catalog discovery does not repeat on travel. Use a disposable 100+ pack directory to separately confirm native enumeration and frame handling at that volume.
2. Search by a member name, combine the hold and category filters, page through results, and clear the filters. Compare bridge logs before and after the local actions. Open an entry and verify family details and member availability. Put one malformed pack and one pack with a missing master into the disposable directory. Confirm partial results, a log entry for each skipped file and a working retry after correction.
3. Choose Fellstar Farm Family on A. Use a placed member and an unrelated NPC in separate direct conversations. Check that the family context is visible only to the member. Check Scribe context in the family editor and personal profile while browsing an unrelated family. Confirm manual editing works independently of generation.
4. Follow the household checks for Fellstar Farm in HOUSEHOLD_RIGHTS.md. Verify the baseline faction rank, explicit claim, ownership and relinquishing, the narrative-only control, and a third-party pack. Exercise Battle-Born and Gray-Mane with their existing keys and claims.
5. Save A and load B in the same process. Check origin, profile, Scribe context, pending drafts and rights against B's baseline. Reload A. Verify access to deactivation and recorded-rights recovery when its installed pack is absent. Check that removing a pack suppresses member projection while preserving the saved history.

Record elapsed times and observations from the game session. The synthetic and browser timings characterize their test fixtures.
