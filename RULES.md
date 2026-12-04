# Core Development Rules - Layanan Komputasi DTSL

This document contains "Golden Rules" that must be followed by all developers (human and AI) to ensure consistency and prevent regressions.

## 1. Strict Data Mapping
- **NO FUZZY MATCHING**: Never use fuzzy matching or automated "resilience" for header IDs, codes, or data keys.
- **Strict Headers**: Column headers in Google Sheets must match the code exactly (case-insensitive trim is allowed, but underscore vs space is NOT).
- **Failure over Guessing**: If a required header or data point is missing, the system MUST log an error or fail rather than attempting to guess or use a fallback.

## 2. Request Identification
- **Request_ID**: Always use `Request_ID` (with underscore) as the primary identifier.

## 3. Date Handling
- **Raw Objects**: Store dates as native `Date` objects in Google Sheets for system logic.
- **UI Formatting**: Use `dd-MMM-yyyy` for display.

## 4. Environment
- **Locale**: The system operates with Indonesian context, but code should handle standard Google Sheets locale behaviors.

## 5. Multi Sheet Name 
- **Sheet Name**: Always use `Response` as the sheet name for the internal data (internal Staff/Mahasiswa).
- **Sheet Name**: Always use `Mitra` as the sheet name for the external data (Mitra).

---

## 6. Daftar Header Kolom Resmi — Sheet `Response`

Berikut adalah daftar **resmi dan otoritatif** header kolom pada sheet `Response`, berurutan dari kiri ke kanan. Semua kode yang menggunakan `findCol()` atau `getIdx()` **wajib** menggunakan nama-nama ini secara tepat (boleh case-insensitive dengan trim, tapi spasi vs underscore **tidak boleh** tertukar).

| # | Nama Header | Keterangan |
|---|-------------|------------|
| 1 | `Timestamp` | Terisi otomatis saat formulir dikirim |
| 2 | `Email Address` | Email pribadi / kampus pengguna |
| 3 | `Nama` | Nama lengkap pengguna |
| 4 | `Phone` | Format link WhatsApp |
| 5 | `Email UGM` | Email utama untuk notifikasi persetujuan |
| 6 | `NIM` | Nomor Induk Mahasiswa / NIP staf. **BUKAN** `NIK/NIM` atau `NIM/NIP` |
| 7 | `Topik / Judul` | Judul penelitian / tugas (perhatikan spasi di sekitar garis miring) |
| 8 | `Prodi` | Program studi. **BUKAN** `Program Studi` |
| 9 | `Universitas` | Nama institusi asal |
| 10 | `Keperluan Penggunaan` | Tujuan penggunaan software. **Gunakan spasi, BUKAN underscore** |
| 11 | `Software` | Daftar software yang diminta, dipisahkan koma |
| 12 | `Mulai Pemakaian` | Tanggal rencana mulai pemakaian |
| 13 | `Akhir Pemakaian` | Tanggal rencana selesai pemakaian |
| 14 | `Dosen Pembimbing / Pengampu` | Nama dosen pembimbing / pengampu mata kuliah |
| 15 | `Catatan Tambahan` | Catatan tambahan dari pengguna |
| 16 | `Tipe Akses` | sudah tidak digunakan diganti dengan Request_Type |
| 17 | `Computer UserName` | Username Windows di komputer lab |
| 18 | `Computer Hostname` | Nama host PC untuk konfigurasi lisensi server |
| 19 | `JOIN` | Gabungan `Username@Hostname` (auto-concat) |
| 20 | `Surat Keterangan` | Tautan Google Drive ke dokumen pendukung |
| 21 | `Request_ID` | Identifikasi utama permohonan (format underscore) |
| 22 | `Request_Type` | contoh: Borrow License, Cloud License, Lisensi + Komputer |
| 23 | `Needs_Computer` | Nilai boolean: `TRUE` / `FALSE` |
| 24 | `Computer_Room_Preference` | contoh: Ruang Komputer 1, Ruang Penelitian |
| 25 | `Preferred_Computer` | Nama unit PC yang diinginkan pengguna |
| 26 | `Status` | Pending - [Tahapan] / Antrean / Granted / Rejected / Revoked / Expired |
| 27 | `Admin_Notes` | Catatan admin yang ditampilkan di email konfirmasi |
| 28 | `Approval_Date` | Tanggal admin memproses permohonan |
| 29 | `Assigned_Computer` | Unit PC yang akhirnya dialokasikan |
| 30 | `Expiration_Date` | Tanggal kadaluarsa akses lisensi software |
| 31 | `Seat_Expiration` | Tanggal kadaluarsa hak pakai unit komputer lab yang dialokasikan (hanya terisi jika ada komputer lab yang ditetapkan; "seat" = slot penggunaan unit PC, bukan kursi fisik) |
| 32 | `Extension_Count` | Jumlah perpanjangan yang sudah dilakukan |
| 33 | `Activation_Key` | Kunci aktivasi Borrow License yang diberikan admin |
| 34 | `Cleanup_Date` | Tanggal penghapusan data retensi — dihitung otomatis: `Expiration_Date + Grace_Period` hari (default 60 hari). Nilai `Grace_Period` dapat diubah di sheet **Config** dengan key `Grace_Period`. Trigger harian akan menjalankan cleanup data jika tanggal ini sudah terlewati. |
| 35 | `Progres Sebelumnya` | Catatan progres periode sebelumnya (alur perpanjangan) |
| 36 | `Target Selanjutnya` | Target periode berikutnya (alur perpanjangan) |
| 37 | `Kendala` | Kendala / hambatan yang dicatat pengguna |
| 38 | `Gemini` | Kolom hasil audit Gemini AI |

