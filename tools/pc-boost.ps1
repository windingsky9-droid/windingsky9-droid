<#
  pc-boost.ps1 - free disk space, tune Windows for games, fix Arma Reforger queue drops
  and drops while joining a match or spawning in.

  Run it from PowerShell (it asks for admin rights by itself):
    powershell -ExecutionPolicy Bypass -File "$HOME\pc-boost.ps1"

  Start here if you only want to look (changes nothing, no admin needed):
    powershell -ExecutionPolicy Bypass -File "$HOME\pc-boost.ps1" -Report

  Options:
    -Report             only look: space, disk health, memory, startup apps, what could
                        be cleaned. Saves pc-report.txt on your Desktop. Changes nothing.
    -Yes                do not ask before cleaning (without it you see the list first)
    -SkipCleanup        do not delete temp/cache files
    -SkipGameTune       do not touch the power plan, Game Mode or Game Bar recording
    -SkipQueueFix       do not touch DNS or firewall rules
    -SkipJoinFix        do not touch notifications or the game's graphics card choice
    -ResetMods          move the downloaded mods aside so the game fetches fresh copies
                        (fixes matches that hang while loading; close the game first)
    -EmptyRecycleBin    also empty the Recycle Bin
    -OrganizeDownloads  show how Downloads would be sorted into folders (nothing moves)
    -Apply              with -OrganizeDownloads: really move the files
    -Undo               put DNS, power plan, firewall rules, notifications and the
                        graphics card choice back the way they were

  Safety: it makes a restore point first, never deletes your own files, shows
  what it would clean and asks before deleting, leaves temp files from the last
  two days alone, only moves Downloads when you add -Apply, and writes a log to
  your Desktop.
#>
param(
  [switch]$SkipCleanup, [switch]$SkipGameTune, [switch]$SkipQueueFix, [switch]$SkipJoinFix, [switch]$ResetMods,
  [switch]$EmptyRecycleBin, [switch]$OrganizeDownloads, [switch]$Apply, [switch]$Undo,
  [switch]$Report, [switch]$Yes
)

$ErrorActionPreference = 'SilentlyContinue'
$RulePrefix = 'PC-Boost Arma Reforger'
$MyPlan     = '3f9a2b6c-5d4e-4f1a-9b8c-7d6e5f4a3b21'   # our copy of Ultimate Performance
$Ultimate   = 'e9a42b02-d5df-448d-aa00-03f14749eb61'   # Windows' built-in template
$StateDir   = Join-Path $env:ProgramData 'pc-boost'
$Disabled   = Join-Path $StateDir 'disabled-block-rules.txt'
$DnsBefore  = Join-Path $StateDir 'dns-before.csv'
$ToastBefore = Join-Path $StateDir 'toast-before.txt'
$GpuSet     = Join-Path $StateDir 'gpu-prefs-set.csv'
$PushKey    = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications'
$GpuKey     = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'

function Say($text)  { Write-Host "`n== $text" -ForegroundColor Cyan }
function Ok($text)   { Write-Host "   [ok] $text" -ForegroundColor Green }
function Info($text) { Write-Host "   $text" }
function Warn($text) { Write-Host "   [!]  $text" -ForegroundColor Yellow }
function Show-Table($rows) { $rows | Format-Table -AutoSize | Out-String -Width 118 | ForEach-Object { Write-Host ($_.Trim("`r", "`n")) } }

function Get-FreeGB {
  Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
    [pscustomobject]@{ Drive = $_.DeviceID; FreeGB = [math]::Round($_.FreeSpace / 1GB, 1); SizeGB = [math]::Round($_.Size / 1GB, 1) }
  }
}

# --- what is safe to clean: only temp and crash files nobody touched for two days --------
function Get-OldFiles($folder) {
  if (-not $folder -or -not (Test-Path -LiteralPath $folder)) { return }
  $cut = (Get-Date).AddDays(-2)
  # Folder links are skipped, so this never reaches files outside the folder.
  $todo = New-Object System.Collections.Stack
  $todo.Push($folder)
  while ($todo.Count) {
    foreach ($i in Get-ChildItem -LiteralPath $todo.Pop() -Force) {
      if ($i.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
      if ($i.PSIsContainer) { $todo.Push($i.FullName) }
      elseif ($i.LastWriteTime -lt $cut -and $i.CreationTime -lt $cut -and $i.FullName -ne $PSCommandPath) { $i }
    }
  }
}

function Test-RestartPending {
  (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or
  (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired')
}

function Get-CleanList {
  $places = @(
    @('Your temp files', $env:TEMP),
    @('Windows temp files', "$env:WINDIR\Temp"),
    @('App crash dumps', "$env:LOCALAPPDATA\CrashDumps"),
    @('Old error reports', "$env:ProgramData\Microsoft\Windows\WER\ReportArchive"),
    @('Error reports waiting to send', "$env:ProgramData\Microsoft\Windows\WER\ReportQueue")
  )
  # An update that is installing, or waiting for a restart, still needs its download.
  if (-not (Test-RestartPending) -and -not (Get-Process TiWorker, wusa)) {
    $places += , @('Windows Update leftovers', "$env:WINDIR\SoftwareDistribution\Download")
  }
  foreach ($p in $places) {
    $files = @(Get-OldFiles $p[1])
    if ($files.Count) {
      [pscustomobject]@{ What = $p[0]; Files = $files.Count; MB = [math]::Round(($files | Measure-Object Length -Sum).Sum / 1MB, 1); Folder = $p[1]; Items = $files }
    }
  }
}

function Get-BigFolders($count) {
  Get-ChildItem $env:USERPROFILE -Directory -Force |
    Where-Object { $_.Name -ne 'AppData' -and -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) } |
    ForEach-Object { [pscustomobject]@{ Folder = $_.Name; GB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -Force -File | Measure-Object Length -Sum).Sum) / 1GB, 2) } } |
    Sort-Object GB -Descending | Select-Object -First $count
}

# --- look only: -Report ---------------------------------------------------------
if ($Report) {
  $file = Join-Path ([Environment]::GetFolderPath('Desktop')) 'pc-report.txt'
  Start-Transcript -Path $file -Force | Out-Null
  $os = Get-CimInstance Win32_OperatingSystem
  Say 'Your PC'
  Info ('{0}, on for {1:N0} hours' -f $os.Caption, ((Get-Date) - $os.LastBootUpTime).TotalHours)
  Info (@(Get-CimInstance Win32_Processor)[0].Name.Trim())
  foreach ($g in Get-CimInstance Win32_VideoController) { Info ('{0}  (driver {1})' -f $g.Name, $g.DriverVersion) }
  $total = $os.TotalVisibleMemorySize / 1MB; $free = $os.FreePhysicalMemory / 1MB
  Info ('Memory: {0:N1} of {1:N1} GB in use' -f ($total - $free), $total)
  if ($free / $total -lt 0.15) { Warn 'Memory is nearly full. Close the biggest programs below before you play.' }
  if (Test-RestartPending) { Warn 'Windows is waiting for a restart to finish an update. Restart once: that alone often fixes slowness.' }
  if (((Get-Date) - $os.LastBootUpTime).TotalDays -gt 7) { Warn 'Not restarted for over a week. A restart clears a lot.' }

  Say 'Drives'
  $drives = @(Get-FreeGB)
  Show-Table $drives
  foreach ($d in $drives) { if ($d.SizeGB -and $d.FreeGB / $d.SizeGB -lt 0.15) { Warn "$($d.Drive) is nearly full. Windows slows down with less than 15% free." } }
  $disks = @(Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus)
  if ($disks.Count) {
    Show-Table $disks
    if ($disks | Where-Object HealthStatus -ne 'Healthy') { Warn 'A disk is not healthy. Copy your important files somewhere else first.' } else { Ok 'Every disk says it is healthy' }
  }

  Say 'Programs using the most memory right now'
  Show-Table (Get-Process | Group-Object ProcessName | ForEach-Object {
      [pscustomobject]@{ Program = $_.Name; GB = [math]::Round(($_.Group | Measure-Object WorkingSet64 -Sum).Sum / 1GB, 2) } } |
    Sort-Object GB -Descending | Select-Object -First 8)

  Say 'Programs that start with Windows'
  $start = @(Get-CimInstance Win32_StartupCommand | Select-Object -ExpandProperty Name -Unique | Sort-Object)
  foreach ($n in $start) { Info $n }
  if ($start.Count) { Info 'Turn off what you do not need: Ctrl+Shift+Esc > Startup apps > right-click > Disable.' }

  Say 'What the clean-up could free (nothing was deleted)'
  $list = @(Get-CleanList)
  if ($list.Count) { Show-Table ($list | Select-Object What, Files, MB) } else { Ok 'Temp folders are already clean' }

  Say 'Biggest folders in your user profile'
  Show-Table (Get-BigFolders 10)
  Stop-Transcript | Out-Null
  Write-Host "`nNothing was changed. The report is on your Desktop: $file" -ForegroundColor Green
  return
}

