/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL - Gemini Document Auditor
 * VERSION: 2.0 (Decisions API — gemini-decision-1)
 * UPDATED: 2026-11-29
 * ======================================================================
 *
 * ARSITEKTUR BARU (v2.0):
 *   - Menggunakan Gemini Decisions API (gemini-decision-1) via endpoint
 *     POST https://generativelanguage.googleapis.com/v1beta/decisions
 *   - Mengevaluasi 6 pertanyaan biner secara paralel dalam satu forward
 *     pass (0 output tokens) → latency turun drastis dari ~15–30 detik
 *     menjadi ~2–5 detik.
 *   - Aturan validasi dipusatkan di VALIDATION_RULES (getValidationRules())
 *     bukan di dalam prompt teks bebas — lebih mudah di-maintain.
 *   - Mendukung "Opsi C": jika fileData dikirim dari payload upload
 *     (base64 sudah ada di memori GAS), audit langsung menggunakan data
 *     tersebut tanpa round-trip GAS → Drive → GAS yang tidak perlu.
 * ======================================================================
 */


// =====================================================================
//  VALIDATION RULES
//  Fungsi ini mengembalikan array konfigurasi aturan validasi.
//  Setiap entri menjadi SATU pertanyaan biner (noul) ke Decisions API.
//
//  Properti:
//    key               - ID unik pertanyaan (maks 64 karakter [A-Za-z0-9_-])
//    type              - Selalu 'noul' (Yes/No binary question)
//    instructions      - Teks pertanyaan yang dikirim ke API
//    violationThreshold- Batas skor pelanggaran
//    invertLogic       - true  → pelanggaran saat skor < threshold (kondisi TIDAK terpenuhi)
//                        false → pelanggaran saat skor > threshold (kondisi buruk TERDETEKSI)
//    onlyForRoomPref   - (opsional) Aturan hanya berlaku untuk pilihan ruangan tertentu
//    errorCode         - Kode pelanggaran untuk logging
//    feedbackMessage   - Pesan feedback dalam Bahasa Indonesia untuk user
// =====================================================================
function getValidationRules(userTitle, userRoomPref) {
  const today = Utilities.formatDate(new Date(), 'GMT+7', 'dd MMMM yyyy');

  return [
    {
      key: 'title_match',
      type: 'noul',
      instructions:
        'Apakah judul penelitian atau topik yang tertulis di dalam dokumen ini ' +
        'identik atau memiliki kesamaan konteks yang kuat dengan judul berikut: "' +
        userTitle + '"?',
      violationThreshold: 0.30,
      invertLogic: true, // pelanggaran saat skor RENDAH → judul tidak match
      errorCode: 'TITLE_MISMATCH',
      feedbackMessage:
        'Judul penelitian di dalam dokumen tidak sesuai dengan judul yang Anda ' +
        'inputkan pada formulir pendaftaran ("' + userTitle + '"). Pastikan judul ' +
        'di surat keterangan identik atau memiliki konteks yang sama dengan judul ' +
        'yang Anda daftarkan.'
    },
    {
      key: 'has_expiry_date',
      type: 'noul',
      instructions:
        'Apakah dokumen ini mencantumkan tanggal kedaluwarsa atau masa berlaku ' +
        'surat secara eksplisit, minimal menyebutkan bulan dan tahun berakhirnya?',
      violationThreshold: 0.30,
      invertLogic: true, // pelanggaran saat skor RENDAH → tidak ada masa berlaku
      errorCode: 'NO_EXPIRY_DATE',
      feedbackMessage:
        'Dokumen tidak mencantumkan masa berlaku surat secara jelas. Surat ' +
        'keterangan wajib memiliki keterangan tanggal berakhir (minimal bulan ' +
        'dan tahun). Minta dosen/instansi untuk menambahkan keterangan ini.'
    },
    {
      key: 'is_expired',
      type: 'noul',
      instructions:
        'Berdasarkan tanggal hari ini yaitu ' + today + ', apakah masa berlaku ' +
        'dokumen ini sudah kedaluwarsa atau sudah melewati tanggal berakhirnya?',
      violationThreshold: 0.75,
      invertLogic: false, // pelanggaran saat skor TINGGI → sudah expired
      errorCode: 'DOCUMENT_EXPIRED',
      feedbackMessage:
        'Masa berlaku surat keterangan Anda sudah habis (dievaluasi per tanggal ' +
        today + '). Harap perbarui surat keterangan dari dosen atau instansi ' +
        'pembimbing Anda sebelum mengajukan permohonan kembali.'
    },
    {
      key: 'has_signature',
      type: 'noul',
      instructions:
        'Apakah pada dokumen ini tampak tanda tangan (baik berupa goresan tanda tangan basah, tanda tangan digital/scan, paraf, maupun QR code pengesahan) pada bagian tanda tangan atau pengesahan (khususnya pada bagian Dosen Pembimbing dan Pemohon)?',
      violationThreshold: 0.20,
      invertLogic: true, // pelanggaran saat skor RENDAH (< 0.20) → tidak ada tanda tangan
      errorCode: 'NO_SIGNATURE',
      feedbackMessage:
        'Dokumen tidak memiliki tanda tangan, stempel resmi, atau QR Code TTE ' +
        'yang valid. Surat keterangan harus ditandatangani dan/atau distempel oleh ' +
        'pihak yang berwenang (dosen pembimbing, kepala departemen, atau pejabat ' +
        'instansi terkait).'
    },
    {
      key: 'fraud_indicator',
      type: 'noul',
      instructions:
        'Apakah dokumen ini menunjukkan tanda-tanda manipulasi atau pemalsuan, ' +
        'seperti inkonsistensi font yang tidak wajar, teks yang terlihat ditempel ' +
        'secara digital di atas dokumen asli, atau anomali visual mencurigakan lainnya?',
      violationThreshold: 0.75,
      invertLogic: false, // pelanggaran saat skor TINGGI → terdeteksi fraud
      errorCode: 'FRAUD_INDICATOR',
      feedbackMessage:
        'Sistem mendeteksi kemungkinan anomali atau manipulasi pada dokumen Anda. ' +
        'Admin akan melakukan verifikasi manual lebih lanjut sebelum permohonan ' +
        'dapat diproses. Pastikan dokumen yang Anda unggah adalah dokumen asli.'
    },
    {
      key: 'remote_access_conflict',
      type: 'noul',
      instructions:
        'Apakah di dalam dokumen ini terdapat klausul atau pernyataan yang secara ' +
        'aktif melarang penggunaan akses remote desktop — misalnya frase ' +
        '"tidak diizinkan untuk menggunakan akses remote desktop" atau sejenisnya — ' +
        'yang TIDAK dicoret atau dibatalkan secara tertulis?',
      violationThreshold: 0.75,
      invertLogic: false,              // pelanggaran saat skor TINGGI
      onlyForRoomPref: 'Ruang Penelitian', // hanya relevan untuk ruangan ini
      errorCode: 'REMOTE_ACCESS_CONFLICT',
      feedbackMessage:
        'Terdapat kontradiksi: Anda memilih "Ruang Penelitian" yang secara ' +
        'eksklusif menyediakan akses remote desktop, namun dokumen Anda memuat ' +
        'klausul yang melarang penggunaan akses remote. Harap minta surat ' +
        'keterangan yang sesuai kepada dosen/instansi pembimbing, ' +
        'atau pilih ruangan lain.'
    }
  ];
}