> **Aturan penting yang berlaku dari tabel ini:**
> - Gunakan `NIM`, bukan `NIK` atau `NIM/NIP`
> - Gunakan `Prodi`, bukan `Program Studi`
> - Gunakan `Keperluan Penggunaan` (dengan spasi), bukan `Keperluan_Penggunaan`
> - Gunakan `Topik / Judul` (perhatikan spasi di sekitar garis miring)
> - Nilai `Status` menggunakan awalan Pending, atau Title Case: `Granted`, `Rejected`, `Revoked`, `Expired`, `Antrean`

---

## 7. String Normalization (Identity & Matching)

Untuk menjaga konsistensi perbandingan string pada proses backend dan frontend (terutama untuk mendeteksi *Returning User*), wajib menggunakan format normalisasi berikut:

- **NIM**: `nim.replace(/\s/g, '').toUpperCase()`
  - Hapus semua spasi.
  - Ubah ke huruf besar (Uppercase).
  - *Kecuali* untuk keperluan pure text search (seperti di admin search bar), yang mana menggunakan `toLowerCase()` diperbolehkan.
- **Topik / Judul**: `topik.trim().toLowerCase().substring(0, 100)`
  - Hapus spasi di awal dan akhir (Trim).
  - Ubah ke huruf kecil (Lowercase).
  - Batasi panjang maksimal 100 karakter untuk efisiensi memory dan perbandingan.

---

## 8. Pola Pengiriman Form untuk Backend Google Apps Script (GAS)

> **Berlaku untuk semua aplikasi dengan frontend eksternal (GitHub Pages, dll.) yang berkomunikasi dengan GAS via JSONP.**

### 8.1 Masalah Inheren: Timeout JSONP vs Waktu Eksekusi GAS

GAS yang dipanggil via JSONP (`<script>` tag GET request) memiliki karakteristik yang **sering menyebabkan timeout palsu**:

| Komponen Waktu GAS | Estimasi Durasi |
|---|---|
| Cold start GAS (jika belum aktif) | 5–20 detik |
| `LockService.waitLock()` | 0–15 detik |
| Operasi tulis ke Google Sheets | 1–3 detik |
| Pengiriman email notifikasi (`MailApp.sendEmail`) | 3–8 detik |
| **Total kemungkinan** | **9–46 detik** |

