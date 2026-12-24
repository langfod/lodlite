# Build the lodlite CLI tool.
# Usage: .\build.ps1 [Release|RelWithDebInfo|Debug]
param([string]$Config = 'Release')
$root = $PSScriptRoot
& "$root\tools\build-shared.ps1" `
    -ProjectDir $root `
    -BuildDir "$root\build\$Config" `
    -Config $Config