// =====================================================================
//  CORE: Panggil Gemini Decisions API
//
//  Parameter:
//    apiKey      - Kunci API dari sheet Config
//    base64Data  - String base64 dari file (PDF/gambar)
//    mimeType    - MIME type file (misal 'application/pdf')
//    contextText - Object { keperluan, roomPref, userTitle }
//    userRoomPref- String pilihan ruangan user (untuk filter aturan)
//    userTitle   - Judul penelitian dari formulir
//
//  Return: Object response dari API { answers: { key: { noul: float } } }
//          atau { error: true, statusCode: number, message: string } jika gagal.
// =====================================================================
function callDecisionsAPI(apiKey, base64Data, mimeType, contextText, userRoomPref, userTitle) {
  // Tambahkan ?key= pada URL dan header x-goog-api-key untuk kompatibilitas penuh dengan UrlFetchApp di GAS
  const DECISIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/decisions?key=' + encodeURIComponent(apiKey);

  const rules = getValidationRules(userTitle, userRoomPref);

  // Build questions — filter aturan yang tidak berlaku untuk pilihan ruangan user
  const questions = {};
  rules.forEach(function (rule) {
    if (rule.onlyForRoomPref && (userRoomPref || '').toString().trim() !== rule.onlyForRoomPref) {
      return; // Lewati aturan yang tidak relevan dengan pilihan ruangan
    }
    questions[rule.key] = {
      type: rule.type,
      instructions: rule.instructions
    };
  });

  const contextualNote =
    'Konteks formulir pendaftaran yang diisi oleh pemohon:\n' +
    '- Keperluan Penggunaan: "' + (contextText.keperluan || '-') + '"\n' +
    '- Ruangan yang Dipilih: "' + (contextText.roomPref || '-') + '"\n' +
    '- Judul/Topik Penelitian yang Diinput: "' + (contextText.userTitle || '-') + '"';

  // Sanitasi base64: hapus prefix data URI jika ada (misal data:application/pdf;base64,) dan spasi/newline
  let cleanBase64 = (base64Data || '').toString().trim();
  if (cleanBase64.indexOf(',') !== -1) {
    cleanBase64 = cleanBase64.split(',')[1];
  }
  cleanBase64 = cleanBase64.replace(/\s+/g, '');

  // Tentukan content block type untuk Decisions API (Interactions API schema)
  const isImage = mimeType && mimeType.indexOf('image/') !== -1;
  const mediaType = isImage ? 'image' : 'document';

  const payload = {
    model: 'gemini-decision-1',
    input: [
      {
        type: mediaType,
        data: cleanBase64,
        mime_type: mimeType || 'application/pdf'
      },
      {
        type: 'text',
        text: contextualNote
      }
    ],
    questions: questions
  };

  const options = {
    method: 'post',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  let response;
  try {
    response = UrlFetchApp.fetch(DECISIONS_URL, options);
  } catch (fetchErr) {
    console.error('UrlFetchApp fetch exception: ' + fetchErr.toString());
    return {
      error: true,
      statusCode: 0,
      message: 'Fetch exception: ' + fetchErr.toString()
    };
  }

  let resCode = response.getResponseCode();
  let resText = response.getContentText();

  // Fallback: Jika 404 dengan model 'gemini-decision-1', coba dengan prefix 'models/gemini-decision-1'
  if (resCode === 404 && payload.model === 'gemini-decision-1') {
    console.warn("Mencoba fallback model name: 'models/gemini-decision-1'...");
    payload.model = 'models/gemini-decision-1';
    options.payload = JSON.stringify(payload);
    try {
      response = UrlFetchApp.fetch(DECISIONS_URL, options);
      resCode = response.getResponseCode();
      resText = response.getContentText();
    } catch (retryErr) {
      console.error('Fallback fetch exception: ' + retryErr.toString());
    }
  }

  if (resCode !== 200) {
    console.error('Decisions API Error (' + resCode + '): ' + resText);
    return {
      error: true,
      statusCode: resCode,
      message: resText
    };
  }

  try {
    return JSON.parse(resText);
  } catch (parseErr) {
    console.error('Gagal parse JSON respons Decisions API: ' + resText);
    return {
      error: true,
      statusCode: resCode,
      message: 'Invalid JSON response: ' + resText
    };
  }
}


// =====================================================================
//  CORE: Petakan skor API ke daftar pelanggaran (violations)
//
//  Parameter:
//    answers      - Object { key: { noul: float } } dari Decisions API
//    rules        - Array aturan dari getValidationRules()
//    userRoomPref - String pilihan ruangan user
//
//  Return: Array violations [{ errorCode, message, score }]
// =====================================================================
function buildViolations(answers, rules, userRoomPref) {
  const violations = [];

  if (!answers) return violations;

  rules.forEach(function (rule) {
    // Lewati aturan yang tidak berlaku untuk pilihan ruangan
    if (rule.onlyForRoomPref && (userRoomPref || '').toString().trim() !== rule.onlyForRoomPref) {
      return;
    }

    const answer = answers[rule.key];
    if (!answer || typeof answer.noul !== 'number') return; // Tidak ada dalam respons

    const score = answer.noul;
    let isViolation = false;

    if (rule.invertLogic) {
      // Kondisi POSITIF yang tidak terpenuhi → pelanggaran saat skor RENDAH
      isViolation = score < rule.violationThreshold;
    } else {
      // Kondisi NEGATIF yang terdeteksi → pelanggaran saat skor TINGGI
      isViolation = score > rule.violationThreshold;
    }

    if (isViolation) {
      violations.push({
        errorCode: rule.errorCode,
        message: rule.feedbackMessage,
        score: Math.round(score * 100) / 100
      });
    }
  });

  return violations;
}


// =====================================================================
//  GATEKEEPER: Evaluasi dokumen SEBELUM disimpan ke Google Drive
//
//  Tujuan: Menolak permohonan secara otomatis jika ada pelanggaran fatal
//  (misal: klausul larangan remote desktop pada Ruang Penelitian),
//  SEKALIGUS mencegah file sampah tersimpan ke Google Drive.
//
//  Return:
//    {
//      passed: boolean,         // true jika boleh disimpan ke Drive
//      rejectedByAI: boolean,   // true jika ditolak karena pelanggaran fatal
//      fatalReason: string,     // pesan alasan penolakan
//      violations: Array,       // daftar seluruh violations
//      decisionResponse: Object // raw response untuk di-cache ke Sheet
//    }
// =====================================================================
function evaluateGatekeeperPreUpload(sheet, rowNum, fileData, userTitle, userRoomPref, userKeperluan) {
  try {
    const apiKey = getConfig('GEMINI_API_KEY');
    if (!apiKey) {
      console.warn('Gatekeeper: API Key tidak ditemukan. Fail-open ke manual review.');
      return { passed: true, reason: 'NO_API_KEY' };
    }

    if (!fileData || !fileData.data) {
      return { passed: true, reason: 'NO_FILE_DATA' };
    }

    const contextText = {
      keperluan: userKeperluan,
      roomPref: userRoomPref,
      userTitle: userTitle
    };

    // Panggil Decisions API (~2 detik)
    const decisionResponse = callDecisionsAPI(
      apiKey,
      fileData.data,
      fileData.mimeType,
      contextText,
      userRoomPref,
      userTitle
    );

    // Prinsip Fail-Open: Jika Decisions API error, timeout, atau unavailable
    if (!decisionResponse || decisionResponse.error || !decisionResponse.answers) {
      console.warn('Gatekeeper: Decisions API error/unavailable. Fail-open ke manual review:', decisionResponse);
      return { passed: true, reason: 'AI_UNAVAILABLE' };
    }

    // Evaluasi aturan
    const rules = getValidationRules(userTitle, userRoomPref);
    const violations = buildViolations(decisionResponse.answers, rules, userRoomPref);

    // ❌ JIKA DITEMUKAN PELANGGARAN: REJECT PERMOHONAN SECARA OTOMATIS!
    // Berkas TIDAK AKAN diupload ke Google Drive.
    // Update status di Sheet Response menjadi 'Rejected' dan isi Admin_Notes.
    if (violations && violations.length > 0) {
      const reasonMessages = violations.map(function (v) { return v.message; }).join(' | ');
      applyGatekeeperRejection(sheet, rowNum, reasonMessages, violations, decisionResponse.answers);
      return {
        passed: false,
        rejectedByAI: true,
        fatalReason: reasonMessages,
        violations: violations,
        decisionResponse: decisionResponse
      };
    }

    // ✅ Lolos Gatekeeper (dokumen valid tanpa pelanggaran)
    return {
      passed: true,
      rejectedByAI: false,
      violations: [],
      decisionResponse: decisionResponse
    };

  } catch (err) {
    console.error('Gatekeeper Exception: ' + err.toString() + ' (Fail-open ke manual review)');
    return { passed: true, reason: 'EXCEPTION_FAIL_OPEN' };
  }
}

/**
 * Terapkan status Rejected pada baris permohonan yang ditolak Gatekeeper
 */
function applyGatekeeperRejection(sheet, rowNum, reasonMessage, violations, answers) {
  try {
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (h) { return (h || "").toString().toLowerCase().trim(); });

    const statusIdx   = headers.findIndex(function (h) { return h.trim() === 'status'; });
    const notesIdx    = headers.findIndex(function (h) {
      const norm = h.replace(/[\s_]+/g, '_').trim();
      return norm === 'admin_notes' || norm === 'catatan_admin';
    });
    const fileUrlIdx  = headers.findIndex(function (h) { return h.trim() === 'surat keterangan'; });
    const geminiIdx   = headers.findIndex(function (h) { return h.trim() === 'gemini'; });

    // 1. Ubah Status menjadi 'Rejected' (standar RULES.md)
    if (statusIdx !== -1) {
      sheet.getRange(rowNum, statusIdx + 1).setValue('Rejected');
    }

    // 2. Beri catatan Admin_Notes yang jelas dengan alasan penolakan
    if (notesIdx !== -1) {
      sheet.getRange(rowNum, notesIdx + 1).setValue(
        'Ditolak Otomatis: ' + reasonMessage
      );
    }

    // 3. Tandai Surat Keterangan bahwa berkas ditolak dan tidak disimpan ke Drive
    if (fileUrlIdx !== -1) {
      sheet.getRange(rowNum, fileUrlIdx + 1).setValue('[Ditolak Sistem - Berkas Tidak Disimpan]');
    }

    // 4. Update kolom Gemini dengan hasil audit ringkas (single-line JSON agar baris sheet tidak meninggi)
    const auditFinished = Utilities.formatDate(new Date(), 'GMT+7', 'HH:mm:ss');
    const geminiObj = {
      is_valid: false,
      rejected_by_gatekeeper: true,
      violations: violations.map(function (v) { return { errorCode: v.errorCode, message: v.message }; }),
      audit_finished: auditFinished
    };

    updateGeminiCell(sheet, rowNum, geminiIdx, geminiObj, false);
    SpreadsheetApp.flush();
    console.log('Gatekeeper: Baris ' + rowNum + ' berhasil diubah statusnya menjadi Rejected dan Admin_Notes terisi.');

  } catch (e) {
    console.error('Error saat applyGatekeeperRejection: ' + e.toString());
  }
}


