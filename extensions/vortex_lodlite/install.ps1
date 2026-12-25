# Install the lodlite Vortex extension (and lodlite_cli.exe) into Vortex's plugins folder.
# Vortex loads a new or updated extension when it starts.
param([string]$Plugins = (Join-Path $env:APPDATA 'Vortex\plugins'), [switch]$NoBuild)
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$root = Split-Path (Split-Path $src -Parent) -Parent
$dest = Join-Path $Plugins 'lodlite'

if (-not $NoBuild) {
    & cmd /c "`"$root\build.cmd`" Release" | Select-String -Pattern ' error |FAILED:' | ForEach-Object { $_.Line }
    if ($LASTEXITCODE -ne 0) { Write-Output 'BUILD FAILED'; exit 1 }
}
if (Get-Process lodlite_cli -ErrorAction SilentlyContinue) { Write-Output 'lodlite_cli is running (a LOD update): not copied.'; exit 2 }

if (Test-Path $dest) { Remove-Item (Join-Path $dest 'lib') -Recurse -Force -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force (Join-Path $dest 'lib') | Out-Null
Copy-Item (Join-Path $src 'index.js'), (Join-Path $src 'info.json') $dest -Force
Copy-Item (Join-Path $src 'lib\*.js') (Join-Path $dest 'lib') -Force
Copy-Item (Join-Path $root 'build\Release\lodlite_cli.exe') $dest -Force
Write-Output "INSTALLED to $dest (restart Vortex to load it)"
