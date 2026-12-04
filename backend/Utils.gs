/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL
 * VERSION: STABLE 20.0
 * UPDATED: 2026-03-21
 * ======================================================================
 */


/**
 * Generate AnyDesk password from Computer Name and submission date
 * @param {string} computerName - Computer name (e.g., "X600-10")
 * @param {Date|string} submissionDate - Submission date
 * @returns {string} Base64 encoded password
 */
function generateAnydeskPassword(computerName, submissionDate) {
  if (!computerName || !submissionDate) return "Error: Nama/Tanggal Kosong";
  
  try {
    const d = (submissionDate instanceof Date) ? submissionDate : new Date(submissionDate);
    if (isNaN(d.getTime())) return "Error: Tanggal Tidak Valid";

    const dateStr = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    const plainText = computerName.toString().trim() + "#" + dateStr;
    
    return Utilities.base64Encode(Utilities.newBlob(plainText).getBytes());
  } catch (e) {
    return "Error: " + e.toString();
  }
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Generates unique request ID
 */
function generateRequestId() {
  const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `REQ-${date}-${random}`;
}

/**
 * Helper: Menentukan semester akademik (Indonesian context)
 * Ganjil: Agustus - Januari
 * Genap: Februari - Juli
 */
function getSemester(date) {
    const month = date.getMonth(); // 0-11
    if (month >= 7 || month === 0) { // Aug (7) to Jan (0)
        return "Ganjil";
    } else { // Feb (1) to Jul (6)
        return "Genap";
    }
}

/**
 * Utility to parse dates from spreadsheet cells (handles Date objects and various string formats)
 */
function parseDateSheet(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  
  const str = val.toString().trim();
  if (!str) return null;

  // 1. Try native parsing first (Safe for ISO 2026-04-09 and some US formats)
  let d = new Date(str);
  if (!isNaN(d.getTime())) return d;

  // 2. Manual Robust Parsing for numeric/named formats
  // Handles: 28/09/2015, 9/22/2015, 28-Sep-2015, 2015-09-28
  const parts = str.split(/[-\/\s:]/).filter(Boolean); // Split by common delimiters and remove empty
  if (parts.length >= 3) {
    let p1 = parts[0];
    let p2 = parts[1];
    let p3 = parts[2];

    const monthMap = {
      'jan': 0, 'januari': 0,
      'feb': 1, 'februari': 1,
      'mar': 2, 'maret': 2,
      'apr': 3, 'april': 3,
      'mei': 4, 'may': 4,
      'jun': 5, 'juni': 5,
      'jul': 6, 'juli': 6,
      'agt': 7, 'aug': 7, 'agustus': 7,
      'sep': 8, 'september': 8,
      'okt': 9, 'oct': 9, 'oktober': 9,
      'nov': 10, 'november': 10,
      'des': 11, 'dec': 11, 'desember': 11
    };

    let day, month, year;

    // Detect Year location
    if (p1.length === 4) { // YYYY-MM-DD
      year = parseInt(p1, 10);
      month = monthMap[p2.toLowerCase()] !== undefined ? monthMap[p2.toLowerCase()] : parseInt(p2, 10) - 1;
      day = parseInt(p3, 10);
    } else if (p3.length === 4 || (parseInt(p3, 10) > 31)) { // DD-MM-YYYY or MM-DD-YYYY
      year = parseInt(p3, 10);
      if (year < 100) year += 2000;

      let v1 = parseInt(p1, 10);
      let v2 = monthMap[p2.toLowerCase()] !== undefined ? monthMap[p2.toLowerCase()] : parseInt(p2, 10) - 1;

      // Ambiguity Resolution (MDY vs DMY)
      if (v1 > 12) { // Must be DD-MM-YYYY
        day = v1;
        month = v2;
      } else if (v2 + 1 > 12) { // Must be MM-DD-YYYY (e.g., 9/22/2015)
        month = v1 - 1;
        day = parseInt(p2, 10);
      } else {
        // Default to DMY for numeric Indonesian context, 
        // but named month (p2) is always safe.
        day = v1;
        month = v2;
      }
    }

    if (year && !isNaN(month) && !isNaN(day)) {
      let finalDate = new Date(year, month, day);
      return isNaN(finalDate.getTime()) ? null : finalDate;
    }
  }

  return null;
}

/**
 * Utility to format date with Indonesian month names (Unambiguous DD-MMM-YYYY)
 */
function formatDateIndo(date) {
  const d = parseDateSheet(date);
  if (!d) return "-";
  
  const monthsIndo = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  return `${Utilities.formatDate(d, Session.getScriptTimeZone(), "dd")}-${monthsIndo[d.getMonth()]}-${Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy")}`;
}

/**
 * Utility to format date with time (dd-MMM-yyyy HH:mm)
 */
function formatDate(date) {
  const d = parseDateSheet(date);
  if (!d) return "-";
  
  const monthsIndo = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  const datePart = `${Utilities.formatDate(d, Session.getScriptTimeZone(), "dd")}-${monthsIndo[d.getMonth()]}-${Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy")}`;
  const timePart = Utilities.formatDate(d, Session.getScriptTimeZone(), "HH:mm");
  
  return `${datePart} ${timePart}`;
}

/**
 * Utility to format date with full Indonesian month names (e.g., 18 Februari 2026)
 */
function formatDateFullIndo(date) {
  const d = parseDateSheet(date);
  if (!d) return "-";
  
  const monthsIndo = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  return `${Utilities.formatDate(d, Session.getScriptTimeZone(), "d")} ${monthsIndo[d.getMonth()]} ${Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy")}`;
}

/**
 * Menulis log aktivitas ke sheet Logs
 */
function writeLog(email, action, details) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Logs');
    if (!sheet) return;

    const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
    sheet.appendRow([timestamp, email || "System", action, details || ""]);
  } catch (e) {
    console.error("Log error: " + e.toString());
  }
}