// =====================================================================
//  ENTRY POINT: Proses satu baris dengan Decisions API
//
//  Parameter:
//    sheet    - Objek Sheet Google Spreadsheet
//    rowNum   - Nomor baris (1-indexed)
//    fileData - (Opsional) { data: base64String, mimeType: string }
//               Jika disediakan (dari payload upload), digunakan langsung
//               tanpa round-trip ke Google Drive (Opsi C).
//               Jika null/undefined, fallback ke DriveApp (untuk batch audit).
// =====================================================================
function processRowWithGemini(sheet, rowNum, fileData) {
  const auditStart = new Date();
  try {
    const data = sheet.getRange(rowNum, 1, 1, sheet.getLastColumn()).getValues()[0];
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      .map(function (h) { return h.toString().toLowerCase().trim(); });

    // Mapping kolom
    const titleIdx    = headers.indexOf('topik / judul');
    const fileUrlIdx  = headers.indexOf('surat keterangan');
    const geminiIdx   = headers.indexOf('gemini');
    const keperluanIdx = headers.indexOf('keperluan penggunaan');
    const roomPrefIdx  = headers.indexOf('computer_room_preference');

    // Tanda visual: sedang memproses
    const finalCol = geminiIdx === -1 ? sheet.getLastColumn() + 1 : geminiIdx + 1;
    sheet.getRange(rowNum, finalCol).setValue('sedang memproses...').setBackground('#fff3cd');
    SpreadsheetApp.flush();

    if (titleIdx === -1 || fileUrlIdx === -1) {
      return { success: false, message: "Kolom 'Topik / Judul' atau 'Surat Keterangan' tidak ditemukan." };
    }

    const userTitle    = (data[titleIdx] || '').toString();
    const userKeperluan = keperluanIdx !== -1 ? (data[keperluanIdx] || '').toString() : '';
    const userRoomPref  = roomPrefIdx  !== -1 ? (data[roomPrefIdx]  || '-').toString() : '-';

    // Ambil API Key
    const apiKey = getConfig('GEMINI_API_KEY');
    if (!apiKey) {
      updateGeminiCell(sheet, rowNum, geminiIdx,
        { is_valid: false, summary: 'API Key Gemini belum diset di sheet Config.', violations: [] }, false);
      return { success: false };
    }

    let base64Data, mimeType;

    if (fileData && fileData.data && fileData.mimeType) {
      // ✅ OPSI C: Gunakan base64 dari payload upload yang sudah ada di memori GAS
      //    Tidak perlu round-trip GAS → Drive → GAS.
      base64Data = fileData.data;
      mimeType   = fileData.mimeType;
      console.log('Audit menggunakan inline fileData dari payload (Opsi C).');
    } else {
      // Fallback: Ambil dari Google Drive (digunakan oleh auditAllPending / auditSpesifikBaris)
      const fileUrl = (data[fileUrlIdx] || '').toString();
      if (!fileUrl || !fileUrl.includes('drive.google.com')) {
        updateGeminiCell(sheet, rowNum, geminiIdx,
          { is_valid: false, summary: 'Link berkas tidak valid atau tidak ditemukan.', violations: [] }, false);
        return { success: false };
      }

      const fileId = extractFileIdFromUrl(fileUrl);
      if (!fileId) {
        updateGeminiCell(sheet, rowNum, geminiIdx,
          { is_valid: false, summary: 'Gagal mengekstrak ID berkas dari link Google Drive.', violations: [] }, false);
        return { success: false };
      }

      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      mimeType   = blob.getContentType();
      base64Data = Utilities.base64Encode(blob.getBytes());
      console.log('Audit menggunakan file dari Google Drive (fallback).');
    }

    // Susun konteks teks formulir
    const contextText = {
      keperluan: userKeperluan,
      roomPref:  userRoomPref,
      userTitle: userTitle
    };

    // Panggil Decisions API
    const decisionResponse = callDecisionsAPI(apiKey, base64Data, mimeType, contextText, userRoomPref, userTitle);

    if (!decisionResponse || decisionResponse.error || !decisionResponse.answers) {
      const errorDetail = (decisionResponse && decisionResponse.message)
        ? 'Decisions API (HTTP ' + (decisionResponse.statusCode || 'Err') + '): ' + decisionResponse.message.substring(0, 160)
        : 'Gagal mendapatkan respons dari Decisions API. Gunakan menu untuk eksekusi manual.';
      
      console.error('Audit gagal pada baris ' + rowNum + ': ' + errorDetail);
      updateGeminiCell(sheet, rowNum, geminiIdx,
        { is_valid: false, summary: errorDetail, violations: [] }, false);
      return { success: false, message: errorDetail };
    }

    // Petakan skor ke violations
    const rules      = getValidationRules(userTitle, userRoomPref);
    const violations = buildViolations(decisionResponse.answers, rules, userRoomPref);
    const isValid    = violations.length === 0;
    const summary    = isValid
      ? 'Dokumen valid. Tidak ada ketidaksesuaian yang ditemukan.'
      : 'Ditemukan ' + violations.length + ' ketidaksesuaian pada dokumen.';

    const auditEnd       = new Date();
    const durationSeconds = Math.round((auditEnd.getTime() - auditStart.getTime()) / 1000);

    const result = {
      is_valid:       isValid,
      violations:     violations.map(function (v) { return { errorCode: v.errorCode, message: v.message }; }),
      duration:       durationSeconds + 's',
      audit_finished: Utilities.formatDate(auditEnd, 'GMT+7', 'HH:mm:ss')
    };

    updateGeminiCell(sheet, rowNum, geminiIdx, result, isValid);
    return { success: true };

  } catch (err) {
    console.error('Error processing row ' + rowNum + ': ' + err.toString());
    return { success: false, message: err.toString() };
  }
}


