import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../Source/Scripts/LP_S0_PlayerAlias.psc', import.meta.url), 'utf8');
test('DOM ready connects using the actual event view id', () => {
  assert.match(source, /Event OnLivingPastDomReady[\s\S]*?If \(strArg == "LivingPast"[\s\S]*?Connect\(numArg as int\)/);
  assert.match(source, /int foundView = readyView[\s\S]*?If foundView == 0[\s\S]*?Magelight\.FindView/);
  assert.match(source, /RegisterListener\(foundView, "lpEvent"\)/);
  assert.match(source, /RegisterListener\(foundView, "lpClose"\)/);
});

test('manifest adoption and UI-mode recovery precede catalog reconciliation', () => {
  const setup = source.slice(source.indexOf('Function Setup()'), source.indexOf('Function Connect('));
  assert.match(setup, /RegisterForModEvent\("Magelight_UIModeEntered", "OnLivingPastDomReady"\)/);
  assert.ok(setup.indexOf('Connect()') < setup.indexOf('LP_FamilyState.Reconcile()'));
  assert.match(setup, /Reconcile\(\)[\s\S]*?familyInitializing = False[\s\S]*?AnnounceBridge\(\)/);
  assert.match(source, /Function AnnounceBridge\(\)[\s\S]*?If familyInitializing[\s\S]*?lpBridgePending[\s\S]*?Else[\s\S]*?lpBridgeReady/);
});
