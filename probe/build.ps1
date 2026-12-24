# Build the LodProbe SKSE plugin.
# Usage: .\build.ps1 [Release|RelWithDebInfo|Debug]
param([string]$Config = 'Release')
$root = $PSScriptRoot
$shared = Join-Path (Split-Path $root -Parent) 'tools\build-shared.ps1'
& $shared `
    -ProjectDir $root `
    -BuildDir "$root\build\$Config" `
    -Config $Config
