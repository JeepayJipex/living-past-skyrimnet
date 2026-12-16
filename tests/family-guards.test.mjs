import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const prompt = readFileSync(new URL('../content/jeepayjipex.living-past/prompts/submodules/system_head/0652_living_past_family.prompt', import.meta.url), 'utf8');
const packs = readFileSync(new URL('../Source/Scripts/LP_FamilyPacks.psc', import.meta.url), 'utf8');
const state = readFileSync(new URL('../Source/Scripts/LP_FamilyState.psc', import.meta.url), 'utf8');
const rights = readFileSync(new URL('../Source/Scripts/LP_HouseholdRights.psc', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../Source/Scripts/LP_FamilyBridge.psc', import.meta.url), 'utf8');

test('family projection is guarded by direct visible dialogue and the active player revision', () => {
  assert.match(prompt, /render_mode == "full"/);
  assert.match(prompt, /not exists\("stealthHiddenPlayer"\)/);
  assert.match(prompt, /is_player\(responseTarget\.UUID\)/);
  assert.match(prompt, /memberRevision == familyRevision/);
  assert.match(prompt, /familyRevision == papyrus_util\("GetIntValue", player\.UUID/);
  assert.doesNotMatch(prompt, /LivingPast\.Personal\.History/);
});

test('minimal family origins establish membership without sharing it with nonmembers', () => {
  const scopes = [];
  let membership = '';
  for (const token of prompt.split(/({%[\s\S]*?%}|{#[\s\S]*?#})/)) {
    if (token.startsWith('{% if ')) scopes.push(token.slice(6, -3));
    else if (token === '{% endif %}') scopes.pop();
    else if (token.trim() && !token.startsWith('{%') && !token.startsWith('{#')) {
      assert.ok(scopes.includes('memberRevision == familyRevision'), 'all rendered family context requires a current recipient membership');
      if (token.includes('You know the player as a member of your family.')) {
        assert.ok(!scopes.some(scope => scope.includes('length(familyHistory)') || scope.includes('length(familyPersonal)')));
        membership = token;
      }
    }
  }
  assert.match(membership, /Their established role in the family is: {{ [^\n]*familyRole/);
  assert.match(membership, /Treat this saved family origin as authoritative for membership when your general biography omits it\./);
});
test('placed actors and optional keys must match the declared records', () => {
  assert.match(packs, /!expected \|\| !placed \|\| placed\.GetActorBase\(\) != expected/);
  assert.match(packs, /!houseKey \|\| !entrance \|\| entrance\.IsDeleted\(\) \|\| entrance\.GetKey\(\) != houseKey/);
  assert.match(bridge, /If player\.GetItemCount\(houseKey\) == 0\s+player\.AddItem\(houseKey, 1, True\)/);
});

test('claims verify the loaded owner and stage only Living Past mutations', () => {
  const claim = rights.slice(rights.indexOf('String Function Claim('), rights.indexOf('Bool Function ClearRecord('));
  assert.match(rights, /home\.GetFactionOwner\(\) != owner \|\| witness\.GetParentCell\(\) != home \|\| witness\.GetFactionOwner\(\) != owner/);
  assert.match(rights, /!owner\.IsFactionFlagSet\(0x8000\) \|\| owner\.IsFactionFlagSet\(0x40\) \|\| owner\.IsFactionFlagSet\(0x4000\)/);
  assert.match(claim, /VerifiedFaction\(file, ApprovedHousehold\(familyId\)\)\s+If !owner\s+Return Status/);
  assert.match(claim, /If stage == 3\s+Return Status\(player, file, familyId\)\s+EndIf/);
  assert.match(claim, /SetStringValue\(player, LedgerKey\("Family"\), familyId\)[\s\S]+player\.SetFactionRank\(owner, applied\)/);
  const release = rights.slice(rights.indexOf('String Function Release('));
  assert.match(release, /If stage == 2 && current == applied\s+If before == -2\s+player\.RemoveFromFaction\(owner\)\s+Else\s+player\.SetFactionRank\(owner, before\)/);
  assert.doesNotMatch(rights, /\.SetOwnership\(/);
});
test('family publication stages the inactive slot before advancing the player revision', () => {
  const start = state.indexOf('Bool Function Activate(');
  const end = state.indexOf('Bool Function Deactivate(', start);
  const body = state.slice(start, end);
  assert.ok(body.indexOf('ClearStagedMembers(player, target)') < body.indexOf('SetIntValue(player, "LivingPast.Family.Revision"'));
  assert.ok(body.indexOf('StorageUtil.SetIntValue(member, marker, nextRevision)') < body.indexOf('SetIntValue(player, "LivingPast.Family.Revision"'));
  assert.match(body, /Revision\(\) != expectedRevision/);
  assert.match(state, /ClearStagedMembers\(player, Slot\(revision\)\)/);
});