# --- run as admin -----------------------------------------------------------
$me = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host 'Asking for admin rights (click Yes)...' -ForegroundColor Yellow
  $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-File', "`"$PSCommandPath`"")
  foreach ($k in $PSBoundParameters.Keys) { $argList += "-$k" }
  Start-Process powershell -Verb RunAs -ArgumentList $argList
  exit
}

function Set-Dword($path, $name, $value) {
  # Only create the key when it is missing: New-Item -Force on an existing key would wipe it.
  if (-not (Test-Path $path)) { New-Item $path -Force | Out-Null }
  Set-ItemProperty -Path $path -Name $name -Value $value -Type DWord
  return $?
}

function Get-ReforgerFolder {
  $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam').SteamPath
  if (-not $steam) { return $null }
  $steam = $steam.Replace('/', '\')
  $libs = @($steam)
  $vdf = Join-Path $steam 'steamapps\libraryfolders.vdf'
  if (Test-Path $vdf) {
    foreach ($m in [regex]::Matches((Get-Content $vdf -Raw), '"path"\s+"([^"]+)"')) { $libs += $m.Groups[1].Value.Replace('\\', '\') }
  }
  foreach ($lib in ($libs | Select-Object -Unique)) {
    $p = Join-Path $lib 'steamapps\common\Arma Reforger'
    if (Test-Path $p) { return $p }
  }
  return $null
}

function Get-ReforgerDocs {
  # Logs and downloaded mods live here, not in the Steam folder.
  $p = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'My Games\ArmaReforger'
  if (Test-Path $p) { return $p }
  return $null
}

function Get-ActiveAdapters { Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.HardwareInterface } }

function Get-StaticDns($adapter) {
  # Empty means the adapter got its DNS automatically; otherwise it was typed in by hand.
  (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\$($adapter.InterfaceGuid)").NameServer
}

$log = Join-Path ([Environment]::GetFolderPath('Desktop')) 'pc-boost-log.txt'
Start-Transcript -Path $log -Append | Out-Null
Write-Host @'

   ___  ___     ___  ___  ___  ___ _____
  | _ \/ __|___| _ )/ _ \/ _ \/ __|_   _|
  |  _/ (_|___| _ \ (_) | (_) \__ \ | |
  |_|  \___|  |___/\___/ \___/|___/ |_|   space + speed + Reforger queue & join fix
'@ -ForegroundColor Magenta

# --- undo -------------------------------------------------------------------
if ($Undo) {
  Say 'Undo'
  $saved = @{}
  if (Test-Path $DnsBefore) { Import-Csv $DnsBefore | ForEach-Object { $saved[$_.Guid] = $_.Dns } }
  foreach ($a in Get-ActiveAdapters) {
    $old = $saved[$a.InterfaceGuid]
    if ($old) {
      Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses ($old -split '[ ,]' | Where-Object { $_ })
      Ok "DNS on $($a.Name) back to your own servers: $old"
    } else {
      Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ResetServerAddresses
      Ok "DNS back to automatic on $($a.Name)"
    }
  }
  Remove-Item $DnsBefore
  Clear-DnsClientCache
  powercfg /setactive SCHEME_BALANCED | Out-Null
  powercfg /delete $MyPlan | Out-Null
  Ok 'Power plan back to Balanced'
  Get-NetFirewallRule -DisplayName "$RulePrefix*" | Remove-NetFirewallRule
  Ok 'Removed the firewall rules this script added'
  if (Test-Path $Disabled) {
    foreach ($name in Get-Content $Disabled) { Enable-NetFirewallRule -Name $name }
    Remove-Item $Disabled; Ok 'Re-enabled the block rules this script had turned off'
  }
  if (Test-Path $ToastBefore) {
    $old = (Get-Content $ToastBefore -Raw).Trim()
    if ($old -eq 'none') { Remove-ItemProperty -Path $PushKey -Name 'ToastEnabled' }
    else { Set-Dword $PushKey 'ToastEnabled' ([int]$old) | Out-Null }
    Remove-Item $ToastBefore; Ok 'Windows notifications back the way they were'
  }
  if (Test-Path $GpuSet) {
    foreach ($r in Import-Csv $GpuSet) {
      if ($r.Old) { Set-ItemProperty -Path $GpuKey -Name $r.Path -Value $r.Old -Type String }
      else { Remove-ItemProperty -Path $GpuKey -Name $r.Path }
    }
    Remove-Item $GpuSet; Ok 'Graphics card choice for the game back to the Windows default'
  }
  Stop-Transcript | Out-Null
  Write-Host "`nDone. Log: $log" -ForegroundColor Green
  return
}

$before = Get-FreeGB
Say 'Free space before'
$before | Format-Table -AutoSize | Out-String | Write-Host

Say 'Making a restore point first (can take a minute)'
$points = @(Get-ComputerRestorePoint).Count
Checkpoint-Computer -Description 'Before pc-boost' -RestorePointType MODIFY_SETTINGS
if (@(Get-ComputerRestorePoint).Count -gt $points) { Ok 'Restore point created' }
else { Info 'Skipped: System Restore is off, or Windows already made one in the last 24 hours.' }

# --- 1. cleanup ---------------------------------------------------------------
if (-not $SkipCleanup) {
  Say 'What can be cleaned (temp and crash files older than two days, nothing deleted yet)'
  $list = @(Get-CleanList)
  if (-not $list.Count) { Ok 'Already clean' }
  else {
    Show-Table ($list | Select-Object What, Files, MB, Folder)
    $sum = [math]::Round(($list | Measure-Object MB -Sum).Sum)
    $go = $Yes -or ((Read-Host "   Delete these? About $sum MB. Type Y for yes, anything else for no") -match '^\s*y(es)?\s*$')
    if ($go) {
      foreach ($p in $list) {
        $gone = 0; $busy = 0
        foreach ($f in $p.Items) { try { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction Stop; $gone++ } catch { $busy++ } }
        Ok ('{0}: {1} deleted, {2} in use and left alone' -f $p.What, $gone, $busy)
      }
      Delete-DeliveryOptimizationCache -Force
      if ($?) { Ok 'Copies of updates kept for other PCs' }
    } else { Info 'Nothing deleted.' }
  }
  if ($EmptyRecycleBin) {
    if ($Yes -or ((Read-Host '   Empty the Recycle Bin too? This cannot be undone. Type Y for yes') -match '^\s*y(es)?\s*$')) { Clear-RecycleBin -Force; Ok 'Recycle Bin emptied' }
  }

  Say 'Biggest folders in your user profile (you decide what to delete)'
  Show-Table (Get-BigFolders 8)
  Say 'Files over 1 GB in Downloads'
  Get-ChildItem "$env:USERPROFILE\Downloads" -Recurse -Force -File | Where-Object Length -gt 1GB |
    Sort-Object Length -Descending | Select-Object -First 10 @{ n = 'GB'; e = { [math]::Round($_.Length / 1GB, 2) } }, FullName |
    Format-Table -AutoSize | Out-String | Write-Host
}

# --- keep solid-state drives quick ---------------------------------------------
foreach ($d in Get-PhysicalDisk | Where-Object MediaType -eq 'SSD') {
  foreach ($v in $d | Get-Disk | Get-Partition | Where-Object DriveLetter) {
    Optimize-Volume -DriveLetter $v.DriveLetter -ReTrim
    if ($?) { Ok "Told SSD $($v.DriveLetter): which blocks are free (TRIM)" }
  }
}

# --- 2. game tune ----------------------------------------------------------------
if (-not $SkipGameTune) {
  Say 'Tuning Windows for games'
  powercfg /duplicatescheme $Ultimate $MyPlan *> $null          # fails harmlessly if it already exists
  powercfg /changename $MyPlan 'Ultimate Performance (pc-boost)' *> $null
  powercfg /setactive $MyPlan *> $null
  if ($LASTEXITCODE -eq 0) { Ok 'Power plan: Ultimate Performance (keep a laptop plugged in)' }
  else {
    powercfg /setactive SCHEME_MIN *> $null
    if ($LASTEXITCODE -eq 0) { Ok 'Power plan: High Performance' }
    else { Info 'This PC only allows its own power modes. Pick Best performance in Settings > System > Power.' }
  }
  if ((Set-Dword 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' 1) -and
      (Set-Dword 'HKCU:\Software\Microsoft\GameBar' 'AllowAutoGameMode' 1)) { Ok 'Game Mode on' }
  if ((Set-Dword 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'AppCaptureEnabled' 0) -and
      (Set-Dword 'HKCU:\System\GameConfigStore' 'GameDVR_Enabled' 0)) { Ok 'Game Bar background recording off (it costs FPS)' }

  foreach ($p in Get-Process 'ArmaReforgerSteam*') {
    try { $p.PriorityClass = 'High'; Ok 'Arma Reforger is running: set to High priority' }
    catch { Info 'BattlEye did not allow a priority change; that is fine.' }
  }

  Say 'Top memory users right now (close what you do not need while playing)'
  Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 Name, @{ n = 'MB'; e = { [math]::Round($_.WorkingSet64 / 1MB) } } |
    Format-Table -AutoSize | Out-String | Write-Host
}

# --- 3. queue fix ---------------------------------------------------------------
if (-not $SkipQueueFix) {
  Say 'Fixing server queue drops (DNS + firewall)'
  Clear-DnsClientCache; Ok 'DNS cache flushed'
  if (-not (Test-Path $DnsBefore)) {   # remember the original DNS once, so -Undo can restore it
    New-Item $StateDir -ItemType Directory -Force | Out-Null
    Get-ActiveAdapters | ForEach-Object { [pscustomobject]@{ Guid = $_.InterfaceGuid; Dns = Get-StaticDns $_ } } |
      Export-Csv $DnsBefore -NoTypeInformation
  }
  foreach ($a in Get-ActiveAdapters) {
    Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses ('1.1.1.1', '8.8.8.8')
    if ($?) { Ok "DNS on $($a.Name) set to 1.1.1.1 / 8.8.8.8  (undo with -Undo)" }
    if ($a.Name -match 'Wi-?Fi|Wireless|WLAN') { Info 'You are on Wi-Fi: an Ethernet cable is the best fix for queue drops and lag.' }
  }
  $folder = Get-ReforgerFolder
  if ($folder) {
    Ok "Found Arma Reforger: $folder"
    $exes = @(Get-ChildItem $folder -Recurse -Filter *.exe | ForEach-Object FullName)

    # A dismissed Windows Firewall prompt leaves BLOCK rules, and block beats allow.
    $blocks = @(Get-NetFirewallApplicationFilter -All |
      Where-Object { $exes -contains [Environment]::ExpandEnvironmentVariables($_.Program) } |
      Get-NetFirewallRule | Where-Object { $_.Action -eq 'Block' -and $_.Enabled -eq 'True' })
    if ($blocks.Count) {
      New-Item $StateDir -ItemType Directory -Force | Out-Null
      $blocks | ForEach-Object { $_.Name } | Add-Content $Disabled
      $blocks | Disable-NetFirewallRule
      Ok "Turned off $($blocks.Count) firewall rule(s) that were BLOCKING the game (undo with -Undo)"
    }

    Get-NetFirewallRule -DisplayName "$RulePrefix*" | Remove-NetFirewallRule
    foreach ($exe in $exes) {
      $name = Split-Path $exe -Leaf
      New-NetFirewallRule -DisplayName "$RulePrefix - $name in"  -Direction Inbound  -Program $exe -Action Allow -Profile Any | Out-Null
      New-NetFirewallRule -DisplayName "$RulePrefix - $name out" -Direction Outbound -Program $exe -Action Allow -Profile Any | Out-Null
      Ok "Firewall allows $name"
    }
    if (-not $folder.ToUpper().StartsWith($env:SystemDrive.ToUpper())) {
      Info 'The game is not on C:. Some players fixed queue stalls by moving it: Steam > Arma Reforger > Properties > Installed Files > Move.'
    }
  } else { Info 'Arma Reforger not found in your Steam libraries, so the firewall step was skipped.' }
}

# --- 4. join + spawn fix ----------------------------------------------------------
if (-not $SkipJoinFix) {
  Say 'Fixing drops while joining a match and spawning in'
  # Switching away from the game while it waits in a queue can make the join fail when your
  # turn comes (Bohemia bug tracker, T192150). Pop-ups that grab focus do the same thing.
  if (-not (Test-Path $ToastBefore)) {
    New-Item $StateDir -ItemType Directory -Force | Out-Null
    $old = (Get-ItemProperty -Path $PushKey -Name 'ToastEnabled').ToastEnabled
    if ($null -eq $old) { 'none' | Set-Content $ToastBefore } else { "$old" | Set-Content $ToastBefore }
  }
  if (Set-Dword $PushKey 'ToastEnabled' 0) { Ok 'Windows pop-up notifications off, so nothing steals focus mid-join (undo with -Undo)' }

  # Laptops with two graphics cards sometimes start the game on the weak one.
  $folder = Get-ReforgerFolder
  if ($folder) {
    if (-not (Test-Path $GpuKey)) { New-Item $GpuKey -Force | Out-Null }
    $known = @(); if (Test-Path $GpuSet) { $known = @(Import-Csv $GpuSet | ForEach-Object Path) }
    foreach ($exe in Get-ChildItem $folder -Filter 'ArmaReforger*.exe' | ForEach-Object FullName) {
      if ($known -notcontains $exe) {
        New-Item $StateDir -ItemType Directory -Force | Out-Null
        $old = (Get-ItemProperty -Path $GpuKey -Name $exe).$exe
        [pscustomobject]@{ Path = $exe; Old = $old } | Export-Csv $GpuSet -NoTypeInformation -Append
      }
      Set-ItemProperty -Path $GpuKey -Name $exe -Value 'GpuPreference=2;' -Type String
      if ($?) { Ok "$(Split-Path $exe -Leaf) set to use the high-performance graphics card" }
    }
  }

  Say 'Health check: what most often breaks loading into a match'
  $cs = Get-CimInstance Win32_ComputerSystem
  $ram = [math]::Round($cs.TotalPhysicalMemory / 1GB)
  if ($ram -lt 16) { Info "RAM: $ram GB. 16 GB is recommended for Reforger: close Chrome and other big apps before joining." }
  else { Ok "RAM: $ram GB" }
  if (-not $cs.AutomaticManagedPagefile -and -not (Get-CimInstance Win32_PageFileUsage)) {
    Info 'The page file is OFF. Loading a big map can crash without it: Settings > System > About > Advanced system settings > Performance > Advanced > Virtual memory > System managed size.'
  } else { Ok 'Page file is on' }
  if ($folder) {
    $drive = Split-Path $folder -Qualifier
    $free = [math]::Round((Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$drive'").FreeSpace / 1GB, 1)
    if ($free -lt 30) { Info "Only $free GB free on $drive. Server mods download there: keep 30 GB or more free." }
    else { Ok "$free GB free on the game drive" }
  }
  foreach ($g in Get-CimInstance Win32_VideoController) {
    if (-not $g.DriverDate) { continue }
    $age = [int]((Get-Date) - $g.DriverDate).TotalDays
    if ($age -gt 180) { Info "$($g.Name): driver is $age days old. Update it (NVIDIA app or AMD Adrenalin): old drivers crash while loading." }
    else { Ok "$($g.Name): driver is $age days old" }
  }

  $docs = Get-ReforgerDocs
  if ($docs -and (Test-Path (Join-Path $docs 'logs'))) {
    $last = Get-ChildItem (Join-Path $docs 'logs') -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($last) {
      $hits = @(Get-ChildItem $last.FullName -Filter *.log | Select-String -Pattern 'disconnect|kick|timeout|CONNECTION|failed to|crash|out of memory|addon.*(error|fail)' | Select-Object -Last 12)
      if ($hits.Count) {
        Say "What the game logged last time ($($last.Name))"
        foreach ($h in $hits) { $l = $h.Line.Trim(); if ($l.Length -gt 160) { $l = $l.Substring(0, 160) }; Info $l }
        Info 'Send me these lines and I can tell you what broke.'
      } else { Ok "The game's last log has no join errors ($($last.Name))" }
    }
  }

  if ($ResetMods) {
    if (Get-Process 'ArmaReforger*') { Info 'Close the game first, then run with -ResetMods again.' }
    elseif ($docs -and (Test-Path (Join-Path $docs 'addons'))) {
      $bak = 'addons-backup-' + (Get-Date -Format 'yyyyMMdd-HHmm')
      Rename-Item (Join-Path $docs 'addons') $bak
      if ($?) { Ok "Mods moved to $docs\$bak. The game downloads fresh copies when you join. Delete that backup once matches load fine." }
    } else { Info 'No downloaded mods found, nothing to reset.' }
  }

  Say 'While you wait to get in'
  Info 'Do NOT alt-tab during the queue or the loading screen: switching away can drop you back in line.'
  Info 'If you need to switch screens: Settings > Video > Window mode > Borderless. It handles switching more smoothly than Fullscreen.'
  Info 'Pick servers that are not full, and if a modded server keeps hanging, run this again with -ResetMods.'
}

# --- 5. organize Downloads ------------------------------------------------------
if ($OrganizeDownloads) {
  if ($Apply) { Say 'Sorting Downloads into folders' } else { Say 'Preview: how Downloads would be sorted (run again with -Apply to do it)' }
  $map = [ordered]@{
    Images = 'jpg jpeg png gif webp bmp svg heic psd'; Videos = 'mp4 mkv mov avi webm wmv'
    Music = 'mp3 wav flac m4a ogg aac'; Documents = 'pdf doc docx xls xlsx ppt pptx txt csv md rtf odt'
    Archives = 'zip rar 7z tar gz'; Installers = 'exe msi msix appx iso'
    Code = 'py js ts html css json ps1 bat sh ipynb'; Models = 'blend fbx obj glb gltf stl'
  }
  $dl = Join-Path $env:USERPROFILE 'Downloads'
  $moved = 0; $skipped = 0
  foreach ($f in Get-ChildItem $dl -File -Force) {
    $ext = $f.Extension.TrimStart('.').ToLower()
    if ($ext -in @('crdownload', 'part', 'tmp', 'partial', 'ini')) { continue }   # unfinished downloads, desktop.ini
    $dest = 'Other'
    foreach ($k in $map.Keys) { if ($map[$k].Split(' ') -contains $ext) { $dest = $k; break } }
    $dir = Join-Path $dl $dest
    $target = Join-Path $dir $f.Name
    $i = 1
    while (Test-Path $target) { $target = Join-Path $dir ('{0} ({1}){2}' -f $f.BaseName, $i, $f.Extension); $i++ }
    if ($Apply) {
      New-Item $dir -ItemType Directory -Force | Out-Null
      try { Move-Item $f.FullName $target -ErrorAction Stop; $moved++ } catch { $skipped++; continue }
    } else { $moved++ }
    Info ('{0,-11} <- {1}' -f $dest, $f.Name)
  }
  if ($Apply) { Ok "$moved file(s) moved, $skipped in use and left alone" } else { Ok "$moved file(s) would move" }
}

# --- summary -------------------------------------------------------------------
Say 'Free space after'
foreach ($d in Get-FreeGB) {
  $b = $before | Where-Object Drive -eq $d.Drive
  Info ('{0}  {1} GB free  (+{2} GB)' -f $d.Drive, $d.FreeGB, [math]::Round($d.FreeGB - $b.FreeGB, 1))
}
Stop-Transcript | Out-Null
Write-Host "`nDone. Restart the PC once, then launch the game. Log: $log" -ForegroundColor Green