Akibatnya: **data berhasil tersimpan di sheet, tapi browser menerima error timeout** karena respons GAS tidak kembali tepat waktu. User mengira pengiriman gagal, padahal sebenarnya sukses.

### 8.2 Solusi: Pola "Fire-and-Verify"

Pisahkan proses **penyimpanan data** dari proses **konfirmasi ke user**. Saat timeout, sistem tidak langsung menyerah — melainkan melakukan polling verifikasi untuk memastikan apakah data sudah masuk ke sheet.

**Alur lengkap:**

```
User klik Submit
  │
  ├─→ JSONP submitRequest (timeout = 35s, bukan 20s)
  │     │
  │     ├─ Berhasil < 35s → proceedWithFiles() → showSuccessModal ✅
  │     │
  │     └─ TIMEOUT
  │           │
  │           └─→ pollVerifySubmission()
  │                 [polling 6x, interval 4 detik, delay awal 5 detik]
  │                 │
  │                 ├─ Data DITEMUKAN → showSuccessModal ✅
  │                 │
  │                 └─ Tidak ditemukan setelah 6x
  │                       │
  │                       └─→ fireAndForgetSubmit()
  │                             [POST no-cors, fire-and-forget]
  │                             └─ showSuccessModal + pesan ⚠️ "cek email" ✅
```

### 8.3 Cara Verifikasi Tanpa Kolom Tambahan

Gunakan **composite key yang sudah ada di sheet**: `NIM` (atau `Email`) + window `Timestamp`.

**Prinsip:**
- Browser mencatat waktu tepat sebelum setiap percobaan kirim (`submissionStartTime`)
- Backend mencari entri di 30 baris terakhir yang cocok NIM/email **dan** timestamp-nya masuk window

**Konfigurasi window yang direkomendasikan:**
```
windowStart = submissionStartTime - 2 menit   (toleransi clock skew)
windowEnd   = submissionStartTime + 10 menit  (buffer GAS cold start + lock + email)
```

> **Penting:** Gunakan kolom yang sudah ada di sheet sebagai identifier (`NIM`, `Email Address`, `Timestamp`). **Jangan tambahkan kolom baru** seperti `Client_Request_ID` — lebih kompleks dan memerlukan perubahan schema.

### 8.4 Aturan Kritis: `submissionStartTime` Harus Lokal per Percobaan

**SALAH** — timestamp dibuat sekali di outer scope:
```javascript
// ❌ Jika user retry 1-2 jam kemudian via dialog, timestamp sudah stale
var submissionStartTime = new Date().toISOString(); // Dibuat SEKALI

function attemptSubmission() {
    // submissionStartTime sudah lama saat retry terjadi
    pollVerifySubmission(formData, submissionStartTime, callback);
}
```

**BENAR** — timestamp dibuat ulang setiap percobaan:
```javascript
// ✅ Setiap percobaan (termasuk retry) selalu menggunakan waktu yang akurat
function attemptSubmission() {
    var submissionStartTime = new Date().toISOString(); // Fresh setiap kali

    // ... kirim request ...
    // Jika timeout:
    pollVerifySubmission(formData, submissionStartTime, callback);
}
```

Alasannya: user bisa menunda klik "Retry" di dialog selama berjam-jam (tab browser tidak ditutup, user melakukan aktivitas lain). Saat mereka akhirnya klik "Ya", `attemptSubmission()` dipanggil rekursif — dan window verifikasi harus mengacu ke waktu **percobaan baru** tersebut, bukan waktu percobaan pertama yang sudah lama berlalu.

### 8.5 Pengiriman Email: Non-Blocking

Bungkus `MailApp.sendEmail()` atau `GmailApp.sendEmail()` dalam `try-catch` terpisah agar error atau kelambatan email **tidak menggagalkan atau memperlambat response** ke frontend:

