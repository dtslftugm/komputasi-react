# ======================================================================
# SCRIPT: explore-rustdesk.ps1
# FUNGSI: Mencari ID RustDesk, lokasi file, dan status enkripsi pada mesin lokal
# ======================================================================

$results = [ordered]@{
    "RustDesk Path" = "Not Found"
    "Config Path" = "Not Found"
    "Registry ID" = "Not Found"
    "enc_id (Raw)" = "Not Found"
    "Log ID (Attempt)" = "Not Found"
}

# 1. Cek Lokasi Eksekusi
$paths = @(
    "C:\Program Files\RustDesk\rustdesk.exe",
    "C:\Program Files (x86)\RustDesk\rustdesk.exe",
    "$env:USERPROFILE\Desktop\rustdesk.exe"
)
foreach ($p in $paths) {
    if (Test-Path $p) { $results["RustDesk Path"] = $p; break }
}

# 2. Cek File Konfigurasi
$configPaths = @(
    "$env:APPDATA\RustDesk\config\RustDesk.toml",
    "C:\Windows\ServiceProfiles\LocalService\AppData\Roaming\RustDesk\config\RustDesk.toml"
)
foreach ($cp in $configPaths) {
    if (Test-Path $cp) { 
        $results["Config Path"] = $cp
        $content = Get-Content $cp
        foreach ($line in $content) {
            if ($line -match "enc_id\s*=\s*'([^']*)'") {
                $results["enc_id (Raw)"] = $matches[1]
            }
            if ($line -match "^id\s*=\s*'([^']*)'") {
                $results["Plain ID in Config"] = $matches[1]
            }
        }
        break 
    }
}

# 3. Cek Registry (Common locations)
$regPaths = @(
    "HKLM:\SOFTWARE\RustDesk",
    "HKCU:\SOFTWARE\RustDesk"
)
foreach ($rp in $regPaths) {
    if (Test-Path $rp) {
        $idVal = Get-ItemProperty -Path $rp -Name "id" -ErrorAction SilentlyContinue
        if ($idVal -and $idVal.id) { $results["Registry ID"] = $idVal.id; break }
    }
}

# 4. Scan Log File untuk ID Numerik
$logDir = "$env:APPDATA\RustDesk\log\"
if (Test-Path $logDir) {
    $latestLog = Get-ChildItem -Path $logDir -Filter "rustdesk_*.log" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latestLog) {
        $logContent = Get-Content $latestLog.FullName
        foreach ($line in $logContent) {
            if ($line -match "Successfully connected to .* \((\d{9,10})\)") {
                $results["Log ID (Attempt)"] = $matches[1]
                break
            }
            if ($line -match "id: (\d{9,10})") {
                $results["Log ID (Attempt)"] = $matches[1]
                break
            }
        }
    }
}

# --- OUTPUT RESULTS ---
Write-Host "`n=== RUSTDESK EXPLORATION REPORT ===" -ForegroundColor Cyan
foreach ($item in $results.GetEnumerator()) {
    $k = $item.Key
    $v = $item.Value
    Write-Host "$($k.PadRight(20)): $v" -ForegroundColor Gray
}

if ($results["Log ID (Attempt)"] -ne "Not Found") {
    Write-Host "`n[SUCCESS] Berhasil menemukan ID via Log: $($results["Log ID (Attempt)"])" -ForegroundColor Green
} else {
    Write-Host "`n[WARNING] Gagal menemukan ID dalam bentuk plain text." -ForegroundColor Yellow
}
