param(
  [string]$Account = "paaco-deployer"
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$appRoot = Join-Path $repoRoot "app\paacopay"
$rpcUrl = "https://rpc.testnet.arc.io"
$verifierUrl = "https://testnet.arcscan.app/api?"

$forge = Join-Path $env:USERPROFILE ".foundry\bin\forge.exe"
$cast = Join-Path $env:USERPROFILE ".foundry\bin\cast.exe"
if (-not (Test-Path $forge)) { $forge = "forge" }
if (-not (Test-Path $cast)) { $cast = "cast" }

Write-Host "Checking deployer wallet '$Account' on Arc Testnet..." -ForegroundColor Cyan
$deployer = ""
$keystorePath = Join-Path $env:USERPROFILE ".foundry\keystores\$Account"
if (Test-Path $keystorePath) {
  $ks = Get-Content $keystorePath -Raw | ConvertFrom-Json
  if ($ks.address -and ($ks.address -match '^(0x)?[0-9a-fA-F]{40}$')) {
    $rawAddr = $ks.address -replace '^0x', ''
    $deployer = "0x$rawAddr"
  }
}
if (-not $deployer) {
  $deployer = ((& $cast wallet address --account $Account) | Out-String).Trim()
}
if (-not ($deployer -match '^0x[0-9a-fA-F]{40}$')) {
  Write-Host "Could not read a valid address for keystore '$Account' (got: '$deployer')." -ForegroundColor Red
  exit 1
}
$balanceWei = ((& $cast balance $deployer --rpc-url $rpcUrl) | Out-String).Trim()
Write-Host "Deployer: $deployer"
Write-Host "Balance (native USDC wei): $balanceWei"

if ($balanceWei -eq "0") {
  Write-Host ""
  Write-Host "Your deployer wallet has 0 Arc Testnet USDC." -ForegroundColor Yellow
  Write-Host "Fund this address at https://faucet.circle.com (select Arc Testnet), then re-run this script:" -ForegroundColor Yellow
  Write-Host "  $deployer" -ForegroundColor White
  exit 1
}

Write-Host ""
Write-Host "Deploying & verifying PaacoHandleRegistry, PaacoPayLinks, and PaacoRouter on Arc Testnet..." -ForegroundColor Green

Push-Location $appRoot
try {
  & $forge script contracts/script/DeployPaacoSuite.s.sol:DeployPaacoSuite `
    --rpc-url $rpcUrl `
    --account $Account `
    --sender $deployer `
    --broadcast `
    --verify `
    --verifier blockscout `
    --verifier-url $verifierUrl `
    -vv
} finally {
  Pop-Location
}
