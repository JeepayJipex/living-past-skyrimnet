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
