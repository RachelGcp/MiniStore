#Requires -Version 5.1
<#
.SYNOPSIS
    Prepares this Windows machine to host MiniStore in IIS. Safe to run more than once.
.DESCRIPTION
    Creates one site and one application pool, both named MiniStore, on port 8080,
    in C:\inetpub\MiniStore. Other sites and pools are never changed.
    Run it in Windows PowerShell as administrator:
        powershell -ExecutionPolicy Bypass -File scripts\setup-iis.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$name = 'MiniStore'
$port = 8080
$sitePath = 'C:\inetpub\MiniStore'

# --- 1. Administrator, Windows PowerShell ---
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this script in a PowerShell window opened with "Run as administrator".'
}
if ($PSVersionTable.PSEdition -ne 'Desktop') {
    throw 'Run this script in Windows PowerShell 5.1 (powershell.exe), not PowerShell 7 (pwsh.exe).'
}

# --- 2. IIS features ---
foreach ($feature in 'IIS-WebServerRole', 'IIS-WebServer', 'IIS-ManagementConsole', 'IIS-ManagementScriptingTools') {
    if ((Get-WindowsOptionalFeature -Online -FeatureName $feature).State -eq 'Enabled') {
        Write-Host "Feature already enabled: $feature"
        continue
    }
    Write-Host "Enabling feature: $feature"
    $result = Enable-WindowsOptionalFeature -Online -FeatureName $feature -All -NoRestart
    if ($result.RestartNeeded) {
        throw "Windows must restart to finish enabling $feature. Restart, then run this script again."
    }
}
Import-Module WebAdministration

# --- 3. ASP.NET Core Module V2 and the matching runtime ---
$project = Join-Path $PSScriptRoot '..\backend\MiniStore.Api\MiniStore.Api.csproj'
$framework = ([xml](Get-Content -LiteralPath $project -Raw)).SelectSingleNode('//TargetFramework').InnerText
$dotnetVersion = $framework -replace '^net', ''
$hostingHelp = "Install the .NET $dotnetVersion Hosting Bundle (not the SDK) from " +
    "https://dotnet.microsoft.com/download/dotnet/$dotnetVersion, run iisreset, then run this script again."

if (-not (Get-WebGlobalModule -Name 'AspNetCoreModuleV2')) {
    throw "The ASP.NET Core Module V2 is not registered in IIS. $hostingHelp"
}
$runtimes = Join-Path $env:ProgramFiles 'dotnet\shared\Microsoft.AspNetCore.App'
if (-not (Test-Path -Path (Join-Path $runtimes "$dotnetVersion.*"))) {
    throw "The ASP.NET Core $dotnetVersion runtime is missing. $hostingHelp"
}
Write-Host "ASP.NET Core Module V2 and the .NET $dotnetVersion runtime are installed."

# --- 4. Port check, before anything is created ---
$site = Get-ChildItem IIS:\Sites | Where-Object { $_.Name -eq $name }
$portPattern = ":${port}:"
foreach ($other in (Get-ChildItem IIS:\Sites | Where-Object { $_.Name -ne $name })) {
    if ($other.bindings.Collection | Where-Object { $_.bindingInformation -like "*$portPattern*" }) {
        throw "Port $port is already used by the IIS site '$($other.Name)'. Nothing was changed."
    }
}
$hasBinding = $site -and ($site.bindings.Collection | Where-Object { $_.bindingInformation -like "*$portPattern*" })
if (-not $hasBinding) {
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        throw "Port $port is already used by process $($listener.OwningProcess). Nothing was changed."
    }
}

# --- 5. Folder, application pool, site ---
New-Item -ItemType Directory -Path $sitePath -Force | Out-Null

$poolPath = "IIS:\AppPools\$name"
if (-not (Test-Path $poolPath)) {
    Write-Host "Creating application pool: $name"
    New-WebAppPool -Name $name | Out-Null
}
# An empty runtime version means "No Managed Code".
Set-ItemProperty $poolPath -Name managedRuntimeVersion -Value ''
Set-ItemProperty $poolPath -Name processModel.identityType -Value 'ApplicationPoolIdentity'

if (-not $site) {
    Write-Host "Creating site: $name"
    New-Website -Name $name -Port $port -PhysicalPath $sitePath -ApplicationPool $name | Out-Null
}
else {
    Write-Host "Site already exists: $name"
    Set-ItemProperty "IIS:\Sites\$name" -Name physicalPath -Value $sitePath
    Set-ItemProperty "IIS:\Sites\$name" -Name applicationPool -Value $name
    if (-not $hasBinding) {
        New-WebBinding -Name $name -Protocol http -Port $port
    }
}

# --- 6. Permissions, on the site folder only ---
function Grant-FolderAccess([string]$Rule) {
    # Windows may need a moment before it recognizes the identity of a new pool.
    for ($attempt = 1; $attempt -le 5; $attempt++) {
        icacls.exe $sitePath /grant:r $Rule | Out-Null
        if ($LASTEXITCODE -eq 0) { return }
        Start-Sleep -Seconds 2
    }
    throw "icacls could not grant $Rule on $sitePath"
}
Grant-FolderAccess "IIS AppPool\${name}:(OI)(CI)RX"   # the app: read and execute
Grant-FolderAccess '*S-1-5-20:(OI)(CI)M'              # NETWORK SERVICE, the runner: modify

# --- 7. Start ---
if ((Get-WebAppPoolState -Name $name).Value -ne 'Started') { Start-WebAppPool -Name $name }
if ((Get-WebsiteState -Name $name).Value -ne 'Started') { Start-Website -Name $name }

Write-Host ''
Write-Host "Done. Site '$name' -> $sitePath, http://localhost:$port"
if (-not (Test-Path (Join-Path $sitePath 'web.config'))) {
    Write-Host 'The folder has no application yet, so the site shows an error until the first deployment.'
}
