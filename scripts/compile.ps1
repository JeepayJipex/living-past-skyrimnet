param(
    [Parameter(Mandatory)][string]$Compiler,
    [Parameter(Mandatory)][string]$Flags,
    [Parameter(Mandatory)][string[]]$ImportDirectories,
    [Parameter(Mandatory)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$sourceDirectory = (Resolve-Path (Join-Path $PSScriptRoot '../Source/Scripts')).Path
$compatibility = (Resolve-Path (Join-Path $PSScriptRoot '../Source/Compatibility/Relationships')).Path
$imports = @($sourceDirectory, $compatibility) + $ImportDirectories
foreach ($required in @('StorageUtil.psc', 'PapyrusUtil.psc', 'JsonUtil.psc', 'SkyrimNetApi.psc')) {
    $found = @($imports | Where-Object { Test-Path -LiteralPath (Join-Path $_ $required) -PathType Leaf })
    if ($found.Count -eq 0) { throw "Papyrus import missing: $required" }
}
foreach ($script in @('LP_FamilyPacks', 'LP_FamilyState', 'LP_HouseholdRights', 'LP_FamilyBridge', 'LP_WritingQuest', 'LP_Bonds', 'LP_Relationships', 'LP_Legacy', 'LP_Portable', 'LP_S0_PlayerAlias')) {
    $source = Join-Path $sourceDirectory "$script.psc"
    & $Compiler $source "-f=$Flags" "-i=$($imports -join ';')" "-o=$OutputDirectory"
    if ($LASTEXITCODE -ne 0) { throw "Papyrus compilation failed: $script" }
}
