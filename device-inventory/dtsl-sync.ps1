$githubLogicUrl = "https://raw.githubusercontent.com/dtslftugm/dummy/refs/heads/main/scripts/lab-logic.ps1"
$localCachePath = "$env:PUBLIC\Documents\DTSL\lab-logic-cache.ps1"
$ErrorActionPreference = 'SilentlyContinue'

# Enforce TLS 1.2
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# 1. Cek update dari repo GitHub
try {
    Write-Host "Mencoba ambil update dari GitHub..." -ForegroundColor Cyan
    $response = Invoke-WebRequest -Uri $githubLogicUrl -UseBasicParsing -TimeoutSec 5
    if ($response.Content) {
        $response.Content | Set-Content -Path $localCachePath -ErrorAction SilentlyContinue
        Write-Host "Update berhasil diunduh dan disimpan ke cache lokal." -ForegroundColor Green
    }
} catch {
    Write-Host "GitHub tidak terjangkau. Menggunakan cache lokal jika tersedia." -ForegroundColor Yellow
}

# 2. Jalankan logic (dari GitHub atau Cache Lokal)
if (Test-Path $localCachePath) {
    Write-Host "Menjalankan logic inventory dari cache lokal..." -ForegroundColor Gray
    . $localCachePath
} else {
    Write-Host "Gagal: Tidak ada logic di GitHub maupun di cache lokal." -ForegroundColor Red
}
