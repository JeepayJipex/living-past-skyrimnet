import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../Source/Scripts/LP_WritingQuest.psc', import.meta.url), 'utf8');
test('each callback slot recovers the originating request from the external registry', () => {
  assert.match(source, /JsonUtil\.SetStringValue\(registryFile, keyName, requestId\)/);
  assert.match(source, /JsonUtil\.Save\(registryFile\)/);
  assert.match(source, /String requestId = JsonUtil\.GetStringValue\(registryFile, keyName, ""\)/);
  for (let slot = 0; slot < 32; slot++) assert.match(source, new RegExp(`Function OnWritingResponse${slot}\\(String response, Int success\\)[\\s\\S]*?CompleteRequest\\(${slot}, response, success\\)`));
});

test('slot exhaustion is reported without clearing or recycling callbacks', () => {
  const alias = readFileSync(new URL('../Source/Scripts/LP_S0_PlayerAlias.psc', import.meta.url), 'utf8');
  assert.match(source, /Bool Function HasAvailableSlot()/);
  assert.match(alias, /!writer\.HasAvailableSlot()/);
  assert.match(alias, /all 32 request slots are occupied/);
  const cancel = source.match(/Function CancelRequest()([\s\S]*?)EndFunction/)[1];
  assert.doesNotMatch(cancel, /Unset|Clear|Save/);
});
