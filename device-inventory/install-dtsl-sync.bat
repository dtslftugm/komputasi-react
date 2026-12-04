@echo off
:: --- LOGO & INFO ---
echo ==================================================
echo   DTSL LAB MANAGEMENT - Task Scheduler Installer
echo ==================================================
echo.

:: --- CHECK FOR ADMINISTRATOR RIGHTS ---
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [OK] Hak Administrator terdeteksi.
) else (
    echo [ERROR] Jalankan script ini dengan "Run as Administrator"!
    pause
    exit /b 1
)

:: --- PREPARE DIRECTORY ---
set "TARGET_DIR=C:\Users\Public\Documents\DTSL"
if not exist "%TARGET_DIR%" (
    echo [INFO] Membuat folder %TARGET_DIR%...
    mkdir "%TARGET_DIR%"
)

:: --- INSTALL TASK SCHEDULER ---
:: Nama Task: DTSL-Sync
:: Program: powershell.exe
:: Jadwal: Setiap 1 jam (/sc hourly /mo 1)
:: Hak Akses: Tertinggi (/rl highest)
:: Akun: SYSTEM (/ru SYSTEM) agar jalan meski tidak ada login

echo [INFO] Menghapus task lama jika ada...
schtasks /delete /tn "DTSL_Sync" /f >nul 2>&1
schtasks /delete /tn "DTSL-Sync" /f >nul 2>&1

echo [INFO] Memasang Task Scheduler: DTSL-Sync...
:: Menggunakan PowerShell untuk mendaftarkan task agar mendukung pemicu ganda (Startup + Interval)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$t1 = New-ScheduledTaskTrigger -AtStartup; " ^
    "$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration ([TimeSpan]::FromDays(9999)); " ^
    "$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-WindowStyle Hidden -ExecutionPolicy Bypass -File \"%TARGET_DIR%\dtsl-sync.ps1\"'; " ^
    "$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries; " ^
    "Register-ScheduledTask -TaskName 'DTSL-Sync' -Trigger @($t1, $t2) -Action $action -Settings $settings -User 'SYSTEM' -Force"

if %errorLevel% neq 0 (
    echo [ERROR] Gagal membuat task scheduler.
    pause
    exit /b 1
)

:: --- VERIFICATION ---
if %errorLevel% == 0 (
    echo.
    echo ==================================================
    echo SUCCESS: Task Scheduler berhasil dipasang!
    echo PC ini sekarang sudah terhubung ke sistem monitoring.
    echo (Setting: Berjalan meski laptop menggunakan baterai)
    echo ==================================================
) else (
    echo.
    echo [WARNING] Task terpasang, tapi gagal mengubah setting baterai.
    echo (Script tetap aktif jika tersambung kabel power)
)
schtasks /run /tn "DTSL-Sync"
pause