// =====================================================================
//  BATCH AUDIT: Audit semua baris Pending yang belum ada hasil Gemini
// =====================================================================
function auditAllPending() {
  const ss     = getSS();
  const sheet  = ss.getSheetByName('Response');
  const data   = sheet.getDataRange().getValues();
  const headers = data[0].map(function (h) { return h.toString().toLowerCase().trim(); });

  const statusIdx = headers.indexOf('status');
  const geminiIdx = headers.indexOf('gemini');

  let count = 0;
  for (let i = 1; i < data.length; i++) {
    const status       = (data[i][statusIdx] || '').toString().toLowerCase();
    const geminiResult = (geminiIdx !== -1) ? data[i][geminiIdx] : '';

    // Audit HANYA jika status masih "Pending - Approval" DAN belum ada hasil Gemini
    if (status === 'pending - approval' && (!geminiResult || geminiResult === '')) {
      processRowWithGemini(sheet, i + 1); // fileData = undefined → fallback ke Drive
      count++;
    }
  }
  console.log('Audit selesai. Memproses ' + count + ' baris.');
}


// =====================================================================
//  MANUAL AUDIT: Audit baris spesifik (untuk pengetesan)
//  Ganti angka 'barisYangMauDicek' lalu tekan RUN.
// =====================================================================
function auditSpesifikBaris() {
  const barisYangMauDicek = 2309; // <--- GANTI NOMOR BARIS DI SINI
  const ss    = getSS();
  const sheet = ss.getSheetByName('Response');

  console.log('Memulai audit baris ke-' + barisYangMauDicek);
  const res = processRowWithGemini(sheet, barisYangMauDicek);
  console.log('Hasil: ' + JSON.stringify(res));
}


