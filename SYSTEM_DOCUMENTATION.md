# Dokumentasi Sistem — Layanan Komputasi DTSL FT UGM

> Versi dokumen: 1.0 · Dibuat: 2026-08-31 · Basis kode: `STABLE 20.0`
>
> Dokumen ini melengkapi [`RULES.md`](RULES.md) (aturan pengembangan) dan
> [`system_features_summary.md`](system_features_summary.md) (rangkuman fitur untuk non-teknis).
> Fokus dokumen ini: **alur logic backend**, **referensi API**, dan **potensi bug**.

---

## Daftar Isi

1. [Arsitektur & Komponen](#1-arsitektur--komponen)
2. [Struktur File & Tanggung Jawab](#2-struktur-file--tanggung-jawab)
3. [Model Data (Google Sheets sebagai Database)](#3-model-data-google-sheets-sebagai-database)
4. [Konfigurasi (sheet `Config`)](#4-konfigurasi-sheet-config)
5. [Routing & Konvensi Request/Response](#5-routing--konvensi-requestresponse)
6. [Alur Logic Sistem](#6-alur-logic-sistem)
   - 6.1 [Pemuatan data awal (form mahasiswa)](#61-pemuatan-data-awal-form-mahasiswa)
   - 6.2 [Submit permohonan — pola Fire-and-Verify](#62-submit-permohonan--pola-fire-and-verify)
   - 6.3 [Penentuan `Request_Type`](#63-penentuan-request_type)
   - 6.4 [Perpanjangan (Renewal)](#64-perpanjangan-renewal)
   - 6.5 [Antrean (ANTREAN)](#65-antrean-antrean)
   - 6.6 [Software hardware-locked (`Installed_On`)](#66-software-hardware-locked-installed_on)
   - 6.7 [Kuota lisensi (`InUse` / `Quota`)](#67-kuota-lisensi-inuse--quota)
   - 6.8 [Approve permohonan](#68-approve-permohonan)
   - 6.9 [Reject permohonan](#69-reject-permohonan)
   - 6.10 [Revoke & pembersihan lisensi 2 fase](#610-revoke--pembersihan-lisensi-2-fase)
   - 6.11 [Retensi data & `Cleanup_Date` (Grace Period)](#611-retensi-data--cleanup_date-grace-period)
   - 6.12 [Maintenance komputer & `Maintenance_Log`](#612-maintenance-komputer--maintenance_log)
   - 6.13 [Alur Mitra (decoupled workflow + magic link)](#613-alur-mitra-decoupled-workflow--magic-link)
   - 6.14 [Audit dokumen Gemini AI](#614-audit-dokumen-gemini-ai)
   - 6.15 [Agenda / Event-Based Enrolment](#615-agenda--event-based-enrolment)
   - 6.16 [Autentikasi admin](#616-autentikasi-admin)
   - 6.17 [Trigger terjadwal (cron harian)](#617-trigger-terjadwal-cron-harian)
7. [Referensi API](#7-referensi-api)
8. [Potensi Bug & Temuan](#8-potensi-bug--temuan)
9. [device-inventory (tidak diimplementasikan)](#9-device-inventory-tidak-diimplementasikan)

---

## 1. Arsitektur & Komponen

```
┌────────────────────────┐        HTTPS GET (?path=...)         ┌───────────────────────────┐
│  Frontend (GitHub Pages)│ ───────────────────────────────────▶ │  Google Apps Script       │
│  dtslftugm.github.io/   │ ◀───────────  JSON  ─────────────── │  Web App (doGet/doPost)   │
│  komputasi/             │        POST no-cors (fire&forget)    │  executeAs: USER_DEPLOYING │
│  - index.html (form)    │                                     │  access: ANYONE_ANONYMOUS  │
│  - admin.html (dashboard)│                                    └────────────┬──────────────┘
│  - reports.html         │                                                 │ SpreadsheetApp / DriveApp / GmailApp
│  - maintenance.html     │                                                 ▼
│  - quisioner.html       │                                     ┌───────────────────────────┐
│  - upload-bukti.html    │                                     │  Google Spreadsheet       │
└────────────────────────┘                                     │  ID 1nXsKLnQ2Z4a...        │
                                                                │  (Response, Mitra, Komputer│
   Gemini API  ◀── UrlFetchApp ──  GAS                          │   SW-List, Users, Config,   │
   (generativelanguage.googleapis.com)                          │   Agenda, Maintenance_Log…) │
                                                                └───────────────────────────┘
```

| Lapisan | Teknologi | Lokasi |
|---|---|---|
| **Backend / API** | Google Apps Script (V8), standalone script `1OwploaytgHpzv8iI8JiXb-9LL_25EO20Ji9JhPIHcapCMQLPo2Fv9CHZ` | file `*.gs` di root repo |
| **Database** | Google Spreadsheet `1nXsKLnQ2Z4aSnQVLrax-dCM34MEx9EMOD1qwoUjaKQs` | — |
| **Frontend** | HTML + Bootstrap + jQuery/Select2 + vanilla JS (ES5) | folder `frontend/`, di-hosting GitHub Pages |
| **Penyimpanan berkas** | Google Drive (folder `UPLOAD_FOLDER_ID`, plus folder auto-create untuk Mitra) | — |
| **Email** | `GmailApp` / `MailApp` | — |
| **AI Auditor** | Gemini (`gemini-flash-latest`) via REST | `GeminiAuditor.gs` |
| **device-inventory** | GAS terpisah + Node gateway + PowerShell agent | folder `device-inventory/` — **tidak dipakai** |

- **Zona waktu**: `appsscript.json` → `Asia/Bangkok` (UTC+7, sama dengan WIB, tanpa DST).
- **Runtime**: V8, `exceptionLogging: STACKDRIVER`.
- **Deploy**: Web App. `clasp` dipakai untuk push kode (`.clasp.json`). `.claspignore` hanya mengunggah `*.gs`, `*.html`, `appsscript.json` — folder `frontend/` & `device-inventory/` **tidak** ikut ke project GAS.
- Frontend `frontend/js/config.js` menyimpan `API_URL` (URL Web App `/exec`) secara publik.

---

## 2. Struktur File & Tanggung Jawab

| File | Isi utama |
|---|---|
| **`Config.gs`** | `SPREADSHEET_ID`, `getSS()` (lazy + cache), `getConfig()` (cache seluruh sheet Config), `getSheet()`, dropdown helper (`getDropdownOptions`, `getDropdownDosen`), `getSoftwareRules()`, `getDetailedSoftwareList()`, `getSoftwareLinkMap()`, `getWebAppUrl()`, `getSessionDuration()` |
| **`Utils.gs`** | `generateRequestId()`, `generateAnydeskPassword()`, `getSemester()`, `parseDateSheet()` (parser tanggal multi-format), `formatDateIndo()`/`formatDate()`/`formatDateFullIndo()`, `writeLog()`, `isSameDay()`, `normalizeSheetDates()`, `include()` |
| **`API.gs`** | Router `doGet(e)` / `doPost(e)`, `createJSONResponse()`, seluruh wrapper `api*`, `submitTextData()` (inti submit), `uploadFileAndUpdateRow()`, seluruh routine email (`sendNotificationEmails`, `sendApprovalEmail`, `sendRejectionEmail`, versi Mitra), `getRenewalData()`, auth (`processLogin`/`checkAuth`/`logout`), fungsi workflow Mitra (`apiGetMitraRequestInfo`, `apiSubmitBuktiBayar`, `apiKonfirmasiBayarValid`, `apiUpdateMitraSuratKadep`, `apiUpdateMitraInvoice`), `getEmailsByRole()` |
| **`Admin.gs`** | Logika ketersediaan & restriksi software (`checkSoftwareRestrictions`, `isLabOnlySoftware`), `getAvailableComputers()`, `isComputerActuallyAvailable()`, `getComputerDetails()`, `approveRequest()`, `rejectRequest()`, `revokeRequest()`, `releaseComputer()`, `claimSoftwareLicenses()`/`releaseSoftwareLicenses()`/`checkLicenseQuotas()`, `completeLicenseCleanup()`, `getPendingRequests()` (data dashboard + statistik), `getReportingFilters()`/`getStatisticsData()`, `getMaintenanceList()`/`completeMaintenance()`/`logMaintenanceActivity()`, `getActiveSoftwareUsers()`, agenda (`getAgendas`/`simpanAgenda`/`hapusAgenda`/`cekKonflikAgenda`/`siarkanPengingatAgenda`), metadata & maintenance mobile |
| **`Trigger.gs`** | `sendExpirationReminders()`, `autoRevokeExpired()`, `autoCheckSoftwareLicenses()` + `getExpiringLicenses()` + `sendAdminSoftwareAlertToAll()`, `checkDelayedCleanupTasks()`, `getExpiredUsage()`, `createDailyTriggers()`, `setupHourlyGeminiTrigger()` |
| **`GeminiAuditor.gs`** | `auditAllPending()`, `processRowWithGemini()`, `callGemini15Flash()`, `updateGeminiCell()`, `extractFileIdFromUrl()`, `apiCheckAuditResult()`, `debugListModels()` |
| **`frontend/js/api-client.js`** | `APIClient` — pemetaan nama fungsi → `path`, `run()` (deteksi GAS vs eksternal), `jsonpRequest()` (fetch GET dengan antrean serial + timeout 35 dtk), wrapper endpoint |
| **`frontend/js/app.js`** | Logika form mahasiswa: dropdown, restriksi, kalender, deteksi returning-user, pola Fire-and-Verify, konfirmasi pembulatan Mitra |
| **`frontend/js/admin.js`** | Dashboard admin: login, tabel permohonan, modal proses/approve/reject/revoke, agenda, banner lisensi kadaluarsa |
| **`frontend/js/reports.js`, `maintenance.js`, `quisioner.js`, `ui-helper.js`** | Halaman laporan publik, form maintenance mobile, kuisioner, helper UI |

> **Kebijakan (RULES.md §12):** dilarang membuat file `.gs` baru — semua fungsi baru masuk ke file yang sudah ada.

---

## 3. Model Data (Google Sheets sebagai Database)

Semua akses kolom **case-insensitive + trim**, tapi **spasi vs underscore harus tepat** (RULES.md §1). Pola umum: baca `getDataRange().getValues()`, baris 0 = header, map `header→index`.

### 3.1 Sheet `Response` (permohonan internal: mahasiswa & staf)

Header resmi & berurutan — lihat [`RULES.md` §6](RULES.md) untuk tabel lengkap 38 kolom. Ringkasan kolom kunci:

| Kolom | Peran dalam logic |
|---|---|
| `Timestamp` | dibuat oleh `submitTextData`; dipakai window verifikasi Fire-and-Verify |
| `Email Address`, `Email UGM` | tujuan email; keduanya digabung (dedup) untuk notifikasi |
| `NIM` | identitas utama returning-user; normalisasi `replace(/\s/g,'').toUpperCase()` |
| `Topik / Judul` | dibandingkan Gemini vs dokumen; normalisasi `trim().toLowerCase().substring(0,100)` |
| `Software` | daftar dipisah koma; dipetakan ke `SW-List` |
| `Request_ID` | **identitas utama** (`REQ-YYYYMMDD-NNNN`). Untuk renewal, ID **dipakai ulang** (satu ID bisa muncul di banyak baris) |
| `Request_Type` | `Cloud License` / `Borrow License` / `Akses Lisensi Server` / `Komputer` / `Lisensi + Komputer` |
| `Needs_Computer` | boolean |
| `Preferred_Computer` | pilihan user (atau `ANTREAN`) — juga dipakai untuk "reservasi" saat pending |
| `Status` | `Pending - [Tahap]` / `ANTREAN` (uppercase!) / `Granted` / `Rejected` / `Revoked` / `Expired` / `Renewed` |
| `Approval_Date`, `Assigned_Computer` | diisi saat approve |
| `Expiration_Date` | kadaluarsa lisensi software |
| `Seat_Expiration` | kadaluarsa hak pakai unit fisik (hanya jika ada komputer) |
| `Extension_Count` | jumlah perpanjangan |
| `Activation_Key` | key Borrow License |
| `Cleanup_Date` | `Expiration_Date + Grace_Period` (default 60 hari); pemicu pembersihan profil Windows |
| `Progres Sebelumnya`, `Target Selanjutnya`, `Kendala` | jurnal perpanjangan |
| `Gemini` | JSON hasil audit AI + warna sel |
| `Admin_Notes` | ditampilkan di email; juga menyimpan **tag anti-duplikat** email reminder (`[REMINDER_SENT_H3]`, `[CLEANUP_WARNING_SENT]`, …) |

### 3.2 Sheet `Mitra` (permohonan eksternal / pihak ketiga)

Dibuat otomatis oleh `submitTextData` bila belum ada. Header (dari kode):

```
Timestamp, Email Address, Nama, NIK / NPWP, Asal Institusi, Alamat Institusi, Phone,
Jangka Waktu, Software, Surat Keterangan, Identitas KTP / NPWP, Surat Persetujuan Kadep,
Invoice, Bukti Pembayaran, Needs_Computer, Computer_Room_Preference, Preferred_Computer,
Status, Request_ID, Admin_Notes, Approval_Date, Assigned_Computer, Expiration_Date,
Activation_Key, Cleanup_Date
```

Nilai `Status` khusus Mitra: `Pending - Izin` → `Pending - Invoice` → `Pending - Payment` → `Pending - Approval` → `Pending - Aktivasi` → `Granted` (lihat §6.13).

### 3.3 Sheet `Komputer`

| Kolom | Keterangan |
|---|---|
| Kolom **A** = `Kode_Aset` | dipakai `apiGetUnitByAssetCode` (scan QR) |
| `Nama_Komputer` | identitas unit (hostname) |
| `Lokasi` | `Ruang Penelitian` / `Ruang Komputer 1` / `Ruang Komputer 2` |
| `Kategori` | hanya `Laboratorium` yang ditawarkan ke user |
| `Status` | `Available` / `In Use` / `In Maintenance` / `Pending Repair` |
| `Software_Installed` | informasional (source of truth hardware-lock = `SW-List.Installed_On`) |
| `Nama_Pengguna`, `User_Email`, `Request_ID` | okupan saat ini (diisi approve, dibersihkan `completeMaintenance`) |
| `Expiration_Date` | = `Seat_Expiration` permohonan (untuk rotasi) |
| `ANYDESK_ID`, `ANYDESK_PASSWORD`, `IP_ADDR` | kredensial remote (hanya relevan Ruang Penelitian) |
| `Notes` | penanda `[NOTE]` / `[ISSUE]` / `[MANUAL]` untuk eskalasi status |
| `Last_Maintenance_Date` | dicatat saat `completeMaintenance` |

### 3.4 Sheet `SW-List`

| Kolom | Keterangan |
|---|---|
| `Product` | nama software (key) |
| `Vendor` | `CSI`, `PTV`, `Bentley`, … — `CSI`/`PTV` dianggap **auto-release** (tak butuh cleanup manual) |
| `InUse` | konter lisensi terpakai (di-`+1` saat approve, `-1` saat release/cleanup) |
| `Quota` | kapasitas maksimum; kosong = tak terbatas (`-1`) |
| `Expired_Date` | masa kontrak vendor; software kadaluarsa disembunyikan dari form |
| `Rules` | dipisah koma, contoh: `Cloud License, Borrow License, Akses Lisensi Server, Ruang Penelitian` |
| `Installed_On` | comma-separated hostname → **hardware-locked** bila terisi |
| `Manual_Guide_Link`, `Vendor_Download_Link` | disematkan di email approval |

### 3.5 Sheet lain

| Sheet | Kolom / isi |
|---|---|
| `Users` | `Email`, `Password` (**plaintext**), `Nama`, `Role`, `Status` (`Aktif`/`Nonaktif`). Role: `admin` (admin komputasi), `admin server`, `biro`, `keuangan`, `pengadaan` |
| `Config` | `Key`, `Value` (lihat §4) |
| `Dosen` | `Inisial`, `Nama`, `Status` (`AKTIF`) |
| `Prodi`, `Universitas`, `Akses` | kolom A = daftar opsi dropdown |
| `Agenda` | `Ruangan`, `Nama Kegiatan`, `Waktu Mulai`, `Waktu Selesai`, `Deskripsi`, `Kode Peserta` |
| `Maintenance_Log` | `Timestamp`, `Computer_Name`, `Maintenance_Type`, `Tasks_Completed`, `Storage_Status`, `Issues_Found`, `Resolution`, `Status`, `Notes` |
| `Logs` | `Timestamp`, `Email`, `Action`, `Details` (via `writeLog`) |
| `Quisioner_Responses` | dibuat otomatis: `Timestamp, RequestID, Komputer, Fasilitas, Kebersihan, Administrasi, Software, Web Portal, Saran` |

---

## 4. Konfigurasi (sheet `Config`)

`getConfig(key, default)` membaca **seluruh** sheet Config sekali lalu meng-cache di variabel modul `_configCache` (per-eksekusi).

| Key | Fungsi | Default di kode |
|---|---|---|
| `LOGO_BASE64`, `QR_BASE64`, `LOGO_URL`, `QR_URL` | branding form | `''` |
| `ADMIN_EMAIL` | penerima notifikasi admin + `replyTo` email | — |
| `UPLOAD_FOLDER_ID` | folder Drive untuk `Surat Keterangan` | wajib (error bila kosong) |
| `GEMINI_API_KEY` | API key auditor | — |
| `SESSION_DURATION` | durasi sesi admin (menit) → `getSessionDuration()` = menit×60 detik | — (jika kosong → `NaN`, lihat Bug B14) |
| `DURATION_REGULAR` | durasi lisensi standar (hari) | `30` |
| `SEAT_EXPIRATION` | durasi seat Ruang Penelitian (hari) | `14` |
| `Grace_Period` | masa retensi data setelah expired (hari) | `60` |
| `LICENSE_REMINDER_DAYS` | ambang alert lisensi vendor | `30` |
| `DOSEN_ALLOWLIST_RULES` | baris allowlist statis untuk `getActiveSoftwareUsers` | `''` |
| `FRONTEND_URL` / `WEB_APP_URL` | dipakai `getWebAppUrl()` (prioritas: FRONTEND_URL → WEB_APP_URL → `ScriptApp.getService().getUrl()`) | — |

---

## 5. Routing & Konvensi Request/Response

### 5.1 `doGet(e)`

1. Bila `e.parameter.path` termasuk salah satu route → dispatch ke `api*` yang sesuai, bungkus `createJSONResponse`.
   - `path=konfirmasi-bayar-valid` → **return HTML** (bukan JSON) — magic link keuangan.
   - Selain itu → JSON / JSONP.
2. Bila tak ada `path` tapi ada `page` (`admin`, `reports`) atau `renewal_id` → kirim **halaman HTML redirect** ke GitHub Pages (kompatibilitas URL lama; ada QR code lama menuju `/exec`).
3. Default → redirect ke `https://dtslftugm.github.io/komputasi/`.

### 5.2 `doPost(e)`

- Body = JSON (`e.postData.contents`), field `path` menentukan handler.
- Dipakai untuk `upload-file` dan (via `mode: 'no-cors'`) fallback fire-and-forget.
- Response opaque di sisi browser saat `no-cors` (frontend menganggap sukses).

### 5.3 Format response

```jsonc
// Sukses (mayoritas)
{ "success": true, "data": { ... } }
// Beberapa endpoint mengembalikan object mentah (getPendingRequests, getStatisticsData, getMaintenanceList, …)
{ "success": true, "data": [...], "stats": {...} }
// Gagal
{ "success": false, "message": "<pesan / err.toString()>" }
```

- `createJSONResponse(data, e)`: jika ada `e.parameter.callback` → `ContentService` JavaScript (`callback(json)`), selain itu `application/json`.
- Frontend `api-client.js` menganggap gagal bila `response.success !== true` → `reject(new Error(message))`.
- Timeout browser: **35 detik** (`AbortController`). Request di-serialize (antrean `requestQueue`).

### 5.4 Konvensi truthiness JSONP

Karena parameter GET selalu string, kode memeriksa `x === true || x === 'true'` (contoh `needsComputer`, `isRenewal`).

---

## 6. Alur Logic Sistem

### 6.1 Pemuatan data awal (form mahasiswa)

`apiGetInitialData` → `getInitialData(renewalId)`:

1. Jika ada `renewal_id` → `getRenewalData()` untuk pre-fill.
2. **Deteksi antrean aktif** (`hasActiveQueue`): scan 50 baris terakhir `Response`, `true` jika ada `Status === 'ANTREAN'`.
3. **Deteksi returning-user**: bangun `historicalNims`, `historicalTopics` (NIM→judul terakhir), `historicalComputerMap` (NIM→unit yang masih dalam retensi berdasarkan `Cleanup_Date >= hari ini`).
4. Kembalikan juga: `agendas`, `softwareList` (`getDetailedSoftwareList` dengan quota & `installedOn`), `prodiList`, `universitasList`, `dosenListDetailed`, `aksesList`, `softwareRules`, plus `logo`/`qr`/`logoUrl`/`qrUrl`.

`getDetailedSoftwareList()`:
- Skip software yang `Expired_Date < hari ini`.
- `isAvailable = Quota > InUse`; `quotaInfo = "(InUse/Quota)"`.
- Untuk renewal: kurangi 1 dari `InUse` software yang sedang dipakai (exempt).
- Hardware-locked: bila semua unit di `Installed_On` sedang tidak `Available` → `hardwareOccupied = true`, `isAvailable` dipaksa `true` (agar bisa lanjut ke ANTREAN), `quotaInfo = "(Unit PC Sedang Dipakai)"`.

### 6.2 Submit permohonan — pola Fire-and-Verify

Masalah inheren: GAS via GET/JSONP sering **timeout palsu** (cold start 5–20 dtk + lock + email = bisa 9–46 dtk) padahal data sudah tersimpan. Solusi (RULES.md §8, implementasi di `app.js`):

```
User klik Submit
  └─ collectFormData() → validateFormData()
  └─ (Mitra & durasi bukan kelipatan 30 hari → modal konfirmasi pembulatan billing)
  └─ attemptSubmission():
       submissionStartTime = new Date().toISOString()   ← DIBUAT ULANG tiap percobaan
       api.submitRequest(formData)   (GET ?path=submit-request, timeout 35s)
        ├─ sukses  → proceedWithFiles(requestId) → upload berkas → showSuccessModal → pollGeminiAudit
        └─ TIMEOUT → pollVerifySubmission(): 6× polling @ 4s (delay awal 5s)
                       memakai apiVerifySubmission(nim/email + submissionStartTime)
             ├─ found     → proceedWithFiles(serverRequestId)
             └─ not found → fireAndForgetSubmit(): POST no-cors submit-request + upload-file,
                            tampilkan modal "cek email dalam 1-2 menit"
```

`submitTextData(reg, emailAddress)` (inti backend):

1. Pilih sheet: `Response`, atau `Mitra` bila `reg.keperluanPenggunaan === 'Mitra'` (auto-create + header bila perlu).
2. Non-renewal & non-Mitra → `checkLicenseQuotas(reg.software)` (tolak bila kadaluarsa / kuota habis).
3. Renewal tanpa `preferredComputer` → ambil dari `getRenewalData(previousRequestId)`.
4. Non-renewal + `preferredComputer` (≠ `ANTREAN`) → `isComputerActuallyAvailable()` (tolak bila baru dipesan orang lain).
5. `requestId` = `previousRequestId` (renewal) atau `generateRequestId()`.
6. Hitung `Request_Type` (lihat §6.3).
7. `Status`: `reg.status` → (`ANTREAN` bila `preferredComputer === 'ANTREAN'`) → `Pending - Izin` bila `reg.requestType === 'Mitra'` **(lihat Bug B1)** → else `Pending - Approval`. Normalisasi `antrean` → `ANTREAN` uppercase.
8. Di dalam **`LockService.getScriptLock()` (15 dtk)**:
   - Renewal → tandai baris lama `Status = 'Renewed'` (cari dari bawah, yang belum `Renewed`).
   - Batalkan `Cleanup_Date` lama pada baris email+komputer yang sama (user kembali memakai unit itu).
   - `appendRow(newRow)`, set format tanggal `dd-MMM-yyyy` untuk kolom Mulai/Akhir, `SpreadsheetApp.flush()`.
9. Kirim email **non-blocking** hanya bila `reg.linkSurat` sudah ada (metode paste link). Bila metode upload → email dikirim nanti oleh `uploadFileAndUpdateRow`.
10. Return `{ success, rowIndex, sheetName, requestId, needsComputer, requestType }`.

`uploadFileAndUpdateRow()`:
- Decode base64 (buang prefix `data:...;base64,`), `folder.createFile()` di `UPLOAD_FOLDER_ID`.
- Cari baris target: percaya `rowIndex` bila `Request_ID` cocok, jika tidak scan dari bawah ke atas.
- Tulis URL ke kolom target (`Surat Keterangan` / `Identitas KTP / NPWP`).
- Bila target = `Surat Keterangan` / `Surat Permohonan` → `sendNotificationEmails()`.
- `apiUploadFile` (POST) juga langsung memanggil `processRowWithGemini()` bila target `Surat Keterangan` di sheet `Response`.

**Email yang dikirim `sendNotificationEmails`** (deteksi Mitra via ada kolom `asal institusi`/`nik / npwp`):
- Mahasiswa: email konfirmasi ke user + email `[NEW]`/`[RENEWAL]` ke `ADMIN_EMAIL`.
- Mitra: `sendEmailToMitra` + `sendAdminMitraNotification` + email ke semua `role = biro`.

### 6.3 Penentuan `Request_Type`

Di `submitTextData`, `matchedRules` = union rules dari `SW-List` untuk tiap software terpilih (partial match: rule-key adalah substring dari nama pilihan — cek case-insensitive).

| Kondisi | `Request_Type` |
|---|---|
| `needsComputer === true` & ada software | `Lisensi + Komputer` |
| `needsComputer === true` & tanpa software | `Komputer` |
| tanpa komputer, rules mengandung `borrow license` | `Borrow License` |
| tanpa komputer, rules mengandung `akses lisensi server` | `Akses Lisensi Server` |
| tanpa komputer, rules mengandung `cloud license` | `Cloud License` |
| fallback | `Cloud License` |

`checkSoftwareRestrictions(softwareList)` (dipakai frontend & endpoint `check-restrictions`):
- `requiresLab` = software tanpa Cloud/Server/Borrow → **wajib** komputer lab.
- `requiresNetwork` = tanpa Cloud/Borrow tapi ada Server → boleh laptop tapi harus di jaringan internal.
- `needsBorrowKey` = ada `borrow license`.
- `allowedRooms` = irisan ruang fisik yang disebut di rules (bila ada), else semua 3 ruang.

### 6.4 Perpanjangan (Renewal)

- Frontend menerima link `...github.io/komputasi/?renewal_id=REQ-...` (dari email reminder).
- `getRenewalData(requestId)`: cari baris **paling akhir** dengan ID tsb (apa pun statusnya), pre-fill semua field, hitung `renewalCount` (jumlah baris berstatus `granted`/`renewed`/`expired`), sertakan `previousExpirationDate`, `isComputerOccupied`, `assignedComputerLocation`, `currentOccupantRequestId`.
- Submit renewal → `submitTextData` **memakai ulang** `Request_ID`, menandai baris lama `Renewed`, meng-append baris baru berstatus `Pending - Approval`.
- Saat approve renewal (`approveRequest` mendeteksi `isRenewal` bila ada baris lain ID sama berstatus `granted`/`renewed`):
  - `Expiration_Date` dihitung **menyambung** dari `Expiration_Date` lama (bila masih di masa depan), else dari hari ini.
  - `Seat_Expiration` idem dari seat lama.
  - `Extension_Count` = max sebelumnya + 1.
  - **`claimSoftwareLicenses` di-skip** untuk renewal (lihat Bug B2).

### 6.5 Antrean (ANTREAN)

- Frontend beralih ke "Mode Antrean" bila unit yang diminginkan terpakai / hardware-locked penuh → tombol jadi *"Buat Antrean"*, mengirim `status: 'Antrean'` (dan/atau `preferredComputer: 'ANTREAN'`).
- Backend menormalkan ke `ANTREAN` (uppercase penuh) — **wajib** agar `hasActiveQueue` & filter dashboard bekerja (RULES.md §9).
- `getAvailableComputers` menampilkan unit `Available` **dan** `In Use` (agar bisa dipilih untuk antre); `isAvailable` hanya `true` untuk `Available` yang tidak sedang di baris pending.
- Fairness / anti-monopoli (dokumentasi fitur): user yang sudah 2 periode (28 hari) & ada pengantre → perpanjangan diblokir frontend. Backend menghitung `periodCount = sessionCountMap[id] + 1`.

### 6.6 Software hardware-locked (`Installed_On`)

- Bila `SW-List.Installed_On` terisi → software hanya bisa di unit-unit itu.
- Frontend menolak bila user memilih >1 software hardware-locked sekaligus (butuh >1 PC fisik berbeda).
- Bila semua unit terkait penuh → layar informatif "Unit Khusus Tidak Tersedia" + opsi **Daftar Antrean** atau **Pilih Software Lain**.
- Source of truth = `Installed_On` di `SW-List`, **bukan** `Software_Installed` di `Komputer`.

### 6.7 Kuota lisensi (`InUse` / `Quota`)

| Operasi | Fungsi | Efek pada `InUse` |
|---|---|---|
| Submit (non-renewal, non-Mitra) | `checkLicenseQuotas` | hanya cek, tak menulis |
| Approve (non-renewal) | `claimSoftwareLicenses` | `+1` (di bawah lock, re-read, cek quota lagi) |
| Approve (renewal) | — | **tidak diubah** (Bug B2) |
| Revoke — Borrow / vendor CSI·PTV | `releaseSoftwareLicenses` | `-1` langsung |
| Revoke — Cloud/Server | ditunda | `-1` baru saat `completeLicenseCleanup` (admin sudah hapus akun di portal vendor) |

Pencocokan nama software = **case-insensitive exact** pada `claim`/`release`, tapi `checkLicenseQuotas` memakai **exact match case-sensitive** (`data[i][swIdx].toString().trim() === swName`).

### 6.8 Approve permohonan

`approveRequest(requestId, adminNotes, activationKey, anydeskPassword, newComputerName, customExpirationDate, customSeatExpirationDate, rowIndexOverride, sheetName)`:

1. Cari baris: prioritas `rowIndexOverride` (bila ID cocok & status pending/antrean/kosong), fallback scan bottom-up.
2. Deteksi `isRenewal` (ada baris lain ID sama `granted`/`renewed`).
3. **Hitung durasi**:
   - `licenseDays` = `DURATION_REGULAR` (30), **tapi** = `SEAT_EXPIRATION` (14) bila (semua software strictly Ruang Penelitian **dan** room = Ruang Penelitian) atau (ada Server license **dan** room = Ruang Penelitian).
   - `Expiration_Date` = `customExpirationDate` atau `baseDate + licenseDays`.
   - `Seat_Expiration` (hanya bila `Request_Type` mengandung "Komputer"): `customSeatExpirationDate` atau `seatBaseDate + (Ruang Penelitian ? 14 : 30)`.
   - Renewal → `baseDate`/`seatBaseDate` = tanggal lama (bila masih future).
4. Tulis `Status='Granted'`, `Admin_Notes`, `Approval_Date`, `Expiration_Date`, `Seat_Expiration`, `Extension_Count`, `Activation_Key`.
5. Non-renewal → `claimSoftwareLicenses`.
6. Bila ada komputer (≠ `Auto Assign`): di bawah **lock 10 dtk** —
   - cek unit tidak dipakai `Request_ID` lain,
   - `Komputer.Status = 'In Use'`, isi `Nama_Pengguna`/`User_Email`/`Request_ID`/`Expiration_Date` (= seat exp),
   - bila lokasi aktual ≠ preferensi → update `Computer_Room_Preference`,
   - **AnyDesk password** di-generate hanya untuk `Ruang Penelitian` (`generateAnydeskPassword(nama, submissionDate)` = base64 dari `"Nama#YYYY-MM-DD"`), ditulis ke `Komputer` & `Response`; ruang lain → `"-"`.
7. `logMaintenanceActivity(...)` (`Approval Lisensi` / `Approval Lisensi + Komputer`).
8. `sendApprovalEmail(updatedRowData, sheetName)` — email berisi: expiry, catatan admin, akses komputer (AnyDesk hanya Ruang Penelitian), Activation Key (Borrow), panduan & link download per software.
9. Return `{ success: true, message: "OK_V3" }`.

### 6.9 Reject permohonan

`rejectRequest(requestId, adminNotes, sheetName)`:
1. Cari baris pending bottom-up, set `Status='Rejected'` + `Admin_Notes`, `flush()`.
2. Bebaskan komputer (`Assigned_Computer` atau `Preferred_Computer`) → `updateComputerStatus(comp, 'Available', 'Rejected: <id>')`.
3. `sendRejectionEmail()` (email alasan penolakan).
4. `logMaintenanceActivity('Penolakan Permohonan')`.

> Reject **tidak** menyentuh `InUse` (karena belum di-claim). Benar untuk permohonan baru.

### 6.10 Revoke & pembersihan lisensi 2 fase

`revokeRequest(requestId, adminNotes, rowIndex, sheetName)`:

1. Cari baris terakhir ID tsb yang **bukan** `revoked`/`rejected`.
2. Tentukan `finalStatus`:
   - default `Revoked`;
   - `Expired` **langsung** bila semua vendor ∈ {`CSI`,`PTV`} (`isAutomatedVendor`) **atau** `Request_Type` = Borrow/pinjam (`isBorrowType`).
3. Di bawah **lock 10 dtk**: bila status sudah `revoked`/`expired`/`rejected` → return sukses (idempoten). Else set `finalStatus`, append note `[REVOKED]:`/`[EXPIRED]:`.
4. Bila ada komputer → `releaseComputer(comp)` → `Komputer.Status = 'In Maintenance'` + `Notes = [NOTE] Maintenance Required...`. **Data user di sheet Komputer belum dihapus** (agar admin tahu siapa okupan terakhir). Set `Cleanup_Date = Expiration_Date + Grace_Period`.
5. **Fase 1 pelepasan lisensi**: hanya bila `isAutoRelease` (Borrow / CSI·PTV) → `releaseSoftwareLicenses` (`InUse -1`). Untuk Cloud/Server → **ditunda**.
6. `logMaintenanceActivity('Pencabutan Akses')`.
7. Email pencabutan ke user (dual PC+lisensi → peringatan retensi H+60; lisensi saja → link kuisioner).

`completeLicenseCleanup(requestId, rowIndex, sendEmailConfirm, preloadedContext)` — **Fase 2** (admin sudah hapus akun di portal vendor):
- Cari baris ID tsb berstatus **`revoked`** (fallback `rowIndex`).
- Non-borrow → `releaseSoftwareLicenses` (`InUse -1` yang ditunda dari revoke).
- `logMaintenanceActivity('Pembersihan akses cloud vendor')`.
- `Status = 'Expired'`.
- Bila ada komputer fisik → set `Cleanup_Date = Expiration_Date + Grace_Period`; bila lisensi saja → `Cleanup_Date` dikosongkan.
- Opsional: email konfirmasi + link kuisioner.

### 6.11 Retensi data & `Cleanup_Date` (Grace Period)

- `Cleanup_Date` diset saat revoke / complete-cleanup = `Expiration_Date + Grace_Period` (default 60 hari), **hanya** bila ada komputer fisik (profil Windows perlu dihapus).
- Trigger harian `checkDelayedCleanupTasks` (07:00):
  - `diffDays` ∈ {0,1} → email peringatan H-1 ke user (dedup via tag `[CLEANUP_WARNING_SENT]` di `Admin_Notes`).
  - `diffDays < 0` (lewat) → `logMaintenanceActivity` (inject tugas ke antrean maintenance) + email `ADMIN_EMAIL` + **kosongkan `Cleanup_Date`** (stop flag).
- `getPendingRequests` menghitung `cleanupTasksCount` (≤2 hari) untuk badge dashboard; `getMaintenanceList` menampilkan sebagai tipe `Cleanup` (DUE SOON / OVERDUE), digabung dengan tugas PC bila `Request_ID` sama.

### 6.12 Maintenance komputer & `Maintenance_Log`

- **Masuk maintenance**: otomatis via `releaseComputer` (saat revoke), atau manual `apiSetManualMaintenance` (`Pending Repair` bila ada issue).
- `getMaintenanceList` menyusun daftar terpadu: PC (`In Maintenance`/`Pending Repair`), lisensi Revoked (vendor ≠ CSI/PTV), tugas Cleanup — dengan penggabungan berdasarkan `Request_ID` + 20 log terakhir.
- Eskalasi `In Maintenance` → `Pending Repair` bila `Notes` mengandung `[ISSUE]` atau `[MANUAL]`.
- **`completeMaintenance(computerName, extraData)`**:
  - Case A: `extraData.taskType === 'Cleanup'` → kosongkan `Cleanup_Date`, log, email "data dihapus".
  - Case umum: `Komputer.Status='Available'`, kosongkan `Notes`, set `Last_Maintenance_Date`.
    - Simpan `Request_ID`/user **sebelum** dihapus → `logMaintenanceActivity` dengan `logCtx` (O(1), tanpa re-scan).
    - Bila `daysAgo >= Grace_Period` → email "penghapusan permanen selesai" + kuisioner.
    - Kosongkan `Nama_Pengguna`/`User_Email`/`Request_ID`/`Expiration_Date`/`ANYDESK_PASSWORD`.
    - Bila `extraData.hasLicenseCleanup` → panggil `completeLicenseCleanup` (atomik, berbagi `preloadedContext`).
- **Optimasi I/O** (RULES.md §13): `completeMaintenance` membaca `Response` & `Komputer` **1×** di awal, meneruskan lewat `preloadedContext` & `logCtx` → dari 6–8 scan/transaksi menjadi 2.
- `logMaintenanceActivity` opsional memakai Gemini (`data.useGeminiLog === true`) untuk menyusun narasi log yang "humanis"; fallback template statis bila API gagal.
- **Maintenance mobile** (`maintenance.html`): `apiGetMaintenanceMetadata` (vendor/produk/lokasi/hostname), `apiGetUnitByAssetCode` (scan QR kolom A), `apiUpdateMobileMaintenance` (update lokasi/kode aset/`Software_Installed`/`Last_Maintenance_Date` + log).

### 6.13 Alur Mitra (decoupled workflow + magic link)

State machine (sheet `Mitra`, kolom `Status`) — lihat RULES.md §10:

| # | Status | Aktor | Aksi & trigger |
|---|---|---|---|
| 1 | `Pending - Izin` | Biro | submit form → email ke `role=biro`. Biro membuat Surat Persetujuan KaDep, lalu admin memanggil `apiUpdateMitraSuratKadep` (upload/paste link) → set `Pending - Invoice` + email ke `role=keuangan` + `sendMitraStatusUpdate(surat_kadep)` ke Mitra |
| 2 | `Pending - Invoice` | Keuangan | admin `apiUpdateMitraInvoice` (upload/paste) → set `Pending - Payment` + email invoice + **link `upload-bukti.html?id=<Request_ID>`** ke Mitra |
| 3 | `Pending - Payment` | Mitra | buka `upload-bukti.html` (tanpa login) → `apiGetMitraRequestInfo` (validasi `isValidForUpload = status==='pending - payment'`) → `apiSubmitBuktiBayar` upload ke Drive → set `Pending - Approval` + email ke keuangan (tombol **Lihat Bukti** + **magic link** `?path=konfirmasi-bayar-valid&id=`) + `sendMitraStatusUpdate(bukti_diterima)` |
| 4 | `Pending - Approval` | Keuangan | klik magic link → `doGet` → `apiKonfirmasiBayarValid` (return HTML). Bila status ≠ `pending - approval` → halaman "sudah diproses" (one-time). Bila valid → set `Pending - Aktivasi` + email ke `role=admin server` (permohonan akun SSO internet) + email ke `role=admin` (siapkan unit) |
| 5 | `Pending - Aktivasi` → `Granted` | Admin server + Admin komputasi | admin server buat akun SSO (di luar sistem), admin komputasi siapkan unit lalu `approveRequest(sheetName='Mitra')` → `sendApprovalEmailToMitra` (kredensial AnyDesk / Activation Key + link invoice/surat) |

- Semua lookup email internal **wajib** `getEmailsByRole(role)` (RULES.md §10.1) — tidak boleh hardcode.
- Billing Mitra: durasi dibulatkan ke atas per 30 hari (`Math.ceil`) untuk **tagihan saja**; `Expiration_Date` aktual = tanggal akhir yang dipilih user. Frontend menahan submit & menampilkan modal konfirmasi bila durasi bukan kelipatan 30.
- Berkas Mitra (`uploadFileToDrive`) di-set **`ANYONE_WITH_LINK` view** (lihat Bug B9).

### 6.14 Audit dokumen Gemini AI

- **Pemicu langsung**: `apiUploadFile` (POST) → setelah menulis URL `Surat Keterangan` di `Response` → `processRowWithGemini(sheet, rowIdx)`.
- **Pemicu terjadwal**: `auditAllPending()` (trigger per jam via `setupHourlyGeminiTrigger`) → audit baris `status === 'pending - approval'` & kolom `Gemini` kosong.
- `processRowWithGemini`:
  1. Tulis `"sedang memproses..."` (sel kuning), `flush()`.
  2. Ambil `fileId` dari URL Drive, `blob = file.getBlob()`.
  3. `callGemini15Flash(apiKey, blob, prompt)` — model `gemini-flash-latest`, `temperature:0`, retry 3× dengan exponential backoff (2s, 4s, 8s) untuk 429/500/503, auto-repair JSON terpotong (`+ '\n}'`).
  4. Prompt memeriksa: kesesuaian judul, masa berlaku (wajib min. bulan+tahun), fraud/anomali, TTE/tanda tangan/QR, **konflik akses remote** (frasa "Mahasiswa tidak diizinkan… remote desktop" + room = Ruang Penelitian → TIDAK VALID).
  5. `updateGeminiCell`: tulis JSON + warna (hijau=valid, merah=invalid, kuning=indeterminate) — **hanya mewarnai bila status masih `pending - approval`** (proteksi race dengan keputusan admin).
- `apiCheckAuditResult(requestId)` → frontend polling: `{ processed:false }` selama `Gemini` kosong / "sedang memproses", `{ processed:true, data:<json> }` bila selesai.

### 6.15 Agenda / Event-Based Enrolment

- `simpanAgenda(reg)`: cek `cekKonflikAgenda(ruangan, mulai, selesai)` (overlap: `newStart < exEnd && newEnd > exStart`; "Semua Ruangan" bentrok dengan apa pun) → append `Agenda`.
- `getAgendas()`: hanya agenda yang belum selesai (`endDate >= now` atau selesai hari ini). Menyertakan `kodePeserta` (untuk enrolment praktikum masal).
- `siarkanPengingatAgenda(rowIndex)`: kirim `sendBroadcastEmail` ke semua user `Response` berstatus `Granted` dengan `Computer_Room_Preference == ruangan` (atau ruangan = "Semua Ruangan").

### 6.16 Autentikasi admin

- `processLogin(email, password)`: cocokkan `Users.Email` + `Users.Password` (**perbandingan plaintext**). Bila `Status = nonaktif` → tolak. Sukses → buat token `Utilities.getUuid()`, simpan `{email, nama, role, timestamp}` ke `CacheService.getScriptCache()` selama `getSessionDuration()` detik.
- `checkAuth(token)`: baca cache, refresh TTL, return `{ authenticated: bool, user }`.
- `logout(token)`: `cache.remove(token)`.
- **Enforcement**: hanya `apiUpdatePreferredComputer`, `apiUpdateMitraSuratKadep`, `apiUpdateMitraInvoice` yang memeriksa token — sisanya **tidak** (lihat Bug B7).

### 6.17 Trigger terjadwal (cron harian)

`createDailyTriggers()` mendaftarkan (setelah menghapus duplikat):

| Jam | Fungsi | Aksi |
|---|---|---|
| 04:00 | `autoRevokeExpired` | scan `Response` + `Mitra`; tiap `Granted` dengan `Expiration_Date < hari ini` → `revokeRequest([AUTO-REVOKE])` |
| 05:00 | `sendExpirationReminders` | `Granted` yang `diffDays` ∈ 0..3 → email reminder (H-3/H-2/H-1/H-0) + link renewal; dedup tag di `Admin_Notes` |
| 06:00 | `autoCheckSoftwareLicenses` | `getExpiringLicenses(LICENSE_REMINDER_DAYS)`; kirim `sendAdminSoftwareAlertToAll` **hanya** bila `daysLeft === N` (hindari spam harian) |
| 07:00 | `checkDelayedCleanupTasks` | peringatan H-1 retensi ke user + inject tugas maintenance + email admin saat lewat |

`setupHourlyGeminiTrigger()` (didaftarkan terpisah) → `auditAllPending` tiap 1 jam.

> Catatan: `createDailyTriggers` menghapus juga handler `checkInactivityRevocation` yang **tidak pernah didefinisikan** di basis kode (sisa refactor).

---

## 7. Referensi API

**Base URL** = `CONFIG.API_URL` (`https://script.google.com/macros/s/<DEPLOY_ID>/exec`).

**Pemanggilan (frontend eksternal)**: `GET {BASE}?path=<route>&<param>=<value>...&_t=<ts>`
**Pemanggilan (POST)**: `POST {BASE}` body JSON `{ "path": "<route>", ...params }` (dipakai `upload-file` & fallback).
**Callback JSONP**: tambahkan `&callback=fnName` → response `fnName({...})`.

Legenda kolom: **Auth** = perlu `token` valid (⚠️ = seharusnya perlu tapi tidak dicek — lihat §8).

### 7.1 Publik / Mahasiswa

| path | Method | Params | Response |
|---|---|---|---|
| `initial-data` | GET | `renewal_id?` | `{success, data:{ renewalData, hasActiveQueue, historicalNims[], historicalTopics{}, historicalComputerMap{}, agendas[], softwareList[], prodiList[], universitasList[], dosenListDetailed[], aksesList[], softwareRules{}, logo, qr, logoUrl, qrUrl }}` |
| `branding` | GET | — | `{success, data:{ logo, qr, logoUrl, qrUrl }}` |
| `check-restrictions` | GET/POST | `software` (CSV) | `{success, data:{ requiresLab, requiresNetwork, needsBorrowKey, allowedRooms[], success }}` |
| `computers-available` | GET | `room?` | `{success, data:[{ name, location, softwareInstalled, isAvailable }]}` |
| `submit-request` | GET/POST | seluruh field form (lihat `collectFormData`) | `{success, data:{ requestId, rowIndex, sheetName, needsComputer, requestType }}` |
| `verify-submission` | GET | `nim?`, `email?`, `submissionStartTime` (ISO) | `{success, found:bool, requestId?}` (selalu `success:true`, non-blocking) |
| `upload-file` | POST | `rowIndex`, `sheetName`, `requestId`, `targetCol`, `fileData` (base64), `mimeType`, `fileName` | `{success, data:{ fileUrl }}` (via no-cors → opaque) |
| `submit-quisioner` | GET/POST | `requestId?`, `komputer`, `fasilitas`, `kebersihan`, `administrasi`, `software`, `web_portal`, `saran` | `{success, message}` |
| `admin-check-audit` | GET | `requestId` | `{success, processed:bool, data?:<gemini json>, raw?, error?}` |

**Field submit-request** (dari `collectFormData`): `keperluanPenggunaan`, `emailAddress`, `nama`, `phone` (jadi `https://wa.me/+62...`), `nim`, `emailUGM`, `prodi`, `dosenPembimbing`, `universitas`, `topikJudul`, `software` (CSV), `needsComputer` (bool), `computerRoomPreference`, `preferredComputer`, `mulaiPemakaian`, `akhirPemakaian`, `catatan`, `uploadMethod` (`upload`/`link`), `linkSurat`, `requestType`, `computerUserName`, `computerHostname`, `isRenewal`, `previousRequestId`, `progres`, `target`, `kendala`, + Mitra: `asalInstitusi`, `nikNpwp`, `alamatInstitusi`, `jangkaWaktu`, `identitasMethod`, `linkIdentitas`, `mitraDisclaimer`, + `status` (`'Antrean'`/`null`).

### 7.2 Admin — Dashboard & permohonan

| path | Method | Params | Response |
|---|---|---|---|
| `admin-login` | GET/POST | `email`, `password` | `{success, data:{ success, token, user:{email,nama,role,timestamp} }}` atau `{success:true, data:{success:false, message}}` |
| `admin-check-auth` | GET/POST | `token` | `{success, data:{ authenticated, user? , message? }}` |
| `admin-logout` | GET/POST | `token` | `{success, data:{success:true}}` |
| `admin-requests` | GET/POST | — ⚠️ | `{success, data:[<pending rows>], activeUsers:[...], stats:{ pending, antrean, activeUsers, toRevoke, labUsed, labMaintenance, swExpiring, licenseMaintenance, labTotal, grandTotalRows }, swMap:{}, config:{durationRegular, seatExpiration}}` |
| `admin-approve` | GET/POST | `requestId`, `adminNotes`, `activationKey`, `anydeskPassword`, `newComputerName?`, `customExpirationDate?`, `customSeatExpirationDate?`, `rowIndex?`, `sheetName?` ⚠️ | `{success, message:"OK_V3"}` |
| `admin-reject` | GET/POST | `requestId`, `adminNotes`\|`reason`, `sheetName?` ⚠️ | `{success:true}` |
| `admin-revoke` | GET/POST | `requestId`, `adminNotes`, `rowIndex?`, `sheetName?` ⚠️ | `{success, message}` |
| `admin-license-cleanup` | GET/POST | `requestId`, `rowIndex?`, `checkAnydesk?` ⚠️ | `{success, message, dLogs[]}` |
| `admin-update-preferred-computer` | GET | `token`, `requestId`, `newComputer`, `sheetName?` | `{success}` — **auth dicek tapi bug** (B7) |
| `admin-expired-usage` | GET/POST | — ⚠️ | `{success, data:[{ nama, email, software, requestId, alertType, expirationDate, seatExpirationDate, room, computer, sheetName, ... }]}` |
| `admin-dashboard-debug` | POST | — ⚠️ | `{success, headers, rowCount, sampleRows[], komputerInfo}` — **membocorkan PII** |
| `admin-get-computer-details` | GET/POST | `computerName` ⚠️ | `{success, data:{ name, location, anydeskId, anydeskPassword, ipAddress, requestId, debugTrace }}` |
| `admin-generate-anydesk-password` | GET/POST | `computerName`, `dateStr` ⚠️ | `{success, data:"<base64>"}` |
| `admin-active-software-users` | GET/POST | `softwareName` ⚠️ | `{success, allowlist:"allow=user@host\n..."}` |
| `admin-all-computers` | GET | — ⚠️ | `{success, data:[{name, status}]}` |
| `admin-expiring-licenses` | GET | — ⚠️ | `{success, data:[{name, vendor, expiry, daysLeft}]}` |

### 7.3 Admin — Maintenance

| path | Method | Params | Response |
|---|---|---|---|
| `admin-maintenance-list` | GET/POST | — ⚠️ | `{success, data:[<PC/License/Cleanup tasks>], logs:[<20 terakhir>]}` |
| `admin-maintenance-complete` | GET/POST | `computerName`, `mType?`, `taskType?`, `requestId?`, `hasLicenseCleanup?`, `checkStorage?`, `checkJunk?`, `checkAnydesk?`, `storage?`, `issues?`, `resolution?`, `useGeminiLog?` ⚠️ | `{success, message, dLogs[]}` |
| `admin-maintenance-update` | GET | `computerName`, `status?`, `issues?`, `resolution?`, `mType?` ⚠️ | `{success, message}` |
| `admin-maintenance-manual` | GET | `computerName`, `issue?` ⚠️ | `{success, message}` |
| `admin-maintenance-meta` | GET | — ⚠️ | `{success, vendors[], software:[{name,vendor}], locations[], hostnames[]}` |
| `admin-unit-by-asset` | GET | `assetCode` ⚠️ | `{success, found:bool, data:{ hostname, location, software, assetCode, anydeskId, anydeskPassword }}` |
| `admin-mobile-maint-log` | GET | `hostname`, `assetCode?`, `location?`, `newSoftware?`, `tasks?` ⚠️ | `{success, message}` |

### 7.4 Admin — Laporan & Agenda

| path | Method | Params | Response |
|---|---|---|---|
| `admin-reporting-filters` | GET/POST | — | `{success, prodiList[], softwareList[], vendorList[], yearList[]}` |
| `admin-statistics` | GET/POST | `prodi?`, `software?`, `vendor?`, `year?`, `semester?` (`"Semua"` = tanpa filter) | `{success, totalRequests, data:[{software,count}], prodiBreakdown:[{prodi,count}], topSoftware, topProdi, topVendor}` |
| `admin-agendas` | GET/POST | — | `{success, data:[{ rowIndex, ruangan, kegiatan, mulai, selesai, mulaiRaw, selesaiRaw, deskripsi, kodePeserta }]}` |
| `admin-save-agenda` | GET/POST | `ruangan`, `kegiatan`, `mulai`, `selesai`, `deskripsi?`, `kodePeserta?` ⚠️ | `{success}` atau `{success:false, message:"Bentrok..."}` |
| `admin-delete-agenda` | GET/POST | `rowIndex` ⚠️ | `{success}` |
| `admin-broadcast-agenda` | GET/POST | `rowIndex` ⚠️ | `{success, count}` |
| `admin-normalize-dates` | GET/POST | — ⚠️ | `{success, data}` |
| `admin-setup-triggers` | GET/POST | — ⚠️ | `{success, message}` |

### 7.5 Mitra — Publik (tanpa login, keamanan = kerahasiaan `Request_ID`)

| path | Method | Params | Response |
|---|---|---|---|
| `mitra-request-info` | GET/POST | `id`\|`requestId` | `{success, data:{ requestId, nama, asalInstitusi, software, jangkaWaktu, invoice, status, isValidForUpload }}` |
| `submit-bukti-bayar` | GET/POST | `requestId`, `fileData` (base64), `fileName?`, `mimeType?` | `{success, message}` — hanya bila status `pending - payment` |
| `konfirmasi-bayar-valid` | GET | `id`\|`requestId` | **HTML page** (bukan JSON). One-time; hanya efektif saat status `pending - approval` |

### 7.6 Mitra — Admin

| path | Method | Params | Response |
|---|---|---|---|
| `admin-update-mitra-surat` | GET/POST | `token`, `requestId`, `suratLink?` \| (`fileData`,`fileName?`,`mimeType?`) | `{success, message}` — **auth dicek** (`authResult.authenticated`) |
| `admin-update-mitra-invoice` | GET/POST | `token`, `requestId`, `invoiceLink?` \| (`fileData`,...) | `{success, message}` — **auth dicek** |

### 7.7 device-inventory (GAS terpisah — tidak dipakai)

`InventoryAPI.gs`, spreadsheet `1EPMkVk4feQXMDDZEcl3cnIg9HsoJQS7241xrW8wVRgc`:

| path | Method | Fungsi |
|---|---|---|
| *(root)* | GET | dump seluruh sheet `Devices` |
| `record-activity` | POST | `syncInventory` — heartbeat device + sinkron daftar software + return `pendingCommand` |
| `command-feedback` | POST | tulis `last_command_result` |
| `update-command` | POST | set `pending_command` untuk 1..n `uuid` |
| `record-debug` | POST | tulis ke `DebugLog` |

---

## 8. Potensi Bug & Temuan

Diurutkan dari dampak tertinggi. Label: 🔴 kritis · 🟠 signifikan · 🟡 minor.

### 🔴 B7 — Endpoint admin tidak memverifikasi autentikasi

`doGet`/`doPost` tidak punya gerbang auth global. Hampir semua wrapper admin (`apiApproveRequest`, `apiRejectRequest`, `apiRevokeRequest`, `apiGetAdminRequests`, `apiCompleteMaintenance`, `apiGetExpiredUsage`, `apiGetStatisticsData`, `apiSetManualMaintenance`, `apiSimpanAgenda`, `apiSiarkanPengingatAgenda`, `apiCreateDailyTriggers`, `apiNormalizeSheetDates`, dst.) **tidak menerima/memeriksa `token`**.

Web App di-deploy `access: ANYONE_ANONYMOUS` dan `API_URL` publik di `frontend/js/config.js`. **Konsekuensi**: siapa pun yang tahu URL bisa menyetujui/menolak/mencabut permohonan, menjalankan broadcast email, menyetel trigger, dan **membaca seluruh PII pemohon** (nama, NIM, email, no. HP, dokumen).
`apiGetDashboardDebugInfo` bahkan mengembalikan contoh baris mentah tanpa auth.

**Saran**: tambahkan pemeriksaan `checkAuth(params.token).authenticated` di setiap wrapper admin (atau satu helper `requireAuth(params)` di awal `doGet`/`doPost` untuk route `admin-*`).

### 🔴 B8 — Password admin disimpan & dibandingkan sebagai plaintext

`processLogin`: `if (rowEmail === email && rowPass === password)`. Kolom `Users.Password` berisi teks polos. `frontend/README.md` menyebut hashing SHA-256 tapi kode tidak mengimplementasikannya. Siapa pun dengan akses baca spreadsheet (atau lewat B7) mendapat semua kredensial.
**Saran**: simpan hash (mis. `Utilities.computeDigest(SHA_256, password + salt)`), bandingkan hash.

### 🟠 B7b — `apiUpdatePreferredComputer`: cek auth selalu lolos

```js
if (!checkAuth(params.token)) return { success:false, message:'Unauthorized' };
```
`checkAuth` mengembalikan **object** (`{authenticated:false}`) yang selalu truthy → `!object` selalu `false` → cabang Unauthorized tak pernah tercapai. Harus `if (!checkAuth(params.token).authenticated)`. (Bandingkan `apiUpdateMitraSuratKadep` yang benar.)

### 🟠 B1 — Permohonan Mitra baru mendapat status `Pending - Approval`, bukan `Pending - Izin`

`submitTextData`: `rawStatus = (reg.requestType === 'Mitra') ? 'Pending - Izin' : 'Pending - Approval'`.
Frontend mengirim `keperluanPenggunaan: 'Mitra'` — bukan `requestType: 'Mitra'` (`requestType` diambil dari hidden field `#requestType` yang berisi tipe lisensi hasil `autoSetTipeAkses`). Jadi kondisi tak pernah `true` untuk Mitra.
**Dampak**: baris Mitra masuk dengan `Status = Pending - Approval` (padahal itu tahap keuangan konfirmasi bukti bayar). Email ke `role=biro` tetap terkirim, dan `apiUpdateMitraSuratKadep` tidak memeriksa status awal sehingga alur *bisa* tetap berjalan — tetapi status di sheet menyesatkan dan filter/laporan yang mengandalkan tahap `Pending - Izin` akan meleset.
**Saran**: ganti kondisi menjadi `reg.keperluanPenggunaan === 'Mitra'`.

### 🟠 B2 — Konter `InUse` tidak bertambah saat approve renewal → drift kuota

`approveRequest`: `if (softwareUsed && !isRenewal) claimSoftwareLicenses(...)`. Submit renewal juga men-skip `checkLicenseQuotas`.
Namun saat renewal **akhirnya** di-revoke, `revokeRequest`/`completeLicenseCleanup` tetap memanggil `releaseSoftwareLicenses` (`InUse -1`).
**Dampak**:
- Lisensi yang dipakai user perpanjangan tidak terhitung di `InUse` → `Quota` check meng-*under-count* pemakaian nyata (kuota bisa "kelihatan" tersedia padahal penuh).
- Saat revoke, `InUse` bisa dikurangi untuk klaim yang tak pernah terjadi (dijaga `if (currentInUse > 0)` sehingga tidak negatif, tapi bisa mengurangi jatah user lain).
**Saran**: pada renewal, tetap panggil `claimSoftwareLicenses` untuk baris baru **dan** `releaseSoftwareLicenses` untuk baris lama (net 0), atau jangan pernah release saat status lama = `Renewed`.

### 🟠 B3 — `parseDateSheet` mendahulukan `new Date(str)` → tanggal numerik ambigu dibaca sebagai MM/DD/YYYY

```js
let d = new Date(str);
if (!isNaN(d.getTime())) return d;   // menang lebih dulu
```
Untuk string seperti `"03/04/2026"` V8 `new Date` menginterpretasikan **bulan/hari** (US) → 4 Maret, padahal parser manual di bawahnya dirancang default **DMY** (3 April) untuk konteks Indonesia. String `"13/04/2026"` lolos ke manual (bulan 13 invalid), tapi `"01"–"12"` di posisi pertama akan salah tafsir secara diam-diam.
**Dampak**: `Mulai/Akhir Pemakaian`, `Expiration_Date`, dll. yang pernah tersimpan/ditulis sebagai string DMY numerik bisa bergeser. RULES.md §3 memitigasi dengan menyuruh simpan `Date` object, tapi input manual di sheet tetap rawan.
**Saran**: deteksi pola `DD/MM/YYYY` secara eksplisit **sebelum** `new Date(str)`, atau paksa parsing manual untuk string ber-`/`.

### 🟠 B9 — Dokumen identitas & bukti bayar Mitra dipublikasikan `ANYONE_WITH_LINK`

`uploadFileToDrive`: `file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW)`.
Berlaku untuk **KTP/NPWP** (`Identitas KTP / NPWP`), **bukti pembayaran**, surat KaDep, invoice. URL Drive tersimpan di sheet dan dikirim via email. Siapa pun dengan link melihat data pribadi.
**Saran**: gunakan sharing default (domain/terbatas) atau `DriveApp.Access.PRIVATE` + berikan akses per-email penerima, atau simpan di folder yang di-share ke grup admin saja.

### 🟠 B10 — Magic link Mitra hanya "diamankan" oleh `Request_ID` yang mudah ditebak

`generateRequestId()` = `REQ-YYYYMMDD-<1000..9999>` (`Math.random`). Hanya 9000 kemungkinan/hari, tanpa cek keunikan.
- `konfirmasi-bayar-valid`, `mitra-request-info`, `submit-bukti-bayar` semuanya publik dan hanya butuh `Request_ID`.
- Penyerang bisa brute-force untuk: melihat data permohonan Mitra, meng-*confirm* pembayaran (memicu email ke admin server & memindah status ke `Pending - Aktivasi`), atau meng-upload berkas sampah.
- Selain itu, **tabrakan ID** bisa terjadi: dua permohonan di hari yang sama dengan angka acak sama → `uploadFileAndUpdateRow`/`getRenewalData`/approve akan menyasar baris yang salah.
**Saran**: tambahkan token acak panjang (mis. `Utilities.getUuid()`) sebagai kolom terpisah dan wajibkan di URL magic link; jadikan `generateRequestId` benar-benar unik (cek ke sheet atau pakai timestamp+uuid).

### 🟡 B4 — `sendExpirationReminders` H-0 praktis mati

`autoRevokeExpired` (04:00) mengubah status `Granted`→`Revoked/Expired` untuk yang `Expiration_Date < hari ini`. `sendExpirationReminders` (05:00) hanya memproses `status === 'granted'`. Pada hari jatuh tempo (`diffDays === 0`, `expCompare < today` **false** karena sama) reminder H-0 seharusnya terkirim — tapi `autoRevokeExpired` memakai `expCompare < today` juga, jadi H-0 belum dicabut → reminder H-0 **masih bisa** terkirim. Namun H+1 dst. sudah revoked. Perlu verifikasi apakah tag `[REMINDER_SENT_H0]` pernah terpakai; kemungkinan besar reminder H-0 dan auto-revoke H+1 tumpang tindih secara membingungkan bagi user.
**Saran**: selaraskan ambang (`<=` vs `<`) dan urutan; pertimbangkan kirim H-0 sebelum revoke.

### 🟡 B5 — `getPendingRequests`: variabel & key ganda

- `const nimMap = {}` dideklarasikan 2× (scope luar baris ~609 lalu di dalam `forEach` baris ~708). Yang luar jadi dead code; yang dalam mem-`const`-redeclare di block berbeda (sah, tapi menyesatkan).
- Object literal hasil `results.push({...})` memuat key `email:` **dua kali** (baris ~823 dan ~844) — nilai kedua (`Email Address`) menang, yang pertama (`emailUser`) terbuang.
**Dampak**: kosmetik / potensi kebingungan saat maintenance; `email` di payload pending selalu = Email Address.

### 🟡 B6 — `getStatisticsData` memakai `this._swVendorMap`

Dalam pemanggilan fungsi biasa di GAS V8 (non-strict), `this` = global; `this._swVendorMap` menjadi properti global yang bertahan **antar pemanggilan dalam eksekusi yang sama** namun tidak antar-eksekusi. Rapuh dan bisa menyimpan map basi bila SW-List berubah di tengah eksekusi panjang. Sebaiknya variabel lokal biasa.

### 🟡 B11 — `completeLicenseCleanup` hanya mencari status `revoked`

Bila `revokeRequest` men-set `Expired` langsung (vendor CSI/PTV atau Borrow), lalu admin menekan "selesaikan cleanup lisensi" dengan `rowIndex` tidak dikirim → `targetRow` = -1 → gagal ("Data permohonan tidak ditemukan"). Untuk auto-vendor sebenarnya cleanup tidak diperlukan, jadi dampak kecil, tapi pesan errornya menyesatkan.

### 🟡 B12 — Potensi double-decrement `InUse` pada cleanup manual

`apiCompleteLicenseCleanup` meneruskan `data.rowIndex`. Bila tombol ditekan 2× cepat: run-1 set `Expired` + `InUse -1`; run-2 tidak menemukan status `revoked` **tapi** `rowIndex` valid → `releaseSoftwareLicenses` jalan lagi (`InUse` guard `>0` mencegah negatif, tapi bisa mengurangi jatah orang lain). Jalur via `completeMaintenance` aman (mengirim `rowIndex = -1`).
**Saran**: di `completeLicenseCleanup`, hanya lanjut bila baris target berstatus `revoked`; abaikan bila sudah `Expired`.

### 🟡 B13 — Pencocokan software "fuzzy" bertentangan dengan RULES.md §1

`submitTextData` (`sel.toLowerCase().includes(k.toLowerCase())`), `isLabOnlySoftware`, `checkSoftwareRestrictions`, `sendApprovalEmail`, `getPendingRequests.needsKey` semuanya memakai partial/substring match nama software. RULES.md §1 tegas: "NO FUZZY MATCHING". Berpotensi salah cocok bila ada `Product` yang namanya prefiks dari produk lain (mis. `"Plaxis"` vs `"Plaxis 2D"` vs `"Plaxis 3D"` dengan Rules berbeda). Konsistensikan ke exact match atau dokumentasikan pengecualian ini di RULES.md.

### 🟡 B14 — `getSessionDuration()` bisa `NaN`

`Number(getConfig('SESSION_DURATION')) * 60`. Bila key `SESSION_DURATION` kosong → `Number('') = 0` → durasi 0 detik → sesi admin langsung invalid setelah login. Bila key tidak ada → `getConfig` return `''` → sama. Beri default (mis. `Number(getConfig('SESSION_DURATION','120'))`).

### 🟡 B15 — `apiSubmitBuktiBayar` / `apiSubmitQuisioner` tanpa validasi & rate-limit

Endpoint publik menerima `fileData` base64 sembarang (tipe/ukuran hanya dibatasi default GAS ~50MB), `fileName`/`mimeType` dikendalikan penyerang, langsung `createFile` ke Drive institusi. Bisa dipakai menyedot kuota Drive / menaruh konten berbahaya (di-share publik, lihat B9). Kuisioner bisa di-spam tak terbatas.

### 🟡 B16 — `getComputerDetails` ada kode setelah `return` (unreachable) & `autoAssignComputer` tampaknya tidak terpakai

`getComputerDetails` memiliki `Logger.log(...)` + `return null` setelah `return { error: "Computer not found", ... }` — mati. `autoAssignComputer` tidak dipanggil dari mana pun (approve memakai `Preferred_Computer` langsung) — kemungkinan dead code.

### 🟡 B17 — `parseDateSheet` cabang MDY/DMY default DMY tanpa peringatan; tahun 2 digit hanya di-handle sebagian

Cabang `p1.length === 4` (ISO) tidak menangani `year < 100`. Hanya cabang DD-MM-YYYY yang melakukan `if (year < 100) year += 2000`. Konsisten karena input ISO jarang 2 digit, tapi perlu dicatat.

### 🟡 B18 — `apiVerifySubmission` hanya memindai 20 baris terakhir

Bila banyak submission bersamaan (mis. sesi praktikum) sebuah baris bisa terdorong keluar dari 20 baris terakhir sebelum polling verifikasi selesai → verifikasi *false-negative* → `fireAndForgetSubmit` membuat **duplikat**. Risiko rendah pada volume normal.

### 🟡 B19 — Deteksi Mitra di `sendNotificationEmails` bergantung pada keberadaan kolom, bukan nilai

`isMitraForm = (hMap['asal institusi'] !== undefined || hMap['nik / npwp'] !== undefined)`. Karena email dipanggil dengan `headers` dari sheet yang benar (`Response` vs `Mitra`), ini berfungsi — tetapi bila kelak kolom "Asal Institusi" ditambahkan ke sheet `Response`, semua email mahasiswa akan salah dideteksi sebagai Mitra.

### 🟡 B20 — `createDailyTriggers` mereferensikan handler yang tidak ada

`checkInactivityRevocation` disebut di daftar penghapusan trigger tetapi tidak didefinisikan & tidak dibuat. Tidak error (hanya string), tapi menandakan fitur "auto-revoke inaktivitas" yang tercantum di roadmap belum ada.

### Catatan keamanan device-inventory (bila kelak diaktifkan)

- `gateway.js`: `https.Agent({ rejectUnauthorized: false })` menonaktifkan verifikasi TLS; endpoint `/wake` & `/inventory` di `0.0.0.0:5000` tanpa autentikasi → siapa pun di jaringan lab bisa mengirim magic packet WOL / mem-proxy ke GAS.
- `InventoryAPI.gs`: `doGet` men-dump seluruh inventaris perangkat tanpa auth; `update-command` menerima perintah untuk `uuid` mana pun tanpa verifikasi → eksekusi perintah jarak jauh ke PC lab.

---

## 9. device-inventory (tidak diimplementasikan)

Sistem tambahan yang **tidak jadi dipakai**. Komponen:

| File | Peran |
|---|---|
| `InventoryAPI.gs` | GAS + spreadsheet terpisah; menerima heartbeat device, sinkron software terinstall, antrean `pending_command`, feedback hasil perintah |
| `gateway.js` | Server Node/Express di PC gateway lab: `/wake` (Wake-on-LAN magic packet UDP :9) + `/inventory` (proxy heartbeat ke GAS) |
| `dtsl-sync.ps1`, `lab-logic.ps1`, `explore-rustdesk.ps1` | Agent PowerShell di tiap PC: kumpulkan telemetri (CPU/RAM/sesi/PID), kirim heartbeat, jalankan perintah remote (PowerShell), baca ID RustDesk/AnyDesk/TeamViewer |
| `install-dtsl-sync.bat` | Installer scheduled task agent |
| `inventory.html`, `js/inventory.js`, `js/config.js` | Dashboard GUI: kontrol PC remote, WOL, monitoring beban, auto-revoke/watchdog profil Windows |

Tujuan awal (lihat `system_features_summary.md` "Future Implementations"): dashboard remote tunggal, WOL, telemetri hardware, auto-revoke user expired + sinkron penghapusan profil Windows, validasi NIM ke SIA, kategori akses "Mitra".

> Bila hendak diaktifkan: pisahkan deployment GAS (sudah ada `INVENTORY_SS_ID` sendiri), tambahkan autentikasi pada `gateway.js` & `InventoryAPI.gs`, dan aktifkan verifikasi TLS.
