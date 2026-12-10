import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../Source/Scripts/LP_S0_PlayerAlias.psc', import.meta.url), 'utf8');
test('DOM ready connects using the actual event view id', () => {
  assert.match(source, /Event OnLivingPastDomReady[\s\S]*?If strArg == "LivingPast"[\s\S]*?Connect\(numArg as int\)/);
  assert.match(source, /int foundView = readyView[\s\S]*?If foundView == 0[\s\S]*?Magelight\.FindView/);
  assert.match(source, /RegisterListener\(foundView, "lpEvent"\)/);
  assert.match(source, /RegisterListener\(foundView, "lpClose"\)/);
});
