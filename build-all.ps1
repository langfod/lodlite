# Master build script for all lodlite parts.
# Usage: .\build-all.ps1 [Release|RelWithDebInfo|Debug]
param([string]$Config = 'Release')
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

$projects = @(
    @{ Name = 'lodlite CLI';   Script = "$root\build.ps1" },
    @{ Name = 'LodProbe';      Script = "$root\probe\build.ps1" },
    @{ Name = 'lodlite SKSE';  Script = "$root\runtime\build.ps1" }
)

foreach ($p in $projects) {
    Write-Host "`n=== Building $($p.Name) ===" -ForegroundColor Cyan
    & $p.Script -Config $Config
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed for $($p.Name)."
    }
}

Write-Host "`nAll builds succeeded." -ForegroundColor Green