```javascript
// ✅ Benar: email non-blocking
SpreadsheetApp.flush(); // Pastikan data tersimpan dulu
return { success: true, requestId: requestId }; // Kembalikan response segera

// Kirim email setelah data tersimpan — error email tidak boleh memblokir
try {
  sendNotificationEmails(rowData, fileUrl, headers);
} catch (emailErr) {
  console.error('Email error (non-blocking):', emailErr);
}
```

> **Atau**: Gunakan `ScriptApp.newTrigger().timeBased().after(1000).create()` untuk menjalankan email di trigger terpisah, sepenuhnya memisahkan waktu eksekusi email dari response HTTP.

### 8.6 Ringkasan Konfigurasi Optimal untuk GAS + JSONP

| Parameter | Nilai Lama | Nilai yang Direkomendasikan | Alasan |
|---|---|---|---|
| Timeout JSONP di browser | 20 detik | **35 detik** | Memberi ruang GAS cold start |
| `LockService.waitLock()` di GAS | 15 detik | **15 detik** (pertahankan) | Sudah cukup |
| Email di dalam response handler | Sinkron (blocking) | **Async / try-catch** | Tidak memperlambat response |
| Gemini audit di dalam submit | Sinkron | **Trigger terpisah** | Bisa >30 detik |
| Window verifikasi polling | — | **-2 menit / +10 menit** | Sesuai karakteristik GAS |
| Jumlah polling attempt | — | **6x @ 4 detik** (+ delay 5 detik awal) | Total max ~34 detik |

---

## 9. Status `ANTREAN` — Normalisasi Huruf Kapital

Nilai status `ANTREAN` **wajib disimpan dalam huruf kapital penuh** di kolom `Status` sheet `Response`.

**Latar belakang:** Frontend mengirim `status: 'Antrean'` (Title Case), sementara deteksi `hasActiveQueue` di backend mencari string `'ANTREAN'` (uppercase). Tanpa normalisasi, antrean tidak akan pernah terdeteksi.

**Implementasi normalisasi di GAS:**
```javascript
// Di submitTextData(), sebelum setVal('Status', ...):
const rawStatus = reg.status || (reg.preferredComputer === 'ANTREAN' ? 'ANTREAN' : 'Pending');
const normalizedStatus = (rawStatus.toLowerCase() === 'antrean') ? 'ANTREAN' : rawStatus;
setVal('Status', normalizedStatus);
```

**Nilai Status yang valid:**

| Nilai | Huruf | Keterangan |
|---|---|---|
| `ANTREAN` | Uppercase penuh | Permohonan dalam antrean |
| `Pending - [Tahapan]` | Title Case | Menunggu verifikasi admin (contoh: `Pending - Izin`, `Pending - Approval`) |
| `Pending - Aktivasi` | Title Case | Pembayaran valid (dikonfirmasi keuangan), menunggu admin server & komputer menyiapkan akses |
| `Granted` | Title Case | Disetujui |
| `Rejected` | Title Case | Ditolak |
| `Revoked` | Title Case | Dicabut |
| `Expired` | Title Case | Kadaluarsa |
| `Renewed` | Title Case | Sudah diperpanjang (status lama) |

---

## 10. Arsitektur Alur Kerja Mitra (Decoupled Workflow)

Permohonan dari tipe pengguna eksternal (masuk ke sheet `Mitra`) memiliki alur persetujuan dan notifikasi yang terpisah (*decoupled*) ke dalam beberapa tahapan status (*state*) untuk memfasilitasi peran fungsional spesifik (Biro, Keuangan, Admin, dan Pemohon):

1. **`Pending - Izin` (Tahap Biro)**:
   - Admin/Biro membuat dan mengunggah **Surat Persetujuan Kadep**.
   - **Trigger/Aksi**: Notifikasi email secara otomatis dikirim ke peran Keuangan bahwa surat sudah terbit dan tagihan dapat dibuat.
