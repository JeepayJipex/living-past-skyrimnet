$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$testDir = Join-Path ([IO.Path]::GetTempPath()) ('livingpast-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testDir | Out-Null
$archive = Join-Path $testDir 'fixture.zip'
$validator = Join-Path $PSScriptRoot '../scripts/validate-package.ps1'
function Make-Fixture([bool]$includePex, [bool]$includeJs, [string]$omitContent = '', [switch]$Qualification) {
    $zip = [IO.Compression.ZipFile]::Open($archive, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $entries = @{
            'LivingPastStage0.esp' = 'fixture only'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/manifest.json' = '{}'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0652_living_past_family.prompt' = 'fixture'
            'SKSE/Plugins/StorageUtilData/LivingPast/Families/gray-mane.json' = '{}'
            'SKSE/Plugins/StorageUtilData/LivingPast/Families/battle-born.json' = '{}'
            'Scripts/LP_FamilyPacks.pex' = 'fixture'
            'Scripts/LP_FamilyState.pex' = 'fixture'
            'Scripts/LP_FamilyBridge.pex' = 'fixture'
            'Scripts/LP_HouseholdRights.pex' = 'fixture'
            'Scripts/LP_WritingQuest.pex' = 'fixture'
            'Scripts/LP_Bonds.pex' = 'fixture'
            'Scripts/LP_Relationships.pex' = 'fixture'
            'Scripts/LP_FirstEcho.pex' = 'fixture'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_first_echo.prompt' = 'fixture'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0654_living_past_bond.prompt' = 'fixture'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/living_past_writing.prompt' = 'fixture'
            'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0653_living_past_profile.prompt' = 'fixture'
            'Magelight/LivingPast/manifest.json' = '{}'
            'Magelight/LivingPast/views/spike/index.html' = '<script src="./assets/app.js"></script><link href="./assets/app.css">'
            'Magelight/LivingPast/views/spike/assets/app.css' = 'fixture'
        }
        if ($Qualification) {
            $entries['Scripts/LP_WritingQuest.pex'] = 'FirstEchoFixtureRevision FirstEchoFixtureCheckpoint FirstEchoFixtureSeed FirstEchoFixtureEdit FirstEchoFixtureRetract FirstEchoFixtureSave FirstEchoFixtureLoad'
        }
        if ($includeJs) { $entries['Magelight/LivingPast/views/spike/assets/app.js'] = 'fixture' }
        if ($includePex) { $entries['Scripts/LP_S0_PlayerAlias.pex'] = 'fixture only' }
        if ($omitContent) { $entries.Remove($omitContent) }
        foreach ($name in $entries.Keys) {
            $entry = $zip.CreateEntry($name)
            $writer = [IO.StreamWriter]::new($entry.Open())
            try { $writer.Write($entries[$name]) } finally { $writer.Dispose() }
        }
    } finally { $zip.Dispose() }
}
try {
    Make-Fixture $true $true
    & $validator -Archive $archive
    Remove-Item -LiteralPath $archive
    Make-Fixture $false $true
    $rejected = $false
    try { & $validator -Archive $archive } catch { $rejected = $true }
    if (-not $rejected) { throw 'A package without a PEX was accepted.' }
    Remove-Item -LiteralPath $archive
    Make-Fixture $true $false
    $rejected = $false
    try { & $validator -Archive $archive } catch { $rejected = $true }
    if (-not $rejected) { throw 'A package without a referenced asset was accepted.' }
    foreach ($missing in @(
        'Scripts/LP_FirstEcho.pex',
        'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_first_echo.prompt',
        'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/manifest.json',
        'SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/system_head/0652_living_past_family.prompt'
    )) {
        Remove-Item -LiteralPath $archive
        Make-Fixture $true $true $missing
        $rejected = $false
        try { & $validator -Archive $archive } catch { $rejected = $true }
        if (-not $rejected) { throw "A package without $missing was accepted." }
    }
    Remove-Item -LiteralPath $archive
    Make-Fixture $true $true
    $zip = [IO.Compression.ZipFile]::Open($archive, [IO.Compression.ZipArchiveMode]::Update)
    try {
        $entry = $zip.CreateEntry('SKSE/Plugins/SkyrimNet/external/jeepayjipex.living-past/prompts/submodules/character_bio/0651_living_past_relationship.prompt')
        $writer = [IO.StreamWriter]::new($entry.Open())
        try { $writer.Write('obsolete') } finally { $writer.Dispose() }
    } finally { $zip.Dispose() }
    $rejected = $false
    try { & $validator -Archive $archive } catch { $rejected = $true }
    if (-not $rejected) { throw 'A package containing the obsolete Stage 0-B prompt was accepted.' }
    Remove-Item -LiteralPath $archive
    Make-Fixture $true $true -Qualification
    & $validator -Archive $archive -Qualification
    $rejected = $false
    try { & $validator -Archive $archive } catch { $rejected = $true }
    if (!$rejected) { throw 'A development fixture passed the production archive check.' }
    Remove-Item -LiteralPath $archive
    Make-Fixture $true $true
    $rejected = $false
    try { & $validator -Archive $archive -Qualification } catch { $rejected = $true }
    if (!$rejected) { throw 'An archive missing the development fixture passed qualification validation.' }
    Write-Output 'Package validator accepted the complete fixture and rejected missing PEX, asset and SkyrimNet content fixtures.'
} finally {
    if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive }
    Remove-Item -LiteralPath $testDir
}
