---
name: coding-conventions
description: >
  Konvensi penulisan kode untuk semua project DTSL. Aktif setiap kali
  membuat, memodifikasi, atau mereview kode apapun — GAS, JavaScript,
  Node.js, atau HTML. Juga aktif saat membuat atau memodifikasi
  Google Sheets, tabel, atau struktur data tabular.
---

# Konvensi Kode & Data — DTSL

## Penamaan Variabel & Function
- Gunakan **Bahasa Inggris** untuk semua nama variabel, function, dan parameter
- Variabel & function: `camelCase` → contoh: `userCount`, `calculateTotal()`, `computerName`
- Konstanta: `UPPER_SNAKE_CASE` → contoh: `MAX_DURATION`, `BASE_URL`
- Class / constructor: `PascalCase` → contoh: `MitraRequest`, `UserRole`

### Migrasi Bertahap
- Konvensi English berlaku untuk **semua kode baru**
- Kode lama yang masih menggunakan Bahasa Indonesia **jangan diubah otomatis**
  kecuali user secara eksplisit meminta refactor
- Saat mengerjakan file yang berisi nama variabel Indonesia, **berikan notifikasi serta bagian-bagian yang terdampak** kepada user, contoh: _"Saya menemukan variabel berbahasa Indonesia (`jumlahPengguna`) di file ini — apakah ingin saya rename sekalian, atau biarkan dulu?"_

## Format Tanggal & Waktu
- Tampilan UI: `dd-MMM-yyyy` → contoh: `22-Agu-2026`
- Format waktu: 24 jam → contoh: `14:30`
- Simpan ke Sheets: native `Date` object (bukan string)

## Konvensi Google Sheets
- Nama kolom: HURUF KAPITAL SEMUA → contoh: `NAMA`, `TANGGAL MASUK`
- Header baris pertama selalu di-freeze
- Angka: simpan sebagai raw `number` object (desimal titik, standar JS/GAS) → contoh: `1250000.50`
  - Format tampilan (`1.250.000,50`) **hanya diterapkan di front-end**
  - DILARANG menyimpan angka sebagai string terformat — wajib sanitize sebelum kalkulasi jika terpaksa membaca string

## String Normalization
- **NIM**: `nim.replace(/\s/g, '').toUpperCase()`
- **Topik / Judul**: `topik.trim().toLowerCase().substring(0, 100)`
- Pure text search (admin bar): `toLowerCase()` diperbolehkan

## Strict Matching — DILARANG Fuzzy
- Header Sheets harus cocok PERSIS dengan kode (case-insensitive trim OK)
- Underscore vs spasi TIDAK BOLEH ditukar
- Jika header/data tidak ditemukan: log error atau fail — JANGAN guess/fallback
