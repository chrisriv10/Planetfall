# Disposable Windows hosts only. Never exercise NSIS against a developer's existing installation.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$env:RUNNER_TEMP -or !$env:GITHUB_SHA) {
    throw 'An isolated GitHub-hosted Windows runner is required.'
}
# Electron's smoke harness creates its isolated profile under os.tmpdir().
# The runner's default user Temp and RUNNER_TEMP are different directories.
$env:TEMP = $env:RUNNER_TEMP
$env:TMP = $env:RUNNER_TEMP
$version = (Get-Content desktop/package.json -Raw | ConvertFrom-Json).version
$release = (Resolve-Path "dist-desktop/v$version").Path
$install = Join-Path $env:RUNNER_TEMP 'PlanetfallInstall'
$exe = Join-Path $install 'Planetfall.exe'
if ((Test-Path $install) -or (Test-Path "$env:LOCALAPPDATA\Programs\Planetfall")) { throw 'Existing installation detected' }

function Invoke-Installer([string]$File, [string]$Arguments) {
    $proc = Start-Process -FilePath $File -ArgumentList $Arguments -WindowStyle Hidden -PassThru -Wait
    if ($proc.ExitCode -ne 0) { throw "NSIS exited with $($proc.ExitCode)" }
}
function Test-InstalledGame([string]$Journey) {
    $env:PLANETFALL_DESKTOP_EXE = $exe
    $lines = node desktop/offline-smoke.cjs $Journey | Tee-Object -Variable capture
    $code = $LASTEXITCODE
    $lines | Write-Host
    if ($code -ne 0) { throw "Offline $Journey failed" }
    $evidence = ($capture | Where-Object { $_ -like 'Evidence: *' }) -replace '^Evidence: ', ''
    if (!$evidence) { throw 'Missing match evidence' }
    return $evidence
}
function Test-CurrentInstall {
    if (!(Test-Path $exe)) { throw 'Application was not installed' }
    # electron-builder uses a four-component Windows product version for the app.
    $info = (Get-Item -LiteralPath $exe).VersionInfo
    if ($info.ProductVersion -ne "$version.0" -or $info.FileVersion -ne $version -or $info.ProductName -ne 'Planetfall') {
        throw "Unexpected installed version: $($info.ProductName) product $($info.ProductVersion), file $($info.FileVersion)"
    }
    $env:PF_ARCHIVE = Join-Path $install 'resources/app.asar'
    node -e "const a=require('./desktop/node_modules/@electron/asar');const p=JSON.parse(a.extractFile(process.env.PF_ARCHIVE,'package.json'));if(p.planetfallSourceDirty||p.planetfallSourceRevision!==process.env.GITHUB_SHA||p.version!==require('./desktop/package.json').version)throw Error('Packaged revision mismatch')"
    if ($LASTEXITCODE) { throw 'Invalid packaged source revision' }
}
function Remove-TestInstallation {
    Invoke-Installer (Join-Path $install 'Uninstall Planetfall.exe') '/S'
    if (Test-Path $exe) { throw 'Uninstall left the application in place' }
}

$sums = Get-Content "$release/SHA256SUMS-v$version.txt"
foreach ($kind in 'Setup','Portable') {
    $file = "Planetfall-$version-$kind-x64.exe"
    if ((Get-Item -LiteralPath "$release/$file").VersionInfo.ProductVersion -ne $version) {
        throw "Unexpected package version for $file"
    }
    $hash = (Get-FileHash -LiteralPath "$release/$file").Hash
    if ($sums -notcontains "$hash  $file") { throw "Checksum mismatch for $file" }
    Write-Host "$file $hash $((Get-AuthenticodeSignature "$release/$file").Status)"
}
$setup = "$release/Planetfall-$version-Setup-x64.exe"
$previous = Join-Path $env:RUNNER_TEMP 'previous.exe'
Invoke-WebRequest 'https://github.com/chrisriv10/Planetfall/releases/download/v0.3.0/Planetfall-0.3.0-Setup-x64.exe' -OutFile $previous
if ((Get-FileHash $previous).Hash -ne '5edd3dc5d0fa1eac56fb77847924b4b2dae520b2dcc3acc779a44a8130169a7e') {
    throw 'Unexpected previous release'
}
Invoke-Installer $previous "/S /D=$install"
$old = Test-InstalledGame 'classic'
$env:PLANETFALL_UPGRADE_PROFILE = Join-Path $old 'user-data'
$env:PLANETFALL_UPGRADE_RESULT = Join-Path $old 'result.json'
Invoke-Installer $setup "/S /D=$install"
Test-CurrentInstall
Test-InstalledGame 'upgrade'
Remove-TestInstallation
Invoke-Installer $setup "/S /D=$install"
Test-CurrentInstall
foreach ($journey in 'classic','chaos','families') { Test-InstalledGame $journey }
Remove-TestInstallation
if (!(Test-Path "$env:PLANETFALL_UPGRADE_PROFILE/offline/player-profiles.json")) { throw 'Save was removed' }
