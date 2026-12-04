---
name: gas-backend
description: >
  Arsitektur dan pola backend Google Apps Script untuk lab komputer DTSL.
  Aktif saat menyebut doPost, LockService, submitTextData, approveRequest,
  revokeRequest, claimSoftwareLicenses, JSONP, polling, fire-and-forget,
  GmailApp, MailApp, getEmailsByRole, atau debugging timeout GAS.
---

# Arsitektur Backend GAS — DTSL Lab Komputer

## File Utama
- `API.gs` → doPost routing, submitTextData, semua API endpoint
- `Admin.gs` → dashboard, approveRequest, revokeRequest,
  claimSoftwareLicenses, releaseSoftwareLicenses, getPendingRequests
- `Config.gs` → getConfig dengan cache in-memory (sudah diimplementasi)

## Keputusan Teknis yang Sudah Final (Jangan Diubah)

### LockService
- Lock HANYA untuk operasi TULIS ke sheet
- Operasi read, validasi, kalkulasi, email → di LUAR scope lock
- Selalu gunakan `try/finally` agar lock pasti dilepas
- Re-read data setelah lock didapat sebelum modify (anti race-condition)
- `SpreadsheetApp.flush()` di dalam lock sebelum `releaseLock()`

```javascript
// ✅ Pattern yang benar
function submitTextData(...) {
  // Semua ini di LUAR lock:
  const parsed = parseInput(e);
  const validated = validateData(parsed);

  // Lock hanya untuk tulis:
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const freshData = sheet.getDataRange().getValues(); // re-read
    appendToSheet(validated);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // Email di LUAR lock:
  try {
    sendNotificationEmails(validated);
  } catch (emailErr) {
    console.error('Email error (non-blocking):', emailErr);
  }
}
```

### Email Non-Blocking
- Bungkus `MailApp.sendEmail()` / `GmailApp.sendEmail()` dalam `try-catch`
  terpisah setelah `SpreadsheetApp.flush()`
- Error email tidak boleh memblokir response ke frontend
- Alternatif: `ScriptApp.newTrigger().timeBased().after(1000).create()`
  untuk email di trigger terpisah

### getEmailsByRole()
- WAJIB digunakan untuk semua notifikasi internal
- DILARANG hardcode email di kode
- `getEmailsByRole('biro')`, `getEmailsByRole('keuangan')`,
  `getEmailsByRole('admin server')`, `getEmailsByRole('admin')`
- Sumber: sheet `Users`, kolom `Role`, hanya akun aktif

### Batch Read
- Selalu `sheet.getRange(...).getValues()` — satu call untuk semua data
- DILARANG `getValue()` per baris dalam loop

## Pola JSONP + Fire-and-Verify (Anti Timeout)

Karakteristik waktu eksekusi GAS:
- Cold start: 5–20 detik
- LockService.waitLock: 0–15 detik
- Tulis ke Sheets: 1–3 detik
- Email: 3–8 detik
- **Total kemungkinan: 9–46 detik**

### Alur Fire-and-Verify
```
User Submit
  ├─ JSONP timeout = 35 detik (bukan 20)
  ├─ Berhasil < 35s → showSuccessModal ✅
  └─ TIMEOUT
       └─ pollVerifySubmission()
            [6x polling, interval 4 detik, delay awal 5 detik]
            ├─ Data DITEMUKAN → showSuccessModal ✅
            └─ Tidak ditemukan setelah 6x
                 └─ fireAndForgetSubmit() (POST no-cors)
                      └─ showSuccessModal + pesan ⚠️ "cek email"
```

### Verifikasi via Composite Key (tanpa kolom tambahan)
- Key: `NIM` (atau `Email`) + window `Timestamp`
- `windowStart = submissionStartTime - 2 menit`
- `windowEnd = submissionStartTime + 10 menit`
- Cek di 20 baris terakhir sheet

### submissionStartTime — Wajib Lokal per Percobaan
```javascript
// ✅ BENAR — fresh setiap percobaan termasuk retry
function attemptSubmission() {
  var submissionStartTime = new Date().toISOString();
  // ... kirim request ...
  // Jika timeout: pollVerifySubmission(formData, submissionStartTime, cb)
}

// ❌ SALAH — timestamp stale saat user retry berjam-jam kemudian
var submissionStartTime = new Date().toISOString(); // di outer scope
```

## Konfigurasi Optimal GAS + JSONP

| Parameter | Nilai |
|-----------|-------|
| Timeout JSONP di browser | 35 detik |
| `LockService.waitLock()` | 15 detik |
| Polling attempts | 6x @ 4 detik + delay awal 5 detik |
| Window verifikasi | -2 menit / +10 menit dari submissionStartTime |
| Email | Async / try-catch setelah flush() |
| Gemini audit | Trigger terpisah (bisa >30 detik) |

## Manajemen Lisensi Hardware-Locked

- `claimSoftwareLicenses()` dan `releaseSoftwareLicenses()`:
  sudah dilindungi lock tipis + re-read + try/finally + flush()
- User pilih >1 software hardware-locked sekaligus → frontend TOLAK
- Unit penuh → tampilkan opsi: Daftar ANTREAN atau Pilih Software/Ruangan Lain
