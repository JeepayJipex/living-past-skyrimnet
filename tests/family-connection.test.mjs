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

test('Insert can recover a missing view and captures a fresh target before opening', () => {
  const hotkey = source.slice(source.indexOf('Event OnKeyDown'), source.indexOf('Event OnLivingPastDomReady'));
  assert.match(hotkey, /keyCode != 210 \|\| openingJournal \|\| Utility\.IsInMenuMode\(\) \|\| Magelight\.IsUIModeActive\(\)/);
  assert.doesNotMatch(hotkey, /familyInitializing/);
  assert.equal((hotkey.match(/\bConnect\(\)/g) || []).length, 1);
  assert.match(hotkey, /openingTarget = None\s+If viewId == 0[\s\S]+?Connect\(\)\s+EndIf/);
  assert.match(hotkey, /If viewId != 0 && !Magelight\.IsUIModeActive\(\)[\s\S]+?GetCurrentCrosshairRef\(\)[\s\S]+?RequestUIMode\(viewId, !relationshipsLiveMode\)\s+relationshipsLiveMode = False\s+openingTarget = None/);
  assert.match(hotkey, /openingJournal = False\s+EndEvent/);
});

test('a pending or busy bridge refuses data before consuming the sequence', () => {
  const family = source.slice(source.indexOf('Function FamilyEvent('), source.indexOf('Event OnWritingResponse'));
  assert.match(family, /If familyInitializing \|\| familyOperationBusy[\s\S]*?"BRIDGE_BUSY"\)\s+Return\s+EndIf/);
  assert.ok(family.indexOf('"BRIDGE_BUSY"') < family.indexOf('familySequence = 1'));
  assert.match(family, /ElseIf session == familySession && sequence == familySequence \+ 1\s+familySequence = sequence\s+Else\s+SendFamilyResponse\(id, op, "E", "BRIDGE_SESSION"\)/);
});

test('the hidden journal can become DOM-ready before the script handles Insert', () => {
  const manifest = JSON.parse(readFileSync(new URL('../mod/manifest.json', import.meta.url), 'utf8'));
  const [name, view] = Object.entries(manifest.views)[0];
  assert.equal(name, 'livingpastjournal');
  assert.equal(view.startVisible, false);
  assert.equal(view.loadOnShow, false);
  assert.equal(view.hotkey, undefined);
  assert.ok(source.includes('Magelight.FindView("LivingPast", "' + name + '")'));
  assert.match(source, /RegisterForModEvent\("Magelight_ViewDomReady", "OnLivingPastDomReady"\)/);
});
