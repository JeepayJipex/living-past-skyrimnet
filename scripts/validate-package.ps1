param([Parameter(Mandatory = $true)][string]$Archive, [string]$FamilyDirectory, [switch]$Qualification)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Archive).Path)
try {
    $names = @($zip.Entries | Where-Object { $_.Name -ne '' } | ForEach-Object { $_.FullName.Replace('\', '/') })
    if (($names | Sort-Object -Unique).Count -ne $names.Count) { throw 'Duplicate archive entries.' }
    foreach ($name in $names) {
        if ($name.StartsWith('/') -or $name -match '(^|/)\.\.(/|$)' -or $name -match '^[A-Za-z]:') { throw "Unsafe archive path: $name" }
        if ($name -notmatch '^(LivingPastStage0\.esp|Scripts/(LP_S0_PlayerAlias|LP_FamilyPacks|LP_FamilyState|LP_FamilyBridge|LP_HouseholdRights|LP_WritingQuest|LP_Bonds|LP_Relationships|LP_FirstEcho)\.pex|SKSE/Plugins/SkyrimNet/external/jeepayjipex\.living-past/(manifest\.json|prompts/(living_past_writing\.prompt|submodules/system_head/(0652_living_past_family|0653_living_past_profile|0654_living_past_bond|0655_living_past_first_echo)\.prompt))|SKSE/Plugins/StorageUtilData/LivingPast/Families/[a-z0-9][a-z0-9._-]*\.json|Magelight/LivingPast/manifest\.json|Magelight/LivingPast/views/spike/(index\.html|assets/[^/]+))$') { throw "Unexpected archive entry: $name" }
    }
    $required = @('LivingPastStage0.esp', 'Scripts/LP_S0_PlayerAlias.pex', 'Scripts/LP_FamilyPacks.pex', 'Scripts/LP_FamilyState.pex', 'Scripts/LP_FamilyBridge.pex', 'Scripts/LP_HouseholdRights.pex', 'Scripts/LP_WritingQuest.pex', 'Scripts/LP_Bonds.pex', 'Scripts/LP_Relationships.pex', 'Scripts/LP_FirstEcho.pex', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_first_echo.prompt', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0654_living_past_bond.prompt', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/living_past_writing.prompt', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0653_living_past_profile.prompt', 'SKSE/Plugins/StorageUtilData/LivingPast/Families/gray-mane.json', 'SKSE/Plugins/StorageUtilData/LivingPast/Families/battle-born.json', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0652_living_past_family.prompt', 'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/manifest.json', 'Magelight/LivingPast/manifest.json', 'Magelight/LivingPast/views/spike/index.html')
    foreach ($name in $required) { if ($name -cnotin $names) { throw "Missing archive entry: $name" } }
    $questEntry = $zip.Entries | Where-Object { $_.FullName.Replace('\', '/') -ceq 'Scripts/LP_WritingQuest.pex' }
    $questStream = $questEntry.Open()
    $questBytes = [IO.MemoryStream]::new()
    try {
        $questStream.CopyTo($questBytes)
        $questStrings = [Text.Encoding]::ASCII.GetString($questBytes.ToArray())
    } finally {
        $questStream.Dispose()
        $questBytes.Dispose()
    }
    $fixtureMethods = @('Revision', 'Checkpoint', 'Seed', 'Edit', 'Retract', 'Save', 'Load')
    $fixtureCount = @($fixtureMethods | Where-Object { $questStrings.Contains("FirstEchoFixture$_") }).Count
    if ($Qualification -and $fixtureCount -ne $fixtureMethods.Count) { throw 'Qualification PEX is missing fixture methods.' }
    if (!$Qualification -and $fixtureCount -ne 0) { throw 'The production archive contains First Echo fixture methods.' }
    if ($FamilyDirectory) {
        $prefix = 'SKSE/Plugins/StorageUtilData/LivingPast/Families/'
        $packed = @($names | Where-Object { $_.StartsWith($prefix) } | ForEach-Object { $_.Substring($prefix.Length) })
        $expected = @(Get-ChildItem -LiteralPath $FamilyDirectory -File -Filter '*.json' | ForEach-Object Name)
        if (Compare-Object -ReferenceObject $expected -DifferenceObject $packed -CaseSensitive) {
            throw 'The packaged family list differs from the checked source directory.'
        }
    }
    $htmlEntry = $zip.Entries | Where-Object { $_.FullName.Replace('\', '/') -ceq 'Magelight/LivingPast/views/spike/index.html' }
    $reader = [IO.StreamReader]::new($htmlEntry.Open())
    try { $html = $reader.ReadToEnd() } finally { $reader.Dispose() }
    $assets = @([regex]::Matches($html, '(?:src|href)="\./(assets/[^"?#]+)"') | ForEach-Object { $_.Groups[1].Value })
    if (-not ($assets | Where-Object { $_ -match '\.js$' }) -or -not ($assets | Where-Object { $_ -match '\.css$' })) { throw 'Built HTML must reference JavaScript and CSS assets.' }
    foreach ($asset in $assets) { if ("Magelight/LivingPast/views/spike/$asset" -cnotin $names) { throw "Missing referenced asset: $asset" } }
    Write-Output 'Archive structure validated. ESP and PEX contents are not validated.'
} finally { $zip.Dispose() }
