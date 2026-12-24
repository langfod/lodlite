# Shared build helper for lodlite, probe, and runtime.
# Sourced by per-project build scripts; not intended to be run directly.

$script:ErrorActionPreference = 'Stop'

function Find-MSVCHome {
    <#
    .SYNOPSIS
        Auto-detect the latest installed Visual Studio with VC++ build tools.
    #>
    $vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    if (-not (Test-Path $vswhere -PathType Leaf)) {
        Write-Error "vswhere.exe not found at $vswhere. Install Visual Studio Build Tools or set `$env:VSCOMPILER_ROOT manually."
    }

    $installPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null | Select-Object -First 1
    if (-not $installPath) {
        Write-Error "No MSVC installation with C++ build tools found."
    }
    return $installPath
}

function Initialize-VcVars {
    <#
    .SYNOPSIS
        Initialize the MSVC command-line environment (vcvars64.bat equivalent)
        in the current PowerShell session so cl.exe, link.exe, etc. are on PATH.
    #>
    param(
        [string]$VSInstallPath = (Find-MSVCHome)
    )
    $vcvars = Join-Path $VSInstallPath 'VC\Auxiliary\Build\vcvars64.bat'
    if (-not (Test-Path $vcvars)) { Write-Error "vcvars64.bat not found at $vcvars" }

    $tmpFile = [System.IO.Path]::GetTempFileName()
    & cmd.exe /c " `"$vcvars`" && set > `"$tmpFile`" " | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Error "Failed to run vcvars64.bat" }

    Get-Content $tmpFile | ForEach-Object {
        if ($_ -match '^(\w+)=(.*)$') {
            [System.Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
    Remove-Item $tmpFile -Force
}

function Find-vcpkgRoot {
    <#
    .SYNOPSIS
        Return the vcpkg root directory (bundled with VS or standalone).
    #>
    $candidates = @()
    if ($env:VCPKG_ROOT) { $candidates += $env:VCPKG_ROOT }
    if ($env:VCInstallDir) {
        $candidates += (Join-Path (Split-Path $env:VCInstallDir -Parent) 'vcpkg')
    }
    $vsHome = Find-MSVCHome
    $candidates += (Join-Path $vsHome 'VC\vcpkg')

    foreach ($c in $candidates) {
        $toolchain = Join-Path $c 'scripts\buildsystems\vcpkg.cmake'
        if (Test-Path $toolchain -PathType Leaf) { return $c }
    }
    Write-Error "vcpkg.cmake toolchain not found. Set `$env:VCPKG_ROOT or install the vcpkg VS component."
}

function New-Build {
    <#
    .SYNOPSIS
        Configure and build a CMake project in the lodlite workspace.
    .PARAMETER SourceDir
        Directory containing the project's CMakeLists.txt.
    .PARAMETER Config
        Build configuration: Release (default), RelWithDebInfo, or Debug.
    .PARAMETER SharedVcpkgDir
        Absolute path to the shared vcpkg_installed directory.
    .PARAMETER ExtraCMakeArgs
        Additional arguments to pass to cmake configure.
    #>
    param(
        [Parameter(Mandatory)][string]$SourceDir,
        [string]$Config = 'Release',
        [string]$SharedVcpkgDir,
        [string[]]$ExtraCMakeArgs = @()
    )

    Initialize-VcVars

    $root = (Resolve-Path $SourceDir).Path
    $buildDir = Join-Path $root "build\$Config"
    $vcpkgRoot = Find-vcpkgRoot
    $vcpkgToolchain = Join-Path $vcpkgRoot 'scripts\buildsystems\vcpkg.cmake'

    $cmakeArgs = @(
        '-S', $root,
        '-B', $buildDir,
        '-G', 'Ninja',
        "-DCMAKE_BUILD_TYPE=$Config",
        '-DCMAKE_EXPORT_COMPILE_COMMANDS=ON',
        "-DCMAKE_TOOLCHAIN_FILE=$vcpkgToolchain",
        '-DVCPKG_TARGET_TRIPLET=x64-windows-static-md',
        '-DVCPKG_APPLOCAL_DEPS=OFF'
    )

    if ($SharedVcpkgDir) {
        $cmakeArgs += "-DVCPKG_INSTALLED_DIR=$SharedVcpkgDir"
    }

    if ($env:VCPKG_MANIFEST_INSTALL) {
        $cmakeArgs += "-DVCPKG_MANIFEST_INSTALL=$env:VCPKG_MANIFEST_INSTALL"
    }

    if ($ExtraCMakeArgs.Count) { $cmakeArgs += $ExtraCMakeArgs }

    Write-Output "--- Configuring $SourceDir ($Config) ---"
    & cmake @cmakeArgs
    if ($LASTEXITCODE -ne 0) { throw "CMake configuration failed for $SourceDir" }

    Write-Output "--- Building $SourceDir ($Config) ---"
    & cmake --build $buildDir
    if ($LASTEXITCODE -ne 0) { throw "Build failed for $SourceDir" }

    Write-Output "--- Done: $SourceDir ($Config) ---"
}
