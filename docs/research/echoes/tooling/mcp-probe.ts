import { parseArgs } from 'node:util';
import { withSkyrimNet } from './mcp-session.ts';

const { values } = parseArgs({
  options: { ipv4: { type: 'boolean' }, tool: { type: 'string' }, args: { type: 'string', default: '{}' } }
});
const allowed = new Set([
  'get_player_info', 'get_nearby_actors', 'get_factions', 'get_decorators',
  'get_monitored_events', 'get_quest_scripts', 'get_quest_script_functions',
  'get_quest_script_properties', 'validate_prompt', 'render_template', 'list_world_knowledge'
]);
if (values.tool && !allowed.has(values.tool)) {
  throw new Error('This probe only supports the documented inspection tools');
}
await withSkyrimNet(values.ipv4 ?? false, async ({ server, tools, call }) => {
  if (!values.tool) {
    console.log(JSON.stringify({ server, tools }, null, 2));
    return;
  }
  const args = JSON.parse(values.args);
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('--args must be a JSON object');
  }
  const result = await call(values.tool, args);
  console.log(JSON.stringify(result, null, 2));
  if (result?.isError) process.exitCode = 1;
});
