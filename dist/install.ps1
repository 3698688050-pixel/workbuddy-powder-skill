# powder-equipment-selector - one-line installer for WorkBuddy
#
#   irm https://cdn.jsdelivr.net/gh/3698688050-pixel/workbuddy-powder-skill@v1.1.0/dist/install.ps1 | iex
#
# Works two ways:
#   - piped (irm ... | iex): downloads the zip from the URLs below
#   - local file: uses powder-equipment-selector.zip sitting next to this script
#
# Quit WorkBuddy first. Re-running is safe (idempotent overwrite).

$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch {}

$EXPERT  = 'powder-equipment-selector'
$VERSION = '1.1.0'
$TAG     = 'v1.1.0'
$ZIP_URLS = @(
    "https://cdn.jsdelivr.net/gh/3698688050-pixel/workbuddy-powder-skill@$TAG/dist/$EXPERT.zip",
    "https://raw.githubusercontent.com/3698688050-pixel/workbuddy-powder-skill/$TAG/dist/$EXPERT.zip"
)

Write-Host ""
Write-Host " WorkBuddy expert: Miller / lao-mo  ($EXPERT $VERSION)" -ForegroundColor Cyan
Write-Host " ------------------------------------------------------"

# --- 0. refuse to run while WorkBuddy is open --------------------------------
$busy = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(WorkBuddy|quickwork)$' }
if ($busy) {
    Write-Host " [!] WorkBuddy is running (PID $($busy[0].Id)). Quit it completely, then run this again." -ForegroundColor Yellow
    return
}

# --- 1. config dir -----------------------------------------------------------
$ConfigDir = $env:WORKBUDDY_CONFIG_DIR
if (-not $ConfigDir -or -not (Test-Path -LiteralPath $ConfigDir)) {
    foreach ($cand in @('.workbuddy', '.workbuddy-ai')) {
        $p = Join-Path $env:USERPROFILE $cand
        if (Test-Path -LiteralPath $p) { $ConfigDir = $p; break }
    }
}
if (-not $ConfigDir) {
    Write-Host " [!] No WorkBuddy data dir found. Start WorkBuddy once (so ~/.workbuddy is created), then re-run." -ForegroundColor Red
    return
}
Write-Host " config : $ConfigDir"

# --- 2. locate or download the zip ------------------------------------------
$here = $null
try { if ($MyInvocation.MyCommand.Path) { $here = Split-Path -Parent $MyInvocation.MyCommand.Path } } catch {}
$zip = $null
if ($here -and (Test-Path -LiteralPath (Join-Path $here "$EXPERT.zip"))) {
    $zip = Join-Path $here "$EXPERT.zip"
    Write-Host " source : local $zip"
} else {
    $tmpZip = Join-Path $env:TEMP "$EXPERT-$([guid]::NewGuid().ToString('N')).zip"
    foreach ($u in $ZIP_URLS) {
        try {
            Write-Host " fetch  : $u"
            Invoke-WebRequest -Uri $u -OutFile $tmpZip -UseBasicParsing -TimeoutSec 60 -ErrorAction Stop
            $bytes = [IO.File]::ReadAllBytes($tmpZip)
            if ($bytes.Length -gt 10000 -and $bytes[0] -eq 0x50 -and $bytes[1] -eq 0x4B) { $zip = $tmpZip; break }
            Write-Host " [!] not a zip ($($bytes.Length) bytes), trying next mirror" -ForegroundColor Yellow
        } catch {
            Write-Host " [!] $($_.Exception.Message)" -ForegroundColor DarkGray
        }
    }
    if (-not $zip) {
        Write-Host " [!] Download failed on every mirror. Check network, then retry." -ForegroundColor Red
        return
    }
}
Write-Host (" zip    : {0:N1} KB" -f ((Get-Item -LiteralPath $zip).Length / 1KB))