// =====================================================================
//  HELPER: Update sel kolom Gemini dengan hasil audit + warna
// =====================================================================
function updateGeminiCell(sheet, rowNum, colIdx, resultObj, isValid) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return h.toString().toLowerCase().trim(); });
  const statusIdx    = headers.indexOf('status');
  const currentStatus = (statusIdx !== -1)
    ? sheet.getRange(rowNum, statusIdx + 1).getValue().toString().toLowerCase()
    : 'pending - approval';

  let finalCol   = colIdx === -1 ? sheet.getLastColumn() + 1 : colIdx + 1;
  const targetColName = sheet.getRange(1, finalCol).getValue();

  if (colIdx === -1 && targetColName !== 'Gemini') {
    sheet.getRange(1, finalCol).setValue('Gemini').setFontWeight('bold').setBackground('#f3f3f3');
  }

  const cell = sheet.getRange(rowNum, finalCol);
  // Simpan JSON dalam 1 baris (tanpa format multiline null, 2) agar tinggi baris di spreadsheet tetap standar
  cell.setValue(JSON.stringify(resultObj));

  // Warnai sel hanya jika status masih Pending - Approval
  if (currentStatus === 'pending - approval') {
    if (isValid === true) {
      cell.setBackground('#d4edda'); // Hijau muda
    } else if (isValid === false) {
      cell.setBackground('#f8d7da'); // Merah muda
    } else {
      cell.setBackground('#fff3cd'); // Kuning muda (Indeterminable)
    }
  } else {
    console.log('Baris ' + rowNum + ' sudah diproses Admin (Status: ' + currentStatus + '). Hasil audit disimpan tanpa mengubah warna.');
  }
}


