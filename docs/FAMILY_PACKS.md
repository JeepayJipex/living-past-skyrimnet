# Family pack author guide

Living Past discovers UTF-8 JSON files in `Data/SKSE/Plugins/StorageUtilData/LivingPast/Families/`. Install a pack as a normal MO2 mod. Keep its file read-only and use a unique filename. The player chooses an origin in game; pack files contain no player choices or executable instructions.

Use the shipped `families/gray-mane.json` as a complete example. A version 1 pack contains `schemaVersion`, an author-qualified stable `id`, `name`, `description`, `location`, `requiredPlugins`, `home`, and `members`. IDs use lowercase letters, digits, dots, underscores and hyphens, with an author prefix separated by a dot. Keep an existing ID stable across updates. All packs sharing an ID are rejected until the conflict is resolved.

`requiredPlugins` lists up to eight plugin filenames. `home.name` is descriptive. To offer a key, provide both `home.key` and `home.door` as qualified identities. Each member has a display `name`, a `base` NPC identity and a placed actor `reference` identity. A qualified identity is an object containing `plugin` and `formId`, where `formId` is the decimal local form ID from that plugin. Confirm the records with xEdit, including the placed reference's base actor and the door's actual key. Include members only when a stable placed reference is available. The runtime verifies each member identity. Missing members are shown as unavailable.

The optional `home.rights` object accepts `faction` (FACT), `cell` (interior CELL), and numeric `rank` (currently `0`). The optional `witness` names a persistent REFR with explicit faction ownership where that record establishes the official evidence. Living Past matches the pack against the compiled registry in `LP_HouseholdRights.psc`. New claims verify the loaded owner on every registered property CELL and the relevant faction flags. An additional property CELL or faction belongs to the reviewed registry. Community packs cannot define additional grants. See the [family property coverage report](HOUSEHOLD_COVERAGE.md) for approved records and exclusions.

Family rights and keys are separate. Check the paired exterior and interior door records and use the REFR that actually names the KEYM. Built-in origins use reviewed official key identities, including a second key where it is registered for another family property. These keys remain available with a warning if a door in the recorded pair is missing, disabled or uses a different key. Community packs need a loaded, enabled door carrying their declared key. A mismatched or unresolved KEYM cannot be substituted automatically.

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
