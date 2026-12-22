$ErrorActionPreference = "Stop"
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$IsWindows) { throw 'Requires an isolated hosted Windows runner' }
$proof=Join-Path $env:RUNNER_TEMP 'proof'
$files=Join-Path $env:RUNNER_TEMP 'installers'
$setup=Join-Path $files 'Planetfall-0.3.0-Setup-x64.exe'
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
Block-ExternalProgram $setup
Install-Game $setup
node ../checks/.github/windows-live.cjs
if($LASTEXITCODE){throw 'Hosted client verification failed'}
