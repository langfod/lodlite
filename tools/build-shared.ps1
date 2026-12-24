# Shared build script for lodlite projects.
# Auto-detects Visual Studio + vcpkg, configures and builds a single project with CMake/Ninja.
# All sub-builds share the workspace-root vcpkg.json / vcpkg-configuration.json and a single vcpkg_installed directory under <workspace>/build/vcpkg_installed.
param(
    [Parameter(Mandatory)]
    [string]$ProjectDir,
    [Parameter(Mandatory)]
    [string]$BuildDir,
    [string]$Config = 'Release',
    [string[]]$ExtraArgs = @()
)

$ErrorActionPreference = 'Stop'

# --- Auto-detect Visual Studio ---
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (-not (Test-Path $vswhere)) {
    throw "vswhere.exe not found. Install Visual Studio 2022 (or newer) with the Desktop development with C++ workload."
}

$vsPath = & $vswhere -latest -products * `
    -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 `
    -property installationPath
if (-not $vsPath) {
    throw "No Visual Studio installation with C++ x64 tools found."
}

# --- Import vcvars64.bat environment into current PowerShell process ---
$vcvars = Join-Path $vsPath 'VC\Auxiliary\Build\vcvars64.bat'
if (-not (Test-Path $vcvars)) {
    throw "vcvars64.bat not found at $vcvars"
}

Write-Host "Visual Studio : $vsPath"
cmd /c "`"$vcvars`" >nul 2>&1 && set" | ForEach-Object {
    if ($_ -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
        [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
    }
}

# --- Auto-detect vcpkg toolchain ---
$vcpkgRootCandidates = @(
    (Join-Path $vsPath 'VC\vcpkg')
    $env:VCPKG_ROOT
    'C:\vcpkg'
)
$vcpkgRoot = $null
foreach ($cand in $vcpkgRootCandidates) {
    if ($cand -and (Test-Path (Join-Path $cand 'scripts\buildsystems\vcpkg.cmake'))) {
        $vcpkgRoot = $cand
        break
    }
}
if (-not $vcpkgRoot) {
    throw "vcpkg not found. Set VCPKG_ROOT or ensure it is installed under Visual Studio VC\vcpkg."
}
$vcpkgToolchain = Join-Path $vcpkgRoot 'scripts\buildsystems\vcpkg.cmake'
Write-Host "vcpkg         : $vcpkgRoot"

# --- Shared vcpkg installed dir (workspace root) ---
$workspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sharedVcpkgInstalled = Join-Path $workspaceRoot 'build\vcpkg_installed'
New-Item -ItemType Directory -Force -Path (Split-Path $sharedVcpkgInstalled) | Out-Null

# --- CMake configure ---
$cmakeArgs = @(
    '-S', $ProjectDir
    '-B', $BuildDir
    '-G', 'Ninja'
    "-DCMAKE_BUILD_TYPE=$Config"
    '-DCMAKE_EXPORT_COMPILE_COMMANDS=ON'
    "-DCMAKE_TOOLCHAIN_FILE=$vcpkgToolchain"
    '-DVCPKG_TARGET_TRIPLET=x64-windows-static-md'
    '-DVCPKG_APPLOCAL_DEPS=OFF'
    "-DVCPKG_INSTALLED_DIR=$sharedVcpkgInstalled"
    "-DVCPKG_MANIFEST_DIR=$workspaceRoot"
) + $ExtraArgs

# Optional per-project local overrides (same pattern as old build.local.cmd)
$localOverride = Join-Path $ProjectDir 'build.local.ps1'
if (Test-Path $localOverride) {
    Write-Host "Applying local overrides from $localOverride"
    . $localOverride
}

cmake @cmakeArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# --- CMake build ---
cmake --build $BuildDir
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Build succeeded : $BuildDir"
