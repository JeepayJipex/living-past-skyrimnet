# Reproduce the tooling checks

Run from the repository root in PowerShell 7. Set `$scratch` to a private directory outside the checkout. Keep raw replies, player data, rendered prompts and logs there. Share only reviewed synthetic strings, public identifiers, schemas and result counts.

## Offline validation

Resolve the Dev Tools ZIP from the [SkyrimNet 1.4.2 release](https://github.com/FatelessAI/SkyrimNet-GamePlugin/releases/tag/v1.4.2-rc1). Extract it in scratch. The observed ZIP SHA-256 was `90865a801e57896dbaf68363b199efc6cdc174ac253624f855c09bf5b78e976a`. Set `$validator` to its `tools/content-validate.exe` and `$baseTree` to the active `library/skyrimnet.base` directory. Confirm the effective MO2 origin when multiple copies exist.

```powershell
$lab = './docs/research/echoes/tooling'
$bundle = './content/jeepayjipex.living-past'
& $validator --help
& $validator $bundle --base-tree $baseTree --report (Join-Path $scratch 'base-only.json')
& $validator $bundle --base-tree $baseTree --context "$lab/validator-context.json" --report (Join-Path $scratch 'fixture-context.json')
```

| Check | Observed |
| --- | --- |
| Release validator and active base tree | Exit 0, 0 errors, 0 warnings, 15 unresolved writing-template variables, 0 shadows. Inspect `unresolved` even when exit status is zero. |
| With synthetic fixture context | Exit 0, 0 errors, 0 warnings, 0 unresolved, 0 shadows. This covers the provided context and exercised branches. |
| Release converter help | Advertised `content-convert <src-tree> <out-dir> --target-version <semver> --manifest <fields.json>` plus optional base tree and fingerprints. CLI help only. |

Use `--render-out <scratch-dir>` for offline renders. The validator's fixture context has no live recipient or Papyrus data. To check interfaces, compare the release ZIP's `CppAPI/PublicAPI.h`, the [tagged Papyrus import](https://github.com/FatelessAI/SkyrimNet-GamePlugin/blob/v1.4.2-rc1/Source/Scripts/SkyrimNetApi.psc), and the files supplied by the active mod. Normalize line endings for source comparison and use byte hashes for distribution identity.

For compiler replay, use `scripts/compile.ps1 -Compiler $compiler -Flags $flags -ImportDirectories $imports -OutputDirectory $out`. Point to existing local SKSE, Magelight, PapyrusUtil, SkyrimNet, powerofthree's Papyrus Extender and vanilla imports, with SKSE before vanilla. Point `$out` to scratch. `npm test`, `npm run build` and `pwsh -NoProfile -File tests/package-validation.ps1` exercise the existing UI and ZIP validator gates. A new MO2 archive, native build, xEdit edit, CK launch and game install are outside this documentation delivery.

To repeat the browser capability check, save this as `probe.html` in scratch. Use the existing Chrome executable with a separate scratch profile, for example `--headless --disable-background-networking --no-first-run --user-data-dir=<scratch-profile> --dump-dom file:///<scratch>/probe.html`. The tested DOM contained `<main id="evidence">Echoes browser ready</main>`.

```html
<!doctype html>
<main id="evidence"></main>
<script>document.querySelector("#evidence").textContent = "Echoes browser ready";</script>
```

## Local connection

In this session `::1:8889` belonged to `SkyrimSE`, `127.0.0.1:8889` was unreachable, and `GET /mcp` returned 404 over IPv6. `GET /sse` returned `text/event-stream` with a session-specific `/message` endpoint. If Skyrim is open and neither address listens, inspect the most recent `SkyrimNet.log` for MCP startup and verify the active build's server setting. The exact activation control was unverified, so confirm it locally before changing anything. Use the normal MO2 launch when Skyrim needs to start.

```powershell
$skyrim = Get-Process SkyrimSE
$skyrim.Modules | Where-Object ModuleName -in 'SkyrimNet.dll','Magelight.dll','PapyrusUtil.dll'
Get-NetTCPConnection -OwningProcess $skyrim.Id -State Listen | Where-Object LocalPort -eq 8889
curl.exe --noproxy '*' -i -N --max-time 2 'http://[::1]:8889/sse'
node "$lab/mcp-probe.ts" > (Join-Path $scratch 'catalogue.raw.json')
```

The curl timeout is expected after an open event stream emits the endpoint. The probe opens SSE, sends `initialize` and `notifications/initialized` to the advertised session URL, then follows `tools/list` cursors. It accepts Node 24 and loopback only. Add `--ipv4` if the local build actually binds IPv4. For a Codex MCP server entry, point an already installed legacy SSE-to-stdio adapter at the verified origin. A config change generally needs a fresh Codex session. The direct probe required no adapter install or configuration edit. For example, with `supergateway.cmd` already on PATH:

```toml
[mcp_servers.skyrimnet]
command = "supergateway.cmd"
args = ["--sse", "http://[::1]:8889/sse"]
```

Verify the adapter command on the host and use the local equivalent if it is wrapped with `cmd.exe`. A Codex `url` entry for streamable HTTP uses a different transport. Keep the listener on loopback. The observed interface includes writes and executable in-game actions. [Legacy MCP transport](https://modelcontextprotocol.io/specification/2024-11-05/basic/transports) · [Codex MCP configuration](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

## Read-only smoke tests

This helper saves raw replies locally and returns the JSON object embedded in the MCP text result. Review the current catalogue and keep calls bounded. A single time window supplied these counts.

```powershell
function Invoke-EchoesProbe($name, $arguments = @{}, $label = $name) {
    $reply = node "$lab/mcp-probe.ts" --tool $name --args ($arguments | ConvertTo-Json -Compress)
    if ($LASTEXITCODE) { throw "Probe failed for $name" }
    $reply | Set-Content -LiteralPath (Join-Path $scratch "$label.raw.json")
    ($reply | ConvertFrom-Json).content[0].text | ConvertFrom-Json
}
$player = Invoke-EchoesProbe get_player_info
$actors = @(Invoke-EchoesProbe get_nearby_actors @{ radius = 800 })
$factions = Invoke-EchoesProbe get_factions @{ plugin = 'Skyrim.esm'; limit = 2 }
$decorators = Invoke-EchoesProbe get_decorators @{ name_contains = 'papyrus_util' }
$events = Invoke-EchoesProbe get_monitored_events @{ count = 3; include_animations = $false }

$scripts = Invoke-EchoesProbe get_quest_scripts @{ quest_editor_id = 'MQ101' }
$quest = @{ quest_editor_id = 'MQ101'; script_name = 'MQ101QuestScript' }
$functions = Invoke-EchoesProbe get_quest_script_functions $quest
$properties = Invoke-EchoesProbe get_quest_script_properties $quest

$prompt = 'Echoes {{ 2 + 3 }}'
$valid = Invoke-EchoesProbe validate_prompt @{ prompt_content = $prompt } 'prompt-valid'
$invalid = Invoke-EchoesProbe validate_prompt @{ prompt_content = '{% if %}' } 'prompt-invalid'
$actor = $actors | Where-Object uuid | Select-Object -First 1
if (!$actor) { throw 'Targeted preview pending because no nearby actor UUID was returned' }
$uuid = ([uint64]$actor.uuid).ToString('X')
$preview = Invoke-EchoesProbe render_template @{ content = $prompt; actor_uuid = $uuid }
$marker = 'echoes-lab-probe-' + [guid]::NewGuid().ToString('N')
$lookup = Invoke-EchoesProbe list_world_knowledge @{ search = $marker }
```

| Smoke test | Observed |
| --- | --- |
| Player and actors | Player state included level, position, form ID and UUID. Six nearby actors appeared inside the requested radius. |
| Factions and decorators | Two bounded Skyrim.esm faction results, and one decorator result for `papyrus_util`. |
| Quest metadata | `MQ101QuestScript` appeared among five scripts for `MQ101`. The server returned 12 functions and 113 properties or variables for the selected script. Values remain local. |
| Event buffer | Three entries returned without requesting animations. This is a recent event feed, separate from model request traces. |
| Prompt validation | `valid: true` for the arithmetic template and `valid: false` with an unmatched-if parser error for the negative fixture. Both were valid MCP replies. |
| Targeted preview | `success: true` and `Echoes 5`. The returned actor matched after normalizing the decimal actor UUID to hex. Keep IDs lossless through JSON parsing. The arithmetic preview exercised no provider call. |
| World Knowledge marker lookup | Zero matches for a unique synthetic marker. Lookup only. |

Read established evidence from the SKSE, SkyrimNet, Magelight or Papyrus logs applicable to the session. Start with load, version, path origin and timing. For product qualification capture the actual assembled request on each approved route, when trace evidence is available. Preserve prompt provenance and recipient identity locally. A preview result is a separate datum.

## Pending isolated write and reload checks

The game session was available for read-only inspection. Execute these examples only after confirming a disposable MO2 profile, disposable save and isolated SkyrimNet data store and content overlays. Establish a reversible baseline, including local storage and winning content origins. Confirm that the fixture calls and configuration cannot auto-dispatch generation or embeddings. A different save alone is insufficient to prove datastore isolation. Use an already available loopback MCP client for these calls after checking the new catalogue. The bundled helper is restricted to inspection and validation.

1. Generate a unique marker such as `echoes-lab-probe-<uuid>`. Call `list_world_knowledge` with `{"search":"<marker>"}` and record a zero count. Stop if a collision appears.
2. Call `create_world_knowledge` with `{"content":"<marker> synthetic A","display_name":"<marker>","always_inject":true}`. Confirm a unique unmanaged fixture by lookup and record its numeric ID. If the result is ambiguous or a call times out, inspect by marker before retrying.
3. Call `update_world_knowledge` with `{"id":123,"content":"<marker> synthetic B"}`, using the confirmed fixture ID. Check that the exact marker lookup returns the same ID with the new text. Preserve the marker through each step.
4. In cleanup, call `delete_world_knowledge` with `{"id":123}` using only the verified newly created fixture. Confirm zero entries on repeat lookup. Verify after reload or disposable restart if claiming persistence cleanup. Never use `scope:"all"` on a managed entry. If cleanup cannot be confirmed, retain the evidence and discard or restore the isolated store before further work.
5. For a separate reload test, create a uniquely named inert prompt in an isolated content root with no triggers or actions. Confirm a baseline preview, change one marker in that file, then call `reload_content` with `{"type":"all"}`. Preview the named template again and verify the new text without a game restart. Check the original content roots are unchanged. Remove the test prompt, rescan, and confirm the named fixture is absent. If the runtime already noticed the edit before the explicit reload, record automatic refresh and test the explicit call separately. Place the root under an isolated disposable profile before the initial launch.

No mutation, provider generation, semantic search or reload was exercised in this lab.