2. **`Pending - Invoice` (Tahap Keuangan)**:
   - Staf Keuangan/Admin menerbitkan dan mengunggah **Invoice Tagihan & Kode Bayar**.
   - **Trigger/Aksi**: Sistem secara otomatis mengubah status menjadi `Pending - Payment` dan langsung mengirimkan email tagihan beserta tautan khusus kepada Mitra.
3. **`Pending - Payment` (Tahap Mitra)**:
   - Mitra melakukan pembayaran dan mengunggah bukti secara mandiri melalui halaman eksternal terpisah (`upload-bukti.html?id=...`). Halaman ini diakses tanpa sistem *login*, mengandalkan keamanan URL parameter `Request_ID`.
   - **Trigger/Aksi**: Setelah bukti bayar sukses diunggah ke Google Drive, status naik menjadi `Pending - Approval`. Email dikirimkan ke Keuangan dengan dua tombol: **Lihat Bukti** dan **Konfirmasi Pembayaran Valid** (magic link, tanpa login).
4. **`Pending - Approval` (Tahap Konfirmasi Keuangan)**:
   - Staf Keuangan memverifikasi kesesuaian bukti bayar tanpa perlu login ke dashboard.
   - **Trigger/Aksi**: Keuangan mengklik tombol **Konfirmasi Pembayaran Valid** di email (magic link `?path=konfirmasi-bayar-valid&id=...`). Sistem mengubah status menjadi `Pending - Aktivasi`, lalu secara otomatis mengirimkan:
     - Email permohonan akun SSO Internet ke **Admin Server** (Config key: `ASK_INET`)
     - Email notifikasi singkat ke **Admin Komputer** (`getEmailsByRole('admin')`) untuk menyiapkan unit
   - Link bersifat *one-time*: klik ulang saat status bukan `Pending - Approval` menampilkan halaman informasi.
5. **`Pending - Aktivasi` → `Granted` (Tahap Finalisasi Admin)**:
   - Admin server menyiapkan akun internet SSO (credentials dikirim langsung ke Mitra via sistem tersendiri).
   - Admin komputer menyiapkan unit yang akan digunakan.
   - Admin login ke Dashboard dan melakukan proses *Grant* setelah semua siap.
   - **Trigger/Aksi**: Sistem mengirimkan email persetujuan akses beserta *credentials* (AnyDesk / Activation Key) kepada Mitra.

### 10.1 Pencarian Email Berbasis Role (Role-Based Notification)
Peringatan email untuk internal (Biro/Keuangan) **TIDAK BOLEH** menggunakan string *hardcode*. Anda **wajib** menggunakan helper `getEmailsByRole(role)` (contoh: `getEmailsByRole('biro')`) yang secara dinamis mengambil daftar alamat email aktif dari sheet `Users` berdasarkan kolom `Role`.

### 10.2 Pembulatan Durasi dan Logika Billing Mitra
Khusus untuk permohonan bertipe Mitra, durasi sewa dihitung berdasarkan jumlah bulan (1 bulan = 30 hari). Sistem membulatkan jumlah durasi pemakaian aktual ke atas (`Math.ceil`) untuk keperluan *billing*.
- **Aturan Frontend (UI)**: Jika hari yang dipilih (misal: 40 hari) bukan kelipatan genap 30, Frontend (`app.js`) **WAJIB** menahan proses kirim (*submit*) dan menampilkan *modal dialog konfirmasi* yang menginformasikan bahwa durasi akan dibulatkan ke atas untuk tagihan (misal: 40 hari -> tagihan 2 bulan / 60 hari). Permohonan hanya dapat dilanjutkan jika pengguna telah menekan tombol Setuju.
- **Aturan Backend**: Masa Berlaku aktual (*Expiration Date*) yang dialokasikan di dalam sistem tetap mengacu secara absolut pada **Tanggal Akhir** yang dipilih oleh pengguna di form pendaftaran, bukan hasil pembulatan *billing*. Pembulatan hanya berlaku untuk tarif tagihan di Invoice.

### 10.3 Notifikasi Pembuatan Akun Internet SSO (role `admin server`)

