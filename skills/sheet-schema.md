---
name: sheet-schema
description: >
  Skema resmi kolom Google Sheets untuk project lab komputer DTSL.
  Aktif saat menyebut nama kolom sheet, Request_ID, header Response,
  Mitra, Komputer, SW-List, Users, Config, findCol(), getIdx(),
  atau saat membuat/memodifikasi struktur data sheet manapun.
---

# Skema Sheet Resmi — DTSL Lab Komputer

## Nama Sheet (Wajib Tepat)
- `Response` → data internal (Staff / Mahasiswa)
- `Mitra` → data eksternal (Mitra)
- `Komputer` → status unit PC
- `SW-List` → daftar lisensi software
- `Users` → daftar user & role untuk notifikasi
- `Config` → konfigurasi terpusat (key-value)
- `Agenda` → daftar agenda yang telah atau akan dilaksanakan

## Primary Identifier
- Selalu gunakan `Request_ID` (dengan underscore, bukan spasi)

## Header Resmi Sheet `Response` (38 Kolom, Kiri ke Kanan)

| # | Header | Catatan Penting |
|---|--------|-----------------|
| 1 | `Timestamp` | Auto-filled saat form dikirim |
| 2 | `Email Address` | Email pribadi / kampus |
| 3 | `Nama` | Nama lengkap |
| 4 | `Phone` | Format link WhatsApp |
| 5 | `Email UGM` | Email untuk notifikasi approval |
| 6 | `NIM` | **BUKAN** `NIK/NIM` atau `NIM/NIP` |
| 7 | `Topik / Judul` | Perhatikan spasi di sekitar `/` |
| 8 | `Prodi` | **BUKAN** `Program Studi` |
| 9 | `Universitas` | Nama institusi |
| 10 | `Keperluan Penggunaan` | **Spasi, BUKAN underscore** |
| 11 | `Software` | Comma-separated |
| 12 | `Mulai Pemakaian` | Tanggal rencana mulai |
| 13 | `Akhir Pemakaian` | Tanggal rencana selesai |
| 14 | `Dosen Pembimbing / Pengampu` | Spasi di sekitar `/` |
| 15 | `Catatan Tambahan` | Opsional dari user |
| 16 | `Tipe Akses` | Sudah tidak digunakan → diganti `Request_Type` |
| 17 | `Computer UserName` | Username Windows |
| 18 | `Computer Hostname` | Nama host PC |
| 19 | `JOIN` | Auto-concat: `Username@Hostname` |
| 20 | `Surat Keterangan` | Link Google Drive |
| 21 | `Request_ID` | Primary identifier (underscore) |
| 22 | `Request_Type` | Borrow License / Cloud License / Lisensi + Komputer |
| 23 | `Needs_Computer` | Boolean: `TRUE` / `FALSE` |
| 24 | `Computer_Room_Preference` | Ruang Komputer 1 / Ruang Komputer 2 /Ruang Penelitian |
| 25 | `Preferred_Computer` | Nama unit PC yang diinginkan |
| 26 | `Status` | Lihat nilai valid di bawah |
| 27 | `Admin_Notes` | Catatan admin → tampil di email konfirmasi |
| 28 | `Approval_Date` | Tanggal admin memproses |
| 29 | `Assigned_Computer` | Unit PC yang dialokasikan |
| 30 | `Expiration_Date` | Tanggal kadaluarsa akses |
| 31 | `Seat_Expiration` | Kadaluarsa hak pakai unit PC lab |
| 32 | `Extension_Count` | Jumlah perpanjangan |
| 33 | `Activation_Key` | Kunci Borrow License |
| 34 | `Cleanup_Date` | `Expiration_Date + Grace_Period` (default 60 hari, dari Config) |
| 35 | `Progres Sebelumnya` | Catatan periode sebelumnya |
| 36 | `Target Selanjutnya` | Target periode berikutnya |
| 37 | `Kendala` | Hambatan yang dialami oleh user |
| 38 | `Gemini` | Hasil audit Gemini AI |

## Nilai Status yang Valid

| Nilai | Case | Keterangan |
|-------|------|------------|
| `ANTREAN` | UPPERCASE PENUH | Dalam antrean — wajib uppercase |
| `Pending - [Tahapan]` | Title Case | contoh: `Pending - Izin`, `Pending - Approval` |
| `Pending - Aktivasi` | Title Case | Pembayaran valid, menunggu setup admin |
| `Granted` | Title Case | Disetujui |
| `Rejected` | Title Case | Ditolak |
| `Revoked` | Title Case | Dicabut |
| `Expired` | Title Case | Kadaluarsa |
| `Renewed` | Title Case | Sudah diperpanjang (status lama) |

> **KRITIS**: Frontend mengirim `'Antrean'` (Title Case) → backend WAJIB
> normalisasi ke `'ANTREAN'` sebelum simpan ke sheet:
> ```javascript
> const normalized = (raw.toLowerCase() === 'antrean') ? 'ANTREAN' : raw;
> ```

## SW-List: Kolom `Installed_On`
- Isi: comma-separated hostname → `PC-LAB-01, PC-LAB-02`
- Terisi = hardware-locked, hanya unit tersebut yang tampil di form
- Kosong = software umum, tersedia di semua unit `Available`
- Source of truth untuk ketersediaan hardware-locked (bukan kolom `Software_Installed` di sheet Komputer)
