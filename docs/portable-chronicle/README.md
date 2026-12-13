# Portable Chronicle v1

The Portable Chronicle format represents the four saved Living Past chapters in a UTF-8 JSON object.

- [JSON Schema](chronicle-v1.schema.json)
- [Complete example](example.json)
- [Minimal example](minimal.json)

## Copy a chronicle between saves

1. Open the journal with Insert and choose **Export chronicle** on the home screen.
2. Select all and press Ctrl+C. Paste the JSON into a text editor or directly into the import dialog on another save.
3. On the target save, save your game, then choose **Import chronicle**. Paste with Ctrl+V and select **Validate and review**.
4. Check the chapters you want to add, then select **Import selected**. The report tells you which changes were confirmed. Check the journal and save the game again.

Each chapter must be empty to receive imported data. A missing family pack or durable actor reference makes the affected chapter unavailable. Other ready chapters can still be selected. A disabled profile preference counts as saved data, even when its text is empty. If an import stops after writing some bonds, check My Bonds before continuing manually. The importer will preserve those bonds on a subsequent attempt.

The journal validates the text it receives from paste. To create a file, save the copied text as UTF-8 in an editor. The saved chronicle in Skyrim belongs to the target save.

## Author a file

Start from an example and keep all four chapter fields. Use an empty string for an empty text field, null for no active family, and empty arrays for no bonds or events. Omit the optional chronicle name if you do not need a label. The name has no effect on your Skyrim character. Use standard JSON quotes and escapes for quotes, tabs and line breaks in strings.

- **My Character** holds personal history and the profile. Set profileEnabled to false to preserve a disabled profile, including when its text is empty.
- **My Family** identifies an installed pack by its ID from inside the pack JSON. For example, the Battle-Born pack uses jeepayjipex.battle-born. Role, family history and shared personal history travel with the chronicle. Pack membership, household access and keys are managed by the target game.
- **My Bonds** identifies each NPC by the defining plugin and the decimal local FormID of a durable placed reference. Use the reference record (ACHR), never the base NPC record (NPC_). For example, Ysolda uses Skyrim.esm and 108186 (hexadecimal 0x1A69A). Full plugins have up to 24 local bits and light plugins up to 12, including light-flagged ESP files. The optional name is a display hint. Supply nature for the custom kind and omit it for preset kinds. The target game resolves the reference independently of load order.
- **My Legacy** keeps events in array order with their private truth and zero to three shared accounts. Use a [static audience ID](chronicle-v1.schema.json) from the schema's staticAudience enum or a specific recipient ID in the form @108186:Skyrim.esm. Everyone uses everyone and must be the sole audience of an account. The family and bonds audiences refer to the active family and bonds in the target save.

A file can contain private truth, profile text, and personal or shared history. Review it before sharing.

## Validate outside the game

After running npm ci in the repository, run:

    node scripts/validate-chronicle.mjs docs/portable-chronicle/example.json

The schema checks the JSON structure. The command also rejects malformed UTF-8, duplicate object members, invalid text, repeated actor and audience identities, oversized fields and the combined shared-account limit. It accepts documents up to 4 MiB, which covers all legal chapter data even when characters are escaped. Plugin names are compared without case when checking duplicate references. Control characters are rejected except for tabs and line breaks in multiline narrative fields.

| Field | UTF-8 limit |
| --- | ---: |
| Chronicle label and family role | 96 bytes each |
| Character history and profile | 2,048 bytes each |
| Family history and shared personal history | 2,048 bytes each |
| Bond plugin and display name | 160 bytes each |
| Custom bond nature | 96 bytes |
| Bond history | 2,048 bytes |
| Legacy title | 96 bytes |
| Legacy private truth | 2,048 bytes |
| Shared account text | 320 bytes |
| All shared account text combined | 3,840 bytes |

Family role and custom bond nature use single-line text. The format allows 128 bonds, 12 Legacy events, three accounts per event and four audiences per account. Target-game checks must still verify that packs and placed actor references resolve, that light-flagged plugins use an appropriate local FormID, and that selected chapters are empty.

## In-game qualification

Use two disposable saves with the same test package. The source should have a disabled profile, active family, at least one bond and a Legacy event with private truth and a specific audience. Include a non-ASCII character, a percent sign, quotes and a line break.

- Export with Select all and Ctrl+C. Paste into an editor, run the validator and check the exported contents. Then paste into an empty or partially filled journal with Ctrl+V.
- Select the eligible chapters and import. Reload the save and verify the four chapters, the disabled profile and recipient behavior. Try a filled chapter and a missing actor or family pack. Confirm the other selected chapters remain eligible.
- Try a maximum-volume synthetic document with 128 distinct local references. Off-game fixtures exercise all 128 records and enforce the bridge frame limit. In Magelight, verify that the full document survives paste and that the review completes. References missing in the profile should be reported as unavailable.