// =====================================================================
//  HELPER: Ekstrak file ID dari URL Google Drive
// =====================================================================
function extractFileIdFromUrl(url) {
  const parts = url.match(/[-\w]{25,}/);
  return parts ? parts[0] : null;
}


// =====================================================================
//  HELPER: Alert UI (untuk menu Apps Script)
// =====================================================================
function uiAlert(message) {
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (e) {
    console.log('Alert: ' + message);
  }
}


// =====================================================================
//  DEBUG: Tampilkan daftar model yang tersedia untuk API Key ini
// =====================================================================
function debugListModels() {
  const apiKey = getConfig('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('API Key tidak ditemukan di sheet Config!');
    return;
  }

  const url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + apiKey;

  try {
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    const resText  = response.getContentText();
    const json     = JSON.parse(resText);

    if (json.models) {
      console.log('Daftar Model yang Tersedia untuk Key Anda:');
      json.models.forEach(function (m) { console.log('=> ' + m.name); });
    } else {
      console.error('Gagal mengambil daftar model. Response: ' + resText);
    }
  } catch (e) {
    console.error('Error saat debug: ' + e.toString());
  }
}


// =====================================================================
//  DEBUG: Tes langsung Decisions API (Klik RUN fungsi ini di Apps Script Editor)
//  Memverifikasi konektivitas, API Key, dan format payload decisions tanpa butuh baris sheet.
// =====================================================================
function testDecisionsAPIDirect() {
  const apiKey = getConfig('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('API Key tidak ditemukan di sheet Config!');
    return;
  }

  console.log('--- TEST DECISIONS API (Direct Connectivity) ---');
  console.log('Menggunakan Key: ' + apiKey.substring(0, 6) + '...' + apiKey.substring(apiKey.length - 4));

  const url = 'https://generativelanguage.googleapis.com/v1beta/decisions?key=' + encodeURIComponent(apiKey);
  const testPayload = {
    model: 'gemini-decision-1',
    input: [
      {
        type: 'text',
        text: 'Surat Keterangan Laboratorium Komputasi DTSL. Judul: Simulasi Aliran Air. Berlaku hingga: 31 Desember 2026. Ditandatangani oleh Dosen Pembimbing.'
      }
    ],
    questions: {
      title_match: {
        type: 'noul',
        instructions: 'Apakah surat ini membahas tentang simulasi aliran air?'
      },
      has_expiry_date: {
        type: 'noul',
        instructions: 'Apakah surat ini mencantumkan tanggal masa berlaku?'
      }
    }
  };

  const options = {
    method: 'post',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify(testPayload),
    muteHttpExceptions: true
  };

  console.log('Mengirim POST ke: ' + url.replace(apiKey, 'HIDDEN_KEY'));
  const response = UrlFetchApp.fetch(url, options);
  const code = response.getResponseCode();
  const body = response.getContentText();

  console.log('HTTP Status Code: ' + code);
  console.log('Raw Response: ' + body);

  if (code === 200) {
    console.log('✅ TEST TEKS BERHASIL! Gemini Decisions API berfungsi normal.');
  } else {
    console.error('❌ TEST TEKS GAGAL! Periksa kode status dan pesan error di atas.');
  }
}


