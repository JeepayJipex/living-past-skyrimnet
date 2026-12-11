param(
    [Parameter(Mandatory)][string]$ProductionArchive,
    [Parameter(Mandatory)][string]$Compiler,
    [Parameter(Mandatory)][string]$Flags,
    [Parameter(Mandatory)][string[]]$ImportDirectories,
    [Parameter(Mandatory)][string]$ConsoleUtilSource,
    [Parameter(Mandatory)][string]$ScratchDirectory,
    [Parameter(Mandatory)][string]$Destination
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$productionPath = (Resolve-Path -LiteralPath $ProductionArchive).Path
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if ($outputPath -eq $productionPath -or (Test-Path -LiteralPath $outputPath)) {
    throw 'Choose a new qualification archive path, distinct from the production archive.'
}
$validator = Join-Path $PSScriptRoot 'validate-package.ps1'
& $validator -Archive $productionPath -FamilyDirectory (Join-Path $PSScriptRoot '../families')
if (!(Test-Path -LiteralPath (Join-Path $ConsoleUtilSource 'ConsoleUtil.psc') -PathType Leaf)) {
    throw 'ConsoleUtilSSE NG source import is required for the qualification PEX.'
}

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$build = Join-Path $ScratchDirectory ('qualification-' + [guid]::NewGuid().ToString('N'))
$sourceDirectory = Join-Path $build 'source'
$pexDirectory = Join-Path $build 'compiled'
New-Item -ItemType Directory -Force $sourceDirectory, $pexDirectory | Out-Null
$source = (Get-Content -LiteralPath (Join-Path $root 'Source/Scripts/LP_WritingQuest.psc') -Raw) +
    (Get-Content -LiteralPath (Join-Path $root 'tests/fixtures/first-echo-quest.fragment') -Raw)
$fixtureScript = Join-Path $sourceDirectory 'LP_WritingQuest.psc'
[IO.File]::WriteAllText($fixtureScript, $source)
$imports = @($sourceDirectory, (Join-Path $root 'Source/Scripts'),
    (Join-Path $root 'Source/Compatibility/Relationships'), $ConsoleUtilSource) + $ImportDirectories
& $Compiler $fixtureScript "-f=$Flags" "-i=$($imports -join ';')" "-o=$pexDirectory"
if ($LASTEXITCODE -ne 0) { throw 'First Echo qualification fixture compilation failed.' }
$fixturePath = Join-Path $pexDirectory 'LP_WritingQuest.pex'

$fixtureEntry = 'Scripts/LP_WritingQuest.pex'
$tempPath = Join-Path (Split-Path -Parent $outputPath) ('.first-echo-qa-' + [guid]::NewGuid().ToString('N') + '.zip')
try {
    $sourceZip = [IO.Compression.ZipFile]::OpenRead($productionPath)
    try {
        $qaZip = [IO.Compression.ZipFile]::Open($tempPath, [IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($original in $sourceZip.Entries) {
                if (!$original.Name) { continue }
                $name = $original.FullName.Replace('\', '/')
                $entry = $qaZip.CreateEntry($name)
                $inputStream = if ($name -ceq $fixtureEntry) { [IO.File]::OpenRead($fixturePath) } else { $original.Open() }
                try {
                    $outputStream = $entry.Open()
                    try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
                } finally { $inputStream.Dispose() }
            }
        } finally { $qaZip.Dispose() }
    } finally { $sourceZip.Dispose() }
    & $validator -Archive $tempPath -FamilyDirectory (Join-Path $PSScriptRoot '../families') -Qualification
    Move-Item -LiteralPath $tempPath -Destination $outputPath
    Write-Output "Created $outputPath"
} finally {
    if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath }
}
