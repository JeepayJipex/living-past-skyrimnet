# Family pack author guide

Living Past discovers UTF-8 JSON files in `Data/SKSE/Plugins/StorageUtilData/LivingPast/Families/`. Install a pack as a normal MO2 mod. Keep its file read-only and use a unique filename. The player chooses an origin in game; pack files contain no player choices or executable instructions.

Use the shipped `families/gray-mane.json` as a complete example. A version 1 pack contains `schemaVersion`, an author-qualified stable `id`, `name`, `description`, `location`, `requiredPlugins`, `home`, and `members`. IDs use lowercase letters, digits, dots, underscores and hyphens, with an author prefix separated by a dot. Keep an existing ID stable across updates. All packs sharing an ID are rejected until the conflict is resolved.

`requiredPlugins` lists up to eight plugin filenames. `home.name` is descriptive. To offer a key, provide both `home.key` and `home.door` as qualified identities. Each member has a display `name`, a `base` NPC identity and a placed actor `reference` identity. A qualified identity is an object containing `plugin` and `formId`, where `formId` is the decimal local form ID from that plugin. Confirm the records with xEdit, including the placed reference's base actor and the door's actual key. Include members only when a stable placed reference is available. The runtime verifies each member and checks the door's key before offering it. Missing members are shown as unavailable.

A pack can contain one to sixteen members. Family IDs and member names are limited to 96 UTF-8 bytes, family names to 96, locations and home names to 128, plugin names to 128, and descriptions to 1024. Avoid control characters. Keep each file at or below 16 KiB, and keep the installed family folder at or below 32 JSON files. JsonUtil parses a file before Papyrus can inspect individual values, so the file size limit is enforced by the author validator.

Run `node scripts/validate-families.mjs <directory>` in a checkout with Node installed. It checks JSON syntax, UTF-8, size, supported schema, field lengths, identity shape and duplicate IDs. It does not inspect game records or prove that forms resolve in a player's load order. In game, open Living Past and check the family, members and key against the intended load order.

Family history is projected only for validated placed actors in direct player dialogue. A pack update can change its member list, so review those changes carefully. Do not assign arbitrary instructions to a pack or use a family ID owned by another author.
