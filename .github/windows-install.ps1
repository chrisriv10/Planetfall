$ErrorActionPreference = "Stop"
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) { throw 'Requires an isolated hosted Windows runner' }
$tools=Join-Path $PSScriptRoot 'windows-probe.cjs'
$proof=Join-Path $env:RUNNER_TEMP 'proof'
$files=Join-Path $env:RUNNER_TEMP 'installers'
$setup=Join-Path $files 'Planetfall-0.3.0-Setup-x64.exe'
$old=Join-Path $files 'Planetfall-0.2.0-Setup-x64.exe'
$portable=Join-Path $files 'Planetfall-0.3.0-Portable-x64.exe'
$link=Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Planetfall.lnk'
if(Test-Path -LiteralPath $link){throw 'Runner already has an install'}
New-Item -ItemType Directory -Path $proof | Out-Null
function Block-ExternalProgram([string]$file){
  New-NetFirewallRule -DisplayName ('Offline test ' + [io.path]::GetFileName($file)) -Profile Any -Action Block -Program $file -Direction Outbound -Enabled True | Out-Null
}
function Install-Game([string]$file){
  $job=Start-Process -WindowStyle Hidden -FilePath $file -ArgumentList '/S','/currentuser' -PassThru -Wait
  if ($job.ExitCode -ne 0) {throw "NSIS failed with $($job.ExitCode)"}
  if (!(Test-Path -LiteralPath $link)) {throw 'No Planetfall desktop shortcut'}
  $target=(New-Object -ComObject WScript.Shell).CreateShortcut($link).TargetPath
  if (!(Test-Path -LiteralPath $target) -or !$target.StartsWith(($env:LOCALAPPDATA+'\'),[StringComparison]::OrdinalIgnoreCase)) {throw 'Not a per-user install'}
  $env:PLANETFALL_DESKTOP_EXE=$target
  Write-Host 'Installed per user' (Get-Item -LiteralPath $target).VersionInfo.ProductVersion
}
function Test-ProfilePhase([string]$phase){
  node $tools $phase
  if ($LASTEXITCODE) {throw "Upgrade check failed at $phase"}
}
function Test-NativeWindow([string]$file, [bool]$isPortable){
  Start-Process -FilePath $file -WindowStyle Hidden
  $until=(Get-Date).AddSeconds(75)
  do{
    $window=Get-Process -Name Planetfall -ErrorAction SilentlyContinue | Where-Object {$_.MainWindowTitle -like '*Planetfall*'} | Select-Object -First 1
    if($window){break}
    Start-Sleep -Milliseconds 250
  }while ((Get-Date) -lt $until)
  if(!$window){throw 'Expected a real launcher window'}
  if(($window.Path -eq $env:PLANETFALL_DESKTOP_EXE) -eq $isPortable){throw "Unexpected executable for portable=$isPortable"}
  Write-Host "Observed launcher window from verified path, portable=$isPortable"
  if(!$window.CloseMainWindow() -or !$window.WaitForExit(30000)){throw 'Failed to close the launcher'}
}
if(!(Get-NetFirewallProfile | Where-Object Enabled)){throw 'No enabled firewall on VM'}
foreach ($file in $old,$setup,$portable){Block-ExternalProgram $file}
Install-Game $old
Block-ExternalProgram $env:PLANETFALL_DESKTOP_EXE
Test-ProfilePhase 'seed'
Install-Game $setup
Test-NativeWindow $link $false
Test-ProfilePhase 'upgrade'
Test-ProfilePhase 'save'
$save=Join-Path (Get-Content -Raw (Join-Path $env:RUNNER_TEMP 'default-path.txt')) 'offline\player-profiles.json'
$hash=(Get-FileHash -LiteralPath $save).Hash
$folder=Split-Path $env:PLANETFALL_DESKTOP_EXE
$uninstaller=Join-Path $folder 'Uninstall Planetfall.exe'
if(!(Test-Path -LiteralPath $uninstaller)){throw 'Missing uninstaller'}
$job=Start-Process -FilePath $uninstaller -ArgumentList '/S','/currentuser' -WindowStyle Hidden -PassThru -Wait
if($job.ExitCode -ne 0 -or (Test-Path -LiteralPath $env:PLANETFALL_DESKTOP_EXE)){throw 'Uninstall failed'}
if((Get-FileHash -LiteralPath $save).Hash -ne $hash){throw 'Save changed during uninstall'}
Install-Game $setup
if((Get-FileHash -LiteralPath $save).Hash -ne $hash){throw 'Save changed during reinstall'}
Test-ProfilePhase 'reinstall'
Test-NativeWindow $portable $true
"PLANETFALL_DESKTOP_EXE=$env:PLANETFALL_DESKTOP_EXE" | Add-Content $env:GITHUB_ENV
