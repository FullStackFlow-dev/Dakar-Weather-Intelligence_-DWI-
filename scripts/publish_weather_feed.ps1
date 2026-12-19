param(
    [Parameter(Mandatory = $true)][string]$PythonExe,
    [Parameter(Mandatory = $true)][string]$GitExe,
    [Parameter(Mandatory = $true)][string]$FeedWorktree
)

$ErrorActionPreference = 'Stop'
$repository = Split-Path -Parent $PSScriptRoot
$logDirectory = Join-Path $env:LOCALAPPDATA 'DWI'
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$logFile = Join-Path $logDirectory 'weather-feed.log'
$previousFeed = $env:DWI_FEED_DIR
$env:DWI_FEED_DIR = $FeedWorktree
$env:GIT_TERMINAL_PROMPT = '0'
$env:GCM_INTERACTIVE = 'Never'
Push-Location $repository
try {
    $changes = & $GitExe -C $FeedWorktree status --porcelain
    if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Le répertoire du flux doit être propre.' }
    & $PythonExe -m scripts.collect_weather_feed
    if ($LASTEXITCODE -ne 0) { throw 'Collecte météo en échec.' }
    & $GitExe -C $FeedWorktree add -- weather.json
    if ($LASTEXITCODE -ne 0) { throw 'Indexation du flux en échec.' }
    & $GitExe -C $FeedWorktree diff --cached --quiet -- weather.json
    if ($LASTEXITCODE -eq 1) {
        & $GitExe -C $FeedWorktree commit -m 'Update public Open-Meteo feed'
        if ($LASTEXITCODE -ne 0) { throw 'Enregistrement du flux en échec.' }
    } elseif ($LASTEXITCODE -ne 0) { throw 'Comparaison du flux en échec.' }
    & $GitExe -C $FeedWorktree push origin HEAD:codex/weather-public-feed
    if ($LASTEXITCODE -ne 0) { throw 'Publication GitHub en échec.' }
    Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) Publication réussie."
} catch {
    Add-Content -LiteralPath $logFile -Value "$(Get-Date -Format o) Échec de publication."
    exit 1
} finally {
    Pop-Location
    $env:DWI_FEED_DIR = $previousFeed
}