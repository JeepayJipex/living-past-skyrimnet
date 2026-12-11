# Responsive Chronicle verification

The UI reports the first rendering frame after useful home, character, register and bond data. Other timing entries cover completion, bridge messages, request/reply sizes and native operation durations. The Relationships adapter records time inside its history and enrollment calls. Those durations can include upstream scheduling. Provider execution and callbacks are tracked separately when the upstream integration exposes those timings. The journal's timing entries contain operation codes, counts, sizes and elapsed times.

## Bridge work

| Scenario | Previous request count | Current request count |
| --- | ---: | ---: |
| Home with a nine-page register | 12 | 1 |
| Reopen a complete register in the same loaded save after hiding the journal | 12 | 3 |
| Save a short personal history or bond, through the local acknowledgement | 3 | 2 |
| Stage a family role, history and shared history, each at most one chunk | 4–6 | 3 |

These are request counts for the listed paths. Native execution and perceived latency require running the same scenarios in Skyrim. The full catalog is still validated on first register use and on explicit refresh. An active origin on save load uses a scoped file scan and full validation of matching packs before reconciling its membership. It checks for another valid pack with that ID.

## Reproduce the comparison

1. Use the same named MO2 test profile, game and dependency versions, disposable saves and matching co-saves with the prior and candidate archives. Record the enabled pack count, Relationships version and setting, and approximate roster size. Use separate disposable playthrough copies for writes and enrollment. Test the default 99 packs and one community pack, as well as a changed or removed pack.
2. Record several fresh launches and warm reopens on each build. Time the first useful frame and completion for Home, My Character, Family Register, My Bonds and one detail selection. Test a small roster and rosters around 68 and above 128. Compare bridge counts and byte sizes, Papyrus durations and UI frame timings. Report the median and maximum. Add p95 when the sample size supports it.
3. Use a short history and a mixed-case Unicode history near 2,048 UTF-8 bytes with line breaks. Record local acknowledgement and, in a separate run, Relationships verification. Use an unavailable Relationships configuration, an upstream conflict, and an interrupted request. Confirm that retry rechecks saved state, preserved drafts can be corrected, and enrollment is verified before standing is presented as current.
4. Load A, then B, then A without exiting Skyrim. Confirm that the summary, history, family membership, rights, and bond context follow each save. Test a targeted recipient, an unrelated NPC and an in-game change to available packs on the next launch. Run the existing household, privacy and crosshair checks.
5. In Magelight, check whether connecting, partial, refreshing, saved locally, syncing and retry are legible at 1280×720, 1920×1080 and 2560×1440. Check keyboard navigation and focused controls. Use the production Chromium fixture for reproducible injected delays and screenshots, then record the Magelight results independently.

Use the next rendering frame, one second to initial useful content on a ready bridge, 500 ms for a warm reopen, and one second for a short local save as comparison targets. Record the slowest measured stage for each target missed.

    npm run build
    node tests/register-visual-preview.mjs PATH/TO/playwright/index.mjs PATH/TO/chrome.exe

The visual fixture uses the shipped family packs and an artificial 137-entry Relationships roster. It captures the register, review and retry states, the initial bond list, the partial roster and distinct save and sync stages at the three desktop sizes. It runs outside Skyrim.
