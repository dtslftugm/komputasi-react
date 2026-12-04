---
name: mitra-workflow
description: >
  Alur kerja permohonan Mitra (pengguna eksternal) DTSL dengan multi-tahap
  approval dan role-based notification. Aktif saat menyebut Mitra, Biro,
  Keuangan, Invoice, bukti bayar, magic link, konfirmasi pembayaran,
  SSO Internet, admin server, Pending - Izin, Pending - Invoice,
  Pending - Payment, Pending - Approval, Pending - Aktivasi, atau
  getEmailsByRole.
---

# Alur Kerja Mitra — DTSL Lab Komputer

## Overview
Permohonan Mitra (eksternal) masuk ke sheet `Mitra` dengan alur approval
multi-tahap yang melibatkan 4 peran: Biro, Keuangan, Admin Server, Admin
Komputer. Peran-peran tersebut tidak perlu login melalui dashboard — mereka
berinteraksi dengan sistem hanya melalui tombol yang dikirimkan bersama email
notifikasi. Hanya Admin Komputer yang wajib login menggunakan dashboard.

## Context & Tech Stack

- **Environment**: Google Apps Script (GAS) / Node.js
- **Database/Storage**: Google Sheets — sheet `Mitra` (data permohonan), sheet `Users` (data akun & role)
- **Main API Entrypoints**:
  - `apiKonfirmasiBayarValid` — dipanggil saat Keuangan klik magic link konfirmasi pembayaran
  - `upload-bukti.html` — halaman eksternal untuk Mitra upload bukti bayar (tanpa login)

## Prinsip Email

> **Setiap email notifikasi ke role manapun WAJIB menyertakan seluruh
> informasi yang telah diisi oleh Mitra** (nama, email, institusi, jangka
> waktu, dll.) agar penerima memiliki konteks lengkap tanpa perlu membuka
> dashboard.

> **WAJIB**: Selalu gunakan `getEmailsByRole(role)` — DILARANG hardcode email.
> Mendukung multiple penerima per role, hanya akun aktif.

> User Mitra akan selalu mendapatkan email update tentang progress
> permohonannya di setiap perpindahan status.

## Alur Status (State Machine)

### 1. `Pending - Izin` → Tahap Biro
- Biro mendapatkan notifikasi email lalu membuat & upload Surat Persetujuan
  Kadep menggunakan tombol upload di email
- **Trigger otomatis**: Email notifikasi ke role `keuangan` bahwa surat telah
  terbit dan invoice serta kode billing sudah dapat dibuat

### 2. `Pending - Invoice` → Tahap Keuangan
- Keuangan terbitkan Invoice serta Kode Bayar lalu upload melalui tombol link
  di notifikasi email
- **Trigger otomatis**: Status → `Pending - Payment` + email tagihan + link
  upload bukti ke Mitra

### 3. `Pending - Payment` → Tahap Mitra
- Mitra upload bukti bayar via halaman eksternal:
  `upload-bukti.html?id=...` (tanpa login, keamanan via Request_ID)
- **Trigger otomatis**: Status → `Pending - Approval` + email ke `keuangan`
  dengan tombol: **Lihat Bukti** dan **Konfirmasi Pembayaran Valid** (magic link)

### 4. `Pending - Approval` → Tahap Konfirmasi Keuangan
- Keuangan klik magic link `?path=konfirmasi-bayar-valid&id=...`
  (one-time: klik ulang saat status bukan `Pending - Approval` → tampilkan
  halaman informasi)
- **Trigger otomatis** via `apiKonfirmasiBayarValid`:
  - Status → `Pending - Aktivasi`
  - Email ke `admin server`: permohonan pembuatan akun SSO Internet, sertakan
    seluruh informasi Mitra secara lengkap. Sistem eksternal (admin server)
    yang akan mengirimkan credentials SSO Internet kepada Mitra secara
    langsung — bukan sistem DTSL.
    > **[TODO]**: Admin server akan diberikan tombol konfirmasi via email
    > (magic link) untuk memberitahu sistem bahwa credentials telah
    > dikirimkan ke Mitra, tanpa perlu login dashboard. Fitur ini belum
    > diimplementasi.
  - Email ke `admin`: notifikasi untuk menyiapkan unit komputer

### 5. `Pending - Aktivasi` → `Granted` → Tahap Finalisasi Admin
- Admin komputer siapkan unit
- Admin login Dashboard → proses Grant
- **Trigger otomatis**: Email ke Mitra berisi approval + credentials akses
  unit komputer dan lisensi software

## Role-Based Notification

| Role (sheet Users) | Fungsi dalam Alur Mitra |
|-------------------|------------------------|
| `biro` | Notifikasi buat Surat Persetujuan KaDep |
| `keuangan` | Terima notifikasi bukti bayar + tombol konfirmasi dana telah masuk |
| `admin server` | Terima permohonan pembuatan akun SSO Internet |
| `admin` | Admin Komputasi — siapkan unit & lakukan Grant |

## Email ke Admin Server (saat konfirmasi bayar valid)

**Subject**: `[PERMOHONAN AKUN INTERNET] Mitra: {Nama} ({Asal Institusi})`

Konten (dari sheet Mitra):
- Nama, Email Address, Phone, Asal Institusi, Jangka Waktu,
  Surat Persetujuan KaDep (link)

> Config key `ASK_INET` sudah **tidak digunakan**.
> Tambahkan staf ke sheet `Users` dengan role `admin server`.

## Email ke Admin Komputasi

**Subject**: `[MITRA SIAP DIPROSES] {Nama} — {Asal Institusi}`

Konten: notifikasi singkat bahwa pembayaran valid,
unit komputer perlu disiapkan sebelum Grant di Dashboard.

## Error Handling Email

**Checklist implementasi — WAJIB diterapkan pada setiap fungsi pengiriman email:**

- [ ] Implementasikan `try-catch` terisolasi per alamat email — error satu
      penerima tidak boleh memblokir penerima lain dalam role yang sama.
- [ ] Validasi hasil `getEmailsByRole(role)` sebelum melanjutkan. Jika
      hasilnya `[]` (kosong), jalankan urutan berikut **secara berurutan**:
  1. **Catat Log Error** dengan pesan eksplisit, contoh:
     `"Tidak ada akun aktif untuk role '${role}' — workflow Mitra #${id} terhenti"`
  2. **Kirim email alert ke `admin`** (role fallback) bahwa workflow terhenti
     karena role tujuan tidak memiliki akun aktif.
  3. **ABORT** — hentikan eksekusi dan **cegah pembaruan status sheet**.
     Biarkan status tetap di tahap saat ini agar bisa di-retry setelah
     akun role ditambahkan.

> **Catatan**: Pengecualian berlaku untuk role `admin` itu sendiri — jika
> `admin` kosong dan tidak ada fallback, cukup log error ke console/sheet
> log tanpa infinite loop.

## Billing & Durasi Mitra

**Kalkulasi billing (bulan)**: `ceil(Selisih_Hari / 30)`
- `Selisih_Hari` = selisih hari antara tanggal mulai dan tanggal akhir dari form
- Pembulatan ke atas menggunakan `Math.ceil`

**Frontend (UI)**:
- Jika durasi bukan kelipatan 30 → tampilkan modal konfirmasi
  "durasi dibulatkan untuk tagihan" → user harus klik Setuju dulu

**Backend**:
- `Expiration_Date` = gunakan `Exact_End_Date` dari input form **tanpa modifikasi**
- Pembulatan HANYA untuk kalkulasi Invoice/tarif billing yang sebelumnya
  sudah dikonfirmasikan kepada Mitra
