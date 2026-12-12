import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const papyrus = source('Source/Scripts/LP_FirstEcho.psc');
const prompt = source('content/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_first_echo.prompt');

const encodeAccount = text => text.replaceAll('%', '%25').replaceAll(' ', '%20');
const decodeAccount = text => text.replaceAll('%20', ' ').replaceAll('%25', '%');
const valid = value => typeof value === 'string' && Buffer.byteLength(value) <= 320
  && !/[\x00-\x1f\x7f]/u.test(value) && value.replaceAll(' ', '') !== '';

class SaveFixture {
  revision = 0;
  active = null;

  publish(expected, companions, circle, privateTruth = '', stageSucceeds = true) {
    if (expected !== this.revision || !valid(companions) || !valid(circle) || companions === circle
      || (privateTruth !== '' && !valid(privateTruth)) || !stageSucceeds) return false;
    this.active = { revision: ++this.revision, accounts: [companions, circle].map(encodeAccount), privateTruth };
    return true;
  }

  retract(expected) {
    if (expected <= 0 || expected !== this.revision) return false;
    this.revision++;
    this.active = null;
    return true;
  }

  project({ companions = false, circle = false }, endRevision = this.revision) {
    const row = this.active;
    if (!row || row.revision !== this.revision || endRevision !== this.revision || row.accounts.length !== 2) return '';
    const [publicAccount, circleAccount] = row.accounts.map(decodeAccount);
    if (!valid(publicAccount) || !valid(circleAccount) || publicAccount === circleAccount) return '';
    if (circle) return circleAccount;
    return companions ? publicAccount : '';
  }
}

test('save model holds draft truth separate, uses Circle priority, and preserves isolation across A/B/A', () => {
  const saveA = new SaveFixture();
  const saveB = new SaveFixture();
  const member = { companions: true };
  const overlap = { companions: true, circle: true };
  assert.equal(saveA.project(overlap), '');
  assert.equal(saveA.publish(0, 'A heard 100% of écriture %20.', 'B heard a different fact.', 'Private'), true);
  assert.equal(saveA.project(member), 'A heard 100% of écriture %20.');
  assert.equal(saveA.project(overlap), 'B heard a different fact.');
  assert.equal(saveA.project({}), '');
  assert.equal(saveB.project(overlap), '');
  assert.equal(saveA.project(overlap), 'B heard a different fact.');
  assert.equal(saveA.project(overlap, 2), '');
});

test('save model rejects stale, blank, oversized and failed writes, then supersedes and retracts', () => {
  const save = new SaveFixture();
  const member = { companions: true };
  assert.equal(save.publish(0, 'é'.repeat(160), 'B'), true);
  assert.equal(save.publish(0, 'stale', 'B'), false);
  assert.equal(save.publish(1, 'é'.repeat(161), 'B'), false);
  assert.equal(save.publish(1, '   ', 'B'), false);
  assert.equal(save.publish(1, 'A\n', 'B'), false);
  assert.equal(save.publish(1, 'A', 'A'), false);
  assert.equal(save.publish(1, 'A', 'B', 'x'.repeat(321)), false);
  assert.equal(save.publish(1, 'A', 'B', '', false), false);
  assert.equal(save.project(member), 'é'.repeat(160));
  assert.equal(save.publish(1, 'New A', 'New B'), true);
  assert.equal(save.project(member), 'New A');
  assert.equal(save.retract(1), false);
  assert.equal(save.retract(2), true);
  assert.equal(save.project(member), '');
  assert.equal(save.publish(2, 'stale', 'B'), false);
  assert.equal(save.publish(3, 'Next A', 'Next B'), true);
  save.active.accounts.length = 1;
  assert.equal(save.project(member), '');
});

test('implementation stages before selecting the revision and keeps the private key out of the reader', () => {
  assert.match(papyrus, /IntListAdd\(player, lockKey, 1, False\)[\s\S]+\bCommit\(player[\s\S]+IntListClear\(player, lockKey\)/u);
  const commit = papyrus.slice(papyrus.indexOf('Bool Function Commit('), papyrus.indexOf('Bool Function Stage('));
  assert.match(commit, /GetIntValue\(player, RevisionKey\(\), 0\) != previous[\s\S]+ClearSlot\(player, slot\)[\s\S]+!Stage\([\s\S]+SetIntValue\(player, RevisionKey\(\), revision\)[\s\S]+ClearSlot\(player, oldSlot\)/u);
  assert.match(papyrus, /StringListCopy[\s\S]+StringListToArray[\s\S]+SlotKey\("PrivateTruth"[\s\S]+SlotKey\("Ready"/u);
  assert.match(prompt, /"CompanionsCircle"[\s\S]+"CompanionsFaction"/u);
  assert.match(prompt, /FirstEcho\.Ready[\s\S]+length\(echoAccounts\) == 2[\s\S]+echoRevision == papyrus_util\([\s\S]+## An account you have heard/u);
  assert.doesNotMatch(prompt, /PrivateTruth|FirstEchoFixture|is_in_faction\(responseTarget/u);
  assert.equal((prompt.match(/## An account you have heard/gu) ?? []).length, 1);
});
