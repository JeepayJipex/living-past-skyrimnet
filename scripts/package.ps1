param(
    [Parameter(Mandatory = $true)][string]$Plugin,
    [Parameter(Mandatory = $true)][string]$Pex,
    [Parameter(Mandatory = $true)][string]$ContentValidator,
    [string]$BaseTree
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Plugin -PathType Leaf) -or [IO.Path]::GetFileName($Plugin) -ne 'LivingPastStage0.esp') { throw 'Supply the locally created LivingPastStage0.esp.' }
if (-not (Test-Path -LiteralPath $Pex -PathType Leaf) -or [IO.Path]::GetFileName($Pex) -ne 'LP_S0_PlayerAlias.pex') { throw 'Supply the compiled LP_S0_PlayerAlias.pex.' }
$pexDirectory = Split-Path -Parent (Resolve-Path -LiteralPath $Pex).Path
foreach ($name in @('LP_FamilyPacks', 'LP_FamilyState', 'LP_HouseholdRights', 'LP_FamilyBridge', 'LP_WritingQuest', 'LP_Bonds', 'LP_Relationships', 'LP_Legacy', 'LP_Portable')) {
    if (-not (Test-Path -LiteralPath (Join-Path $pexDirectory "$name.pex") -PathType Leaf)) { throw "Missing compiled script: $name.pex" }
}
node (Join-Path $PSScriptRoot 'validate-families.mjs') (Join-Path $PSScriptRoot '../families')
if ($LASTEXITCODE -ne 0) { throw 'Family pack validation failed.' }
$validatorArguments = @((Join-Path $PSScriptRoot "../content/jeepayjipex.living-past"))
if ($PSBoundParameters.ContainsKey('BaseTree')) {
    $validatorArguments += @('--base-tree', $BaseTree)
}
& $ContentValidator @validatorArguments
if ($LASTEXITCODE -ne 0) { throw "SkyrimNet content validation failed." }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'UI build failed.' }
$stage = Join-Path $PSScriptRoot ('../build/package-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path (Join-Path $stage 'Scripts') | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../build/Data/Magelight') -Destination $stage -Recurse
foreach ($name in @('LP_S0_PlayerAlias', 'LP_FamilyPacks', 'LP_FamilyState', 'LP_HouseholdRights', 'LP_FamilyBridge', 'LP_WritingQuest', 'LP_Bonds', 'LP_Relationships', 'LP_Legacy', 'LP_Portable')) {
    Copy-Item -LiteralPath (Join-Path $pexDirectory "$name.pex") -Destination (Join-Path $stage "Scripts/$name.pex") -Force
}
$familyDirectory = Join-Path $stage 'SKSE/Plugins/StorageUtilData/LivingPast/Families'
New-Item -ItemType Directory -Force -Path $familyDirectory | Out-Null
Copy-Item -Path (Join-Path $PSScriptRoot '../families/*.json') -Destination $familyDirectory
node (Join-Path $PSScriptRoot 'attach-writing-quest.mjs') $Plugin (Join-Path $stage 'LivingPastStage0.esp')
if ($LASTEXITCODE -ne 0) { throw 'Quest callback attachment failed.' }
New-Item -ItemType Directory -Force -Path (Join-Path $stage "SKSE/Plugins/SkyrimNet/external") | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "../content/jeepayjipex.living-past") -Destination (Join-Path $stage "SKSE/Plugins/SkyrimNet/external") -Recurse
$output = Join-Path $PSScriptRoot '../dist/LivingPast-The-Portable-Chronicle.zip'
New-Item -ItemType Directory -Force -Path (Split-Path $output) | Out-Null
Compress-Archive -Path (Join-Path $stage 'Magelight'), (Join-Path $stage 'Scripts'), (Join-Path $stage 'LivingPastStage0.esp'), (Join-Path $stage 'SKSE') -DestinationPath $output -Force
& (Join-Path $PSScriptRoot 'validate-package.ps1') -Archive $output -FamilyDirectory (Join-Path $PSScriptRoot '../families')
Write-Output "Created $output."
