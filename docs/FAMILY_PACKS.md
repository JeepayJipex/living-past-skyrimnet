# Family pack author guide

Living Past discovers UTF-8 JSON files in `Data/SKSE/Plugins/StorageUtilData/LivingPast/Families/`. Install a pack as a normal MO2 mod. Keep its file read-only and use a unique filename. The player chooses an origin in game; pack files contain no player choices or executable instructions.

Use the shipped `families/gray-mane.json` as a complete example. A version 1 pack contains `schemaVersion`, an author-qualified stable `id`, `name`, `description`, `location`, `requiredPlugins`, `home`, and `members`. IDs use lowercase letters, digits, dots, underscores and hyphens, with an author prefix separated by a dot. Keep an existing ID stable across updates. All packs sharing an ID are rejected until the conflict is resolved.

`requiredPlugins` lists up to eight plugin filenames. `home.name` is descriptive. To offer a key, provide both `home.key` and `home.door` as qualified identities. Each member has a display `name`, a `base` NPC identity and a placed actor `reference` identity. A qualified identity is an object containing `plugin` and `formId`, where `formId` is the decimal local form ID from that plugin. Confirm the records with xEdit, including the placed reference's base actor and the door's actual key. Include members only when a stable placed reference is available. The runtime verifies each member and checks the door's key before offering it. Missing members are shown as unavailable.

The optional `home.rights` object accepts `faction` (FACT), `cell` (interior CELL), `witness` (persistent REFR in that cell with explicit faction ownership), and numeric `rank` (currently `0`). Living Past first matches the family ID and tuple against the compiled registry in `LP_HouseholdRights.psc`, then checks the loaded record types, ownership and faction flags. Only reviewed combinations can be claimed, even when a community pack already supplies all four fields. See the [household coverage report](HOUSEHOLD_COVERAGE.md) for the approved combinations and the evidence required to add one. Leave unsupported capabilities absent. Origin, verified key and household rights are independent.

A house can have native faction ownership without a key, or a verified key without approved rights. Follow the paired exterior and interior door records. On some homes only the interior REFR carries the lock key. Use the REFR that actually names the KEYM and confirm it belongs to the home. A winning override that removes or replaces the pair can leave the key unavailable while the origin remains active.

A pack can contain one to sixteen members. Family IDs and member names are limited to 96 UTF-8 bytes, family names to 96, locations and home names to 128, plugin names to 128, and descriptions to 1024. Avoid control characters. Keep each file at or below 16 KiB. JsonUtil parses a file before Papyrus can inspect individual values, so the file size limit is enforced by the author validator.

Run `node scripts/validate-families.mjs <directory>` in a checkout with Node installed. It checks JSON syntax, UTF-8, size, supported schema, field lengths, identity shape and duplicate IDs. It does not inspect game records or prove that forms resolve in a player's load order. In game, open Living Past and check the family, members and key against the intended load order.

Family history is projected only for validated placed actors in direct player dialogue. A pack update can change its member list, so review those changes carefully. Do not assign arbitrary instructions to a pack or use a family ID owned by another author.


### Register metadata

All fields in the optional `catalog` object are independently optional. Older packs use the unclassified region and type and are still searchable by name and location.

| Field | UTF-8 bytes | Purpose |
| --- | ---: | --- |
| `region` | 32 | Hold or region shown in the filter. Reuse standard names, including Solstheim. |
| `category` | 24 | Family type shown on cards and in the filter, such as Clan, Household, Farm or Kinship. |
| `keywords` | 128 | Space-separated phrases used for local search. |
| `provenance` | 16 | Omit for a community pack or use `community`. Bundled packs use `official` under the reserved `jeepayjipex.` namespace. |

The optional `visual` object supports `sun`, `anvil`, `briar`, `waves`, `split-shield`, `snowflake`, `wheat`, `scales`, `hearth` and `knot`. The legacy `forge` ID renders the anvil. Accents are `gold`, `silver`, `red`, `teal`, `ice` and `bronze`. The author validator checks these IDs. Installed packs with omitted or unknown values display a knot or gold fallback for that field. Crests are decorative interpretations and are rendered from local artwork. Metadata and decoration never confer any home access. A pack without a verified residence can use `No single residence recorded` as its home name.

The journal indexes files at load or on first registry access and can rebuild the index with **Retry register** after skipped packs are corrected. A corrupt file, missing required master or repeated ID is isolated. Skipped files are identified in the Papyrus log. Unresolved placed actors are marked unavailable in family details.