Karena penggunaan lisensi oleh Mitra mensyaratkan login SSO Internet terlebih dahulu, sistem secara otomatis mengirim **email permohonan pembuatan akun akses internet** kepada Admin Server **setelah keuangan mengkonfirmasi bukti bayar valid**.

- **Trigger**: Keuangan mengklik tombol **Konfirmasi Pembayaran Valid** di email → fungsi `apiKonfirmasiBayarValid` dipanggil.
- **Role Lookup**: `getEmailsByRole('admin server')` — tambahkan baris di sheet `Users` dengan role `admin server`. Mendukung lebih dari satu admin server.
- **Penerima Email**: Semua akun aktif dengan role `admin server` di sheet `Users`. Jika tidak ada, pengiriman dilewati secara diam-diam.
- **Konten Email** yang dikirimkan ke Admin Server:

  | Field | Kolom Sumber (Sheet `Mitra`) |
  |---|---|
  | Nama | `Nama` |
  | Email Address | `Email Address` |
  | Phone | `Phone` |
  | Asal Institusi | `Asal Institusi` |
  | Jangka Waktu | `Jangka Waktu` |
  | Surat Persetujuan KaDep | `Surat Persetujuan Kadep` (link) |

- **Subject Email**: `[PERMOHONAN AKUN INTERNET] Mitra: {Nama} ({Asal Institusi})`
- **Error Handling**: Dibungkus `try-catch` per email — error satu penerima tidak memblokir penerima lainnya.

> **Catatan migrasi**: Config key `ASK_INET` sudah **tidak digunakan**. Tambahkan staf admin server langsung ke sheet `Users` dengan role `admin server`.

### 10.4 Notifikasi Admin Komputasi (role `admin`)

Bersamaan dengan pengiriman email ke admin server, sistem mengirimkan notifikasi singkat ke seluruh Admin Komputasi yang bertugas menyiapkan unit komputer.

- **Trigger**: Sama — saat keuangan klik tombol konfirmasi (fungsi `apiKonfirmasiBayarValid`).
- **Role Lookup**: `getEmailsByRole('admin')` — role `admin` = **Admin Komputasi** (bukan admin server). Case-insensitive, hanya akun berstatus aktif.
- **Konten**: Notifikasi singkat bahwa pembayaran Mitra sudah valid dan unit komputer perlu disiapkan sebelum admin melakukan proses Grant di Dashboard.
- **Subject Email**: `[MITRA SIAP DIPROSES] {Nama} — {Asal Institusi}`

> **Ringkasan perbedaan role** untuk alur Mitra (semua dikelola di sheet `Users`):
>
> | Role | Fungsi dalam alur Mitra |
> |---|---|
> | `biro` | Menerima notifikasi untuk membuat Surat Persetujuan KaDep |
> | `keuangan` | Menerima notifikasi bukti bayar + tombol konfirmasi |
> | `admin server` | Menerima permohonan pembuatan akun SSO Internet |
> | `admin` | Admin Komputasi — menerima notifikasi untuk menyiapkan unit & melakukan Grant |

---

## 11. Manajemen Lisensi & Mapping Komputer (Hardware-Locked)

Beberapa lisensi software bersifat eksklusif / *hardware-locked* sehingga **hanya bisa digunakan di unit komputer tertentu**. Sistem mengakomodasi ini dengan mekanisme mapping *terbalik* dari sheet `SW-List` ke `Komputer`.

### 11.1 Kolom `Installed_On` di Sheet `SW-List`

Daripada mengisi kolom `Software_Installed` di 95 baris sheet `Komputer` (yang sulit dimaintain), mapping direlasikan dari sisi sheet `SW-List` menggunakan kolom **`Installed_On`**.