function isSameDay(d1, d2) {
  const date1 = parseDateSheet(d1);
  const date2 = parseDateSheet(d2);
  if (!date1 || !date2) return false;
  
  return date1.getFullYear() === date2.getFullYear() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getDate() === date2.getDate();
}

/**
 * ONE-OFF SCRIPT: Menormalisasi data teks "Mei" (dan lainnya) 
 * pada kolom Mulai Pemakaian & Akhir Pemakaian menjadi Date Object
 * agar bisa di-sort dan filter di Google Sheets.
 */
function normalizeSheetDates() {
  const ss = getSS();
  const sheet = ss.getSheetByName('Response');
  if (!sheet) return;

  const data = sheet.getDataRange().getValues();
  const headers = data[0].map(h => h.toString().toLowerCase().trim());
  
  const mulaiIdx = headers.indexOf('mulai pemakaian');
  const akhirIdx = headers.indexOf('akhir pemakaian');
  
  if (mulaiIdx === -1 && akhirIdx === -1) return;

  // Mulai dari baris ke-2 (index 1)
  for (let i = 1; i < data.length; i++) {
    const rowNum = i + 1;
    
    // Proses Mulai Pemakaian
    if (mulaiIdx !== -1) {
      let val = data[i][mulaiIdx];
      let d = parseDateSheet(val);
      if (d) {
        let cell = sheet.getRange(rowNum, mulaiIdx + 1);
        cell.setValue(d);
        cell.setNumberFormat("dd-MMM-yyyy");
      }
    }
    
    // Proses Akhir Pemakaian
    if (akhirIdx !== -1) {
      let val = data[i][akhirIdx];
      let d = parseDateSheet(val);
      if (d) {
        let cell = sheet.getRange(rowNum, akhirIdx + 1);
        cell.setValue(d);
        cell.setNumberFormat("dd-MMM-yyyy");
      }
    }
  }
  
  Logger.log("Normalisasi tanggal selesai.");
}
