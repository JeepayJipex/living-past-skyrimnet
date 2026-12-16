# Living Past

Stage 0-B provides a test editor for one prior relationship with Ysolda. Apply writes one actor-bound PapyrusUtil StorageUtil value. The editor reads it back, and the SkyrimNet external layer attempts to include it in Ysolda's dynamic character profile. Save the game after applying.

Requires SkyrimNet 1.1.1, Magelight 1.8.0, SKSE and PapyrusUtil. The ESP and compiled PEX are local artifacts and are not committed. See [Stage 0 validation](docs/STAGE_0.md) for compilation, packaging and in-game checks. Offline validation does not establish in-game persistence or recipient isolation.

Run `npm ci`, `npm test`, `npm run build`, and `pwsh -NoProfile -File tests/package-validation.ps1` for portable checks. User paths and settings belong in ignored local configuration.

## The Family Register

Open Living Past in game to choose an installed family, write a shared history and maintain a separate personal backstory. The bundled Gray-Mane and Battle-Born packs use Skyrim.esm records. Family members receive the origin in direct player dialogue through SkyrimNet. Save the game after activating an origin or changing your backstory.

Install the MO2 archive with SKSE, PapyrusUtil, Magelight 1.8.0 and SkyrimNet 1.1.1. The register supports instant search, region and type filters, and direct access to your active origin. See [record coverage](docs/FAMILY_REGISTER_COVERAGE.md), [family pack author guide](docs/FAMILY_PACKS.md), [pack schema](docs/family-pack-v1.schema.json) and [manual validation](docs/FAMILY_ORIGINS_VALIDATION.md).

## Roots of Skyrim

With an active supported origin, open **My Family → Members & home** to request keys or claim family rights. Skyrim applies the approved family factions’ ownership rules to homes, shops, farms and other family properties. Save the game after claiming or relinquishing rights. See [Family property coverage](docs/HOUSEHOLD_COVERAGE.md) and [Family rights](docs/HOUSEHOLD_RIGHTS.md).

## Bonds of the Past

Open **My Bonds** to establish a past connection with a targeted or nearby
character and edit it later from your journal. The selected character can learn
the saved bond and optional history during direct player dialogue in SkyrimNet.
See [Bonds of the Past](docs/BONDS_OF_THE_PAST.md) for identity limits, optional
dependencies and the gameplay checks.

## The Legacy Register

Open **My Legacy** to record events, keep a private account and decide which
shared accounts other characters have heard. Save the event in the journal to
apply it, then save Skyrim to carry it into the next session. See
[The Legacy Register](docs/LEGACY_REGISTER.md) for audiences, limits and
in-game checks.

## The Portable Chronicle

Copy the four saved chapters as standard JSON from the journal home screen. Paste a chronicle to review which chapters can be added to your current save. See the [player and author guide](docs/portable-chronicle/README.md).