# --- 3. unpack ---------------------------------------------------------------
$mkt        = Join-Path $ConfigDir 'plugins\marketplaces\my-experts'
$pluginsDir = Join-Path $mkt 'plugins'
$manifest   = Join-Path $mkt '.codebuddy-plugin\marketplace.json'
$known      = Join-Path $ConfigDir 'plugins\known_marketplaces.json'
New-Item -ItemType Directory -Force -Path $pluginsDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $manifest) | Out-Null

$tmp = Join-Path $env:TEMP ("wbext-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
    Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force
    $src = Join-Path $tmp $EXPERT
    if (-not (Test-Path -LiteralPath (Join-Path $src '.codebuddy-plugin\plugin.json'))) {
        throw "Broken package: .codebuddy-plugin/plugin.json missing after unpack"
    }
    $dst = Join-Path $pluginsDir $EXPERT
    if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
    Copy-Item -LiteralPath $src -Destination $dst -Recurse -Force
    Write-Host " [ok]   installed -> $dst" -ForegroundColor Green
} finally {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
    if ($zip -eq $tmpZip -and (Test-Path -LiteralPath $tmpZip)) { Remove-Item -LiteralPath $tmpZip -Force -ErrorAction SilentlyContinue }
}

# --- 4. marketplace.json -----------------------------------------------------
$utf8 = New-Object System.Text.UTF8Encoding($false)
$pj = [IO.File]::ReadAllText((Join-Path $dst '.codebuddy-plugin\plugin.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json
$entry = [pscustomobject]@{
    name        = $pj.name
    source      = "./plugins/$EXPERT"
    description = $pj.description
    version     = $pj.version
}
if (Test-Path -LiteralPath $manifest) {
    $obj = [IO.File]::ReadAllText($manifest, [Text.Encoding]::UTF8) | ConvertFrom-Json
} else {
    $obj = [pscustomobject]@{ name = 'my-experts'; description = 'my-experts marketplace (auto-generated)'; plugins = @() }
}
$obj.plugins = @(@($obj.plugins) | Where-Object { $_ -and $_.name -ne $pj.name }) + $entry
[IO.File]::WriteAllText($manifest, ($obj | ConvertTo-Json -Depth 20), $utf8)
Write-Host " [ok]   registered in marketplace.json" -ForegroundColor Green

# --- 5. known_marketplaces.json ---------------------------------------------
if (Test-Path -LiteralPath $known) {
    $bak = "$known.bak-$EXPERT"
    if (-not (Test-Path -LiteralPath $bak)) { Copy-Item -LiteralPath $known -Destination $bak -Force }
    $k = [IO.File]::ReadAllText($known, [Text.Encoding]::UTF8) | ConvertFrom-Json
    $node = [pscustomobject]@{
        manifestName    = 'my-experts'
        type            = 'directory'
        source          = [pscustomobject]@{ source = 'directory'; path = $mkt }
        installLocation = $mkt
        description     = "Marketplace from $mkt"
        lastUpdated     = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
        autoUpdate      = $false
        isBuiltIn       = $false
    }
    if ($k.PSObject.Properties.Name -contains 'my-experts') { $k.'my-experts' = $node }
    else { $k | Add-Member -NotePropertyName 'my-experts' -NotePropertyValue $node }
    [IO.File]::WriteAllText($known, ($k | ConvertTo-Json -Depth 20), $utf8)
    Write-Host " [ok]   my-experts added to known_marketplaces.json" -ForegroundColor Green
} else {
    Write-Host " [--]   known_marketplaces.json not found; WorkBuddy will scan my-experts on launch" -ForegroundColor DarkGray
}

Write-Host ""
Write-Host " Done. Launch WorkBuddy -> Expert Center -> My Experts -> Miller." -ForegroundColor Cyan
Write-Host " Ask it: Sodium chloride, D50 7 um, 3.5 t/h - which mill?" -ForegroundColor DarkGray
Write-Host ""