// =====================================================================
//  DEBUG: Tes Decisions API dengan dokumen PDF minimal (inline base64)
// =====================================================================
function testDecisionsAPIPdfDirect() {
  const apiKey = getConfig('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('API Key tidak ditemukan di sheet Config!');
    return;
  }

  console.log('--- TEST DECISIONS API (PDF Document Connectivity) ---');

  // Dummy 1-page blank PDF valid dalam format base64
  const dummyPdfBase64 = 'JVBERi0xLjEKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iagozIDAgb2JqPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgMzAwIDMwMF0+PmVuZG9iagp4cmVmCjAgNAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCnRyYWlsZXIKPDwvU2l6ZSA0L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKMTc4CiUlRU9G';

  const url = 'https://generativelanguage.googleapis.com/v1beta/decisions?key=' + encodeURIComponent(apiKey);
  const testPayload = {
    model: 'gemini-decision-1',
    input: [
      {
        type: 'document',
        data: dummyPdfBase64,
        mime_type: 'application/pdf'
      },
      {
        type: 'text',
        text: 'Konteks: Dokumen Surat Keterangan Laboratorium Komputasi DTSL.'
      }
    ],
    questions: {
      has_signature: {
        type: 'noul',
        instructions: 'Apakah dokumen ini memiliki tanda tangan atau stempel?'
      }
    }
  };

  const options = {
    method: 'post',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify(testPayload),
    muteHttpExceptions: true
  };

  const response = UrlFetchApp.fetch(url, options);
  const code = response.getResponseCode();
  const body = response.getContentText();

  console.log('HTTP Status Code: ' + code);
  console.log('Raw Response: ' + body);

  if (code === 200) {
    console.log('✅ TEST DOKUMEN PDF BERHASIL! Payload document/inline base64 valid.');
  } else {
    console.error('❌ TEST DOKUMEN PDF GAGAL! Periksa kode status dan pesan error di atas.');
  }
}


