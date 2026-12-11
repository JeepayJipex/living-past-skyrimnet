import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { ipv4: { type: 'boolean' }, tool: { type: 'string' }, args: { type: 'string', default: '{}' } }
});
const origin = values.ipv4 ? 'http://127.0.0.1:8889' : 'http://[::1]:8889';
const allowed = new Set([
  'get_player_info', 'get_nearby_actors', 'get_factions', 'get_decorators',
  'get_monitored_events', 'get_quest_scripts', 'get_quest_script_functions',
  'get_quest_script_properties', 'validate_prompt', 'render_template', 'list_world_knowledge'
]);
if (values.tool && !allowed.has(values.tool)) {
  throw new Error('This probe only supports the documented inspection tools');
}
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(new Error('MCP request timed out')), 15000);
const { signal } = controller;

type Reply = { id: number; result?: unknown; error?: unknown };
type Tool = { name: string };
type CataloguePage = { tools: Tool[]; nextCursor?: string };
type ToolResult = { isError?: boolean };

try {
  const stream = await fetch(origin + '/sse', { signal, redirect: 'error' });
  if (!stream.ok || !stream.headers.get('content-type')?.includes('text/event-stream') || !stream.body) {
    throw new Error(`Expected SkyrimNet SSE, received HTTP ${stream.status}`);
  }
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  async function nextEvent() {
    for (;;) {
      const match = /\r?\n\r?\n/.exec(buffer);
      if (match) {
        const frame = buffer.slice(0, match.index).split(/\r?\n/);
        buffer = buffer.slice(match.index + match[0].length);
        const data = frame.filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).replace(/^ /, '')).join('\n');
        if (data) return { event: frame.find(line => line.startsWith('event:'))?.slice(6).trim(), data };
      } else {
        const { done, value } = await reader.read();
        if (done) throw new Error('SkyrimNet closed the SSE session');
        buffer += value;
      }
    }
  }

  const endpoint = await nextEvent();
  const postUrl = new URL(endpoint.data, origin);
  if (endpoint.event !== 'endpoint' || postUrl.origin !== origin || postUrl.pathname !== '/message') {
    throw new Error('Unexpected SkyrimNet SSE message endpoint');
  }

  async function post<Result = unknown>(method: string, params = {}, id?: number) {
    const response = await fetch(postUrl, {
      method: 'POST', signal, redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method, params, id })
    });
    if (!response.ok) throw new Error(`${method}: HTTP ${response.status}`);
    await response.body?.cancel();
    if (id === undefined) return;
    for (;;) {
      const event = await nextEvent();
      if (event.event && event.event !== 'message') continue;
      const reply = JSON.parse(event.data) as Reply;
      if (reply.id !== id) continue;
      if (reply.error) throw new Error(`${method}: ${JSON.stringify(reply.error)}`);
      return reply.result as Result;
    }
  }

  const server = await post('initialize', {
    protocolVersion: '2024-11-05', capabilities: {},
    clientInfo: { name: 'echoes-tooling-probe', version: '1.0.0' }
  }, 1);
  await post('notifications/initialized');
  const tools: Tool[] = [];
  let cursor: string | undefined;
  let id = 2;
  do {
    const page = await post<CataloguePage>('tools/list', cursor ? { cursor } : {}, id++);
    if (!Array.isArray(page?.tools)) throw new Error('tools/list returned no tool array');
    tools.push(...page.tools);
    cursor = page.nextCursor;
  } while (cursor);

  if (values.tool) {
    if (!tools.some(tool => tool.name === values.tool)) throw new Error('Tool is absent from the live catalogue');
    const args = JSON.parse(values.args);
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      throw new Error('--args must be a JSON object');
    }
    const result = await post<ToolResult>('tools/call', { name: values.tool, arguments: args }, id);
    console.log(JSON.stringify(result, null, 2));
    if (result?.isError) process.exitCode = 1;
  } else {
    console.log(JSON.stringify({ server, tools }, null, 2));
  }
} finally {
  clearTimeout(timeout);
  controller.abort();
}
