$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$engineDir = Join-Path $PSScriptRoot 'engine'
New-Item -ItemType Directory -Force -Path $engineDir | Out-Null
$base = 'https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1'
$assets = @(
  @{ Name = 'stockfish-19-single.js'; Minimum = 10000 },
  @{ Name = 'stockfish-19-single.wasm'; Minimum = 10000000 }
)
foreach ($asset in $assets) {
  $target = Join-Path $engineDir $asset.Name
  if ((Test-Path $target) -and ((Get-Item $target).Length -ge $asset.Minimum)) {
    Write-Host "Already present: $($asset.Name)"
    continue
  }
  $temp = "$target.download"
  if (Test-Path $temp) { Remove-Item $temp -Force }
  $url = "$base/$($asset.Name)"
  Write-Host "Downloading official Stockfish 19 single-threaded asset: $($asset.Name)"
  Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $temp
  if (!(Test-Path $temp) -or (Get-Item $temp).Length -lt $asset.Minimum) {
    if (Test-Path $temp) { Remove-Item $temp -Force }
    throw "Download of $($asset.Name) was incomplete. Check your internet connection and try again."
  }
  Move-Item -Force $temp $target
  Write-Host "Installed: $($asset.Name) ($([math]::Round((Get-Item $target).Length / 1MB, 1)) MB)"
}
Write-Host 'Full Stockfish 19 single-threaded engine is ready.'