// =====================================================================
//  API: Check hasil audit untuk requestId tertentu
//  Digunakan oleh frontend polling untuk feedback langsung ke user
// =====================================================================
function apiCheckAuditResult(params) {
  try {
    const requestId = params.requestId;
    if (!requestId) return { success: false, message: 'Request ID missing' };

    const ss      = getSS();
    const sheet   = ss.getSheetByName('Response');
    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(function (h) { return h.toString().toLowerCase().trim(); });

    const reqIdIdx  = headers.indexOf('request_id');
    const geminiIdx = headers.indexOf('gemini');

    if (reqIdIdx === -1 || geminiIdx === -1) {
      return { success: false, message: 'Internal Error: Gemini column not found' };
    }

    // Cari dari bawah untuk efisiensi (baris terbaru paling mungkin cocok)
    for (let i = data.length - 1; i > 0; i--) {
      if ((data[i][reqIdIdx] || '').toString().trim() === requestId) {
        const geminiValue = (data[i][geminiIdx] || '').toString().trim();
        const statusIdx = headers.indexOf('status');
        const currentStatus = statusIdx !== -1 ? (data[i][statusIdx] || '').toString().trim() : '';

        if (geminiValue === '' || geminiValue.includes('sedang memproses')) {
          return { success: true, processed: false, message: 'Audit in progress...' };
        }

        try {
          const result = JSON.parse(geminiValue);
          return { success: true, processed: true, data: result, status: currentStatus };
        } catch (e) {
          return { success: true, processed: true, raw: geminiValue, status: currentStatus, error: 'Format result not JSON' };
        }
      }
    }

    // Request ID belum ditemukan — baris kemungkinan belum selesai di-flush ke Sheet
    return { success: true, processed: false, message: 'Waiting for row to be written...' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}