- **Format Data**: Berisi string *comma-separated* *Hostname* / Nama Komputer (contoh: `PC-LAB-01, PC-LAB-02`).
- **Software Hardware-Locked**: Jika kolom `Installed_On` terisi, sistem akan memblokir unit komputer lain, dan **hanya menampilkan unit yang spesifik tercantum** di form frontend saat pengguna memilih software tersebut.
- **Software Umum (Cloud/Server/Free)**: Biarkan kolom `Installed_On` **KOSONG**. Sistem akan menganggap software tersebut tersedia di semua unit komputer laboratorium yang statusnya `Available`.
- **Validasi Frontend**: Jika pengguna memilih *lebih dari satu* software bertipe *hardware-locked* sekaligus, sistem akan menolak pilihan tersebut karena membutuhkan lebih dari satu unit komputer fisik yang berbeda.

### 11.2 Penanganan Kapasitas Penuh (Queue Fallback)

Jika seorang pengguna memilih software *hardware-locked*, namun seluruh unit komputer spesifik yang terkait (berdasarkan `Installed_On`) sedang berstatus **In Use** / Penuh:
1. Sistem akan menampilkan layar "Unit Komputer Khusus Tidak Tersedia" yang bersifat informatif dengan menyebutkan nama software dan unit terkait.
2. Pengguna tidak akan dibiarkan *stuck*, melainkan diberikan dua opsi tindakan:
   - **Mendaftar Antrean (`ANTREAN`)**: Memungkinkan permohonan masuk ke sistem untuk diproses (*Grant*) saat unit tersebut kembali *Available*.
   - **Memilih Software Lain**: Membersihkan pilihan saat ini jika pengguna berubah pikiran.

> **Catatan**: Kolom `Software_Installed` pada sheet `Komputer` tetap ada, namun hanya bersifat opsional (informasional) atau digunakan untuk keperluan teknis/maintenance tertentu. Sumber kebenaran (*source of truth*) untuk ketersediaan aplikasi *hardware-locked* di frontend adalah kolom `Installed_On` pada sheet `SW-List`.

---

## 12. Kebijakan File (No New Files)
- **TIDAK BOLEH MEMBUAT FILE BARU**: Dilarang keras membuat file `.gs` baru di dalam repositori ini. Semua fungsi baru, perubahan logika, helper, dan kode backend wajib diintegrasikan ke dalam file-file yang sudah ada (`Admin.gs`, `API.gs`, `Trigger.gs`, `Config.gs`, `Utils.gs`, `GeminiAuditor.gs`). Hal ini penting untuk menjaga agar integrasi manifest `appsscript.json` tetap bersih dan terhindar dari file yatim piatu (*orphaned files*).

---

## 13. Kebijakan Efisiensi I/O Spreadsheet (Concurrency & Performance)
Untuk mencegah masalah *timeout* Google Apps Script (>30 detik) dan meminimalkan *spreadsheet locking*, setiap pengembang wajib mematuhi aturan optimasi I/O berikut:

- **Hindari Pembacaan Sheet Berulang (Single-Pass Load Pattern)**: Dilarang keras melakukan `.getDataRange().getValues()` berkali-kali di dalam loop atau di dalam sub-fungsi pendukung. Membaca data sheet harus dilakukan secara terpusat **satu kali** di fungsi utama (entri request/API).
- **Gunakan Pola Passing preloadedContext**: Teruskan referensi sheet dan data array yang telah dimuat di awal fungsi ke fungsi turunan melalui parameter `preloadedContext` (misal: `preloadedContext = { kompSheet, kData, respSheet, rData }`).
- **Lookup Kompleksitas O(1) via logCtx**: Di dalam pencatatan log aktivitas, jangan lakukan lookup baris bertingkat menggunakan loop jika data user sudah tersedia. Gunakan parameter penampung `logCtx` untuk langsung menyuplai Nama, NIM, Prodi, Email, dan data relevan lainnya guna menghindari pemindaian sheet ribuan baris.
- **Pengecualian**: Sub-fungsi harus menyediakan jalur fallback (membaca sheet secara manual jika parameter preloaded tidak diberikan) untuk menjaga kompatibilitas dengan pemanggil lama.


