/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL
 * VERSION: STABLE 20.0
 * UPDATED: 2026-03-21
 * ======================================================================
 */


/**
 * ======================================================================
 * CORE FUNCTIONS (DO GET & DATA LOADER)
 * ======================================================================
 */
function doGet(e) {
  const params = e.parameter || {};
  const path = params.path || '';

  // API Route for GET (Supports JSONP)
  if (path === 'initial-data') {
    return createJSONResponse(apiGetInitialData(params.renewal_id), e);
  } else if (path === 'branding') {
    return createJSONResponse(apiGetBranding(), e);
  } else if (path === 'check-restrictions') {
    return createJSONResponse(apiCheckSoftwareRestrictions(params.software), e);
  } else if (path === 'konfirmasi-bayar-valid') {
    // Magic link konfirmasi pembayaran untuk keuangan (tanpa login, return HTML)
    const htmlOut = apiKonfirmasiBayarValid(params);
    return HtmlService.createHtmlOutput(htmlOut)
      .setTitle('Konfirmasi Pembayaran - Layanan Komputasi DTSL')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } else if (path) {
    // Fallback for POST/GET actions via fetch/JSONP for external frontend
    // This allows GitHub Pages to read responses for all actions
    let response;
    try {
      if (path === 'submit-request') response = apiSubmitRequest(params);
      else if (path === 'computers-available') response = apiGetAvailableComputers(params.room);
      else if (path === 'admin-login') response = apiAdminLogin(params);
      else if (path === 'admin-check-auth') response = apiCheckAuth(params);
      else if (path === 'admin-logout') response = apiLogout(params);
      else if (path === 'admin-requests') response = apiGetAdminRequests(params);
      else if (path === 'admin-approve') response = apiApproveRequest(params);
      else if (path === 'admin-reject') response = apiRejectRequest(params);
      else if (path === 'admin-revoke') response = apiRevokeRequest(params);
      else if (path === 'admin-maintenance-list') response = apiGetMaintenanceList();
      else if (path === 'admin-maintenance-complete') response = apiCompleteMaintenance(params);
      else if (path === 'admin-maintenance-update') response = apiUpdateMaintenanceStatus(params);
      else if (path === 'admin-reporting-filters') response = apiGetReportingFilters();
      else if (path === 'admin-statistics') response = apiGetStatisticsData(params);
      else if (path === 'admin-agendas') response = apiGetAgendas();
      else if (path === 'admin-expired-usage') response = apiGetExpiredUsage();
      else if (path === 'admin-save-agenda') response = apiSimpanAgenda(params);
      else if (path === 'admin-delete-agenda') response = apiHapusAgenda(params);
      else if (path === 'admin-broadcast-agenda') response = apiSiarkanPengingatAgenda(params);
      else if (path === 'admin-normalize-dates') response = apiNormalizeSheetDates();
      else if (path === 'admin-setup-triggers') response = apiCreateDailyTriggers();
      else if (path === 'admin-get-computer-details') response = apiGetComputerDetails(params);
      else if (path === 'admin-license-cleanup') response = apiCompleteLicenseCleanup(params);
      else if (path === 'admin-generate-anydesk-password') response = apiGenerateAnydeskPassword(params);
      else if (path === 'admin-expiring-licenses') response = apiGetExpiringLicenses();
      else if (path === 'admin-all-computers') response = apiGetAllComputerNames();
      else if (path === 'admin-maintenance-manual') response = apiSetManualMaintenance(params);
      else if (path === 'admin-active-software-users') response = apiGetActiveSoftwareUsers(params);
      else if (path === 'admin-update-preferred-computer') response = apiUpdatePreferredComputer(params);
      else if (path === 'admin-maintenance-meta') response = apiGetMaintenanceMetadata();
      else if (path === 'admin-unit-by-asset') response = apiGetUnitByAssetCode(params);
      else if (path === 'admin-mobile-maint-log') response = apiUpdateMobileMaintenance(params);
      else if (path === 'submit-quisioner') response = apiSubmitQuisioner(params);
      else if (path === 'admin-check-audit') response = apiCheckAuditResult(params);
      else if (path === 'verify-submission') response = apiVerifySubmission(params);
      // --- MITRA PUBLIC ROUTES ---
      else if (path === 'mitra-request-info') response = apiGetMitraRequestInfo(params);
      else if (path === 'submit-bukti-bayar') response = apiSubmitBuktiBayar(params);
      // --- MITRA ADMIN ROUTES ---
      else if (path === 'admin-update-mitra-surat') response = apiUpdateMitraSuratKadep(params);
      else if (path === 'admin-update-mitra-invoice') response = apiUpdateMitraInvoice(params);
      else response = { success: false, message: 'Action not supported via JSONP: ' + path };
    } catch (err) {
      response = { success: false, message: err.toString() };
    }
    return createJSONResponse(response, e);
  }

  const page = (e && e.parameter && e.parameter.page) ? e.parameter.page.toLowerCase() : 'index';
  const renewalId = (e && e.parameter && e.parameter.renewal_id) ? `?renewal_id=${e.parameter.renewal_id}` : '';
  
  let targetUrl = 'https://dtslftugm.github.io/komputasi/';
  if (page === 'admin') {
      targetUrl = 'https://dtslftugm.github.io/komputasi/admin.html';
  } else if (page === 'reports') {
      targetUrl = 'https://dtslftugm.github.io/komputasi/admin.html'; // Fallback to admin, or specific report page if exists
  } else if (renewalId) {
      targetUrl = `https://dtslftugm.github.io/komputasi/${renewalId}`;
  }

  const redirectHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Redirecting...</title>
        <style>
          body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background: #f8f9fa; color: #333; }
          .loader { border: 4px solid #f3f3f3; border-top: 4px solid #0d6efd; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin-bottom: 20px; }
          @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
          a { color: #0d6efd; text-decoration: none; }
        </style>
        <script>
          setTimeout(function() {
            window.top.location.href = "${targetUrl}";
          }, 1500);
        </script>
      </head>
      <body>
        <div class="loader"></div>
        <h4>Sistem telah dipindahkan.</h4>
        <p>Anda sedang dialihkan ke versi terbaru...</p>
        <p style="font-size: 12px; margin-top: 10px;">Jika tidak otomatis berpindah, <a href="${targetUrl}" target="_top">klik di sini</a>.</p>
      </body>
    </html>
  `;

  return HtmlService.createHtmlOutput(redirectHtml)
      .setTitle('Redirecting - Layanan Komputasi DTSL')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getInitialData(renewalId = null) {
  let renewalData = null;
  if (renewalId) {
    const res = getRenewalData(renewalId);
    if (res.success) {
      renewalData = res.data;
    }
  }

  // --- QUEUE DETECTION (Resource Monopoly Fix) ---
  const ss = getSS();
  const respSheet = ss.getSheetByName('Response');
  let hasActiveQueue = false;
  let historicalNims = [];
  
  if (respSheet) {
      const startRow = Math.max(1, respSheet.getLastRow() - 50 + 1);
      const numRows = Math.min(50, respSheet.getLastRow());
      const data = respSheet.getRange(startRow, 1, numRows, respSheet.getLastColumn()).getValues();
      const headers = respSheet.getRange(1, 1, 1, respSheet.getLastColumn()).getValues()[0].map(h => h.toString().toLowerCase().trim());
      const statusIdx = headers.indexOf('status');
      if (statusIdx !== -1) {
          // Check last 50 entries for any 'ANTREAN' status
          hasActiveQueue = data.some(row => (row[statusIdx] || "").toString().trim() === 'ANTREAN');
      }
      
      // --- HISTORICAL USERS DETECTION ---
      const nimIdx = headers.indexOf('nim');
      const topikIdx = headers.indexOf('topik / judul');
      const assignedCompIdx = headers.indexOf('assigned_computer');
      const cleanupDateIdx = headers.indexOf('cleanup_date');
      
      if (respSheet.getLastRow() > 1) {
          try {
              if (nimIdx !== -1) {
                  const lastRow = respSheet.getLastRow();
                  const allData = respSheet.getRange(2, 1, lastRow - 1, respSheet.getLastColumn()).getValues();
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);

                  const nimTopicMap = {};       // NIM → latest topic
                  const nimComputerMap = {};    // NIM → Set of unique computers (still within retention)

                  for (let i = 0; i < allData.length; i++) {
                    const row = allData[i];
                    const nim = row[nimIdx].toString().replace(/\s/g, '').toUpperCase();
                    if (nim.length <= 3) continue;

                    // --- Topic map ---
                    const topik = topikIdx !== -1
                      ? row[topikIdx].toString().trim().toLowerCase().substring(0, 100)
                      : '';
                    nimTopicMap[nim] = topik; // Last occurrence wins

                    // --- Computer map (only within retention window) ---
                    if (assignedCompIdx !== -1) {
                      const comp = (row[assignedCompIdx] || '').toString().trim();
                      if (!comp || comp === 'Auto Assign') continue;

                      // Check Cleanup_Date: only include if date is today or in the future
                      let withinRetention = true;
                      if (cleanupDateIdx !== -1) {
                        const cleanupVal = row[cleanupDateIdx];
                        if (cleanupVal) {
                          const cleanupDate = cleanupVal instanceof Date ? cleanupVal : new Date(cleanupVal);
                          if (!isNaN(cleanupDate.getTime())) {
                            cleanupDate.setHours(0, 0, 0, 0);
                            withinRetention = cleanupDate >= today;
                          }
                        } else {
                          // No cleanup date = still active (Granted), include it
                          withinRetention = true;
                        }
                      }

                      if (withinRetention) {
                        if (!nimComputerMap[nim]) nimComputerMap[nim] = [];
                        if (nimComputerMap[nim].indexOf(comp) === -1) {
                          nimComputerMap[nim].push(comp);
                        }
                      }
                    }
                  }

                  historicalNims = Object.keys(nimTopicMap);
                  var historicalTopics = nimTopicMap;
                  var historicalComputerMap = nimComputerMap;
              }
          } catch(e) {
              console.error("Error extracting historical data: " + e);
          }
      }
  }

  return {
    renewalData: renewalData,
    hasActiveQueue: hasActiveQueue,
    historicalNims: historicalNims,
    historicalTopics: typeof historicalTopics !== 'undefined' ? historicalTopics : {},
    historicalComputerMap: typeof historicalComputerMap !== 'undefined' ? historicalComputerMap : {},
    agendas: getAgendas(), // Load agenda
    softwareList: getDetailedSoftwareList(renewalData ? renewalData.software : ""),
    prodiList: getDropdownOptions('Prodi', 'A2:A'),
    universitasList: getDropdownOptions('Universitas', 'A2:A'),
    dosenListDetailed: getDropdownDosen(),
    dosenList: getDropdownDosen(), // For backward compatibility if needed as array
    aksesList: getDropdownOptions('Akses', 'A2:A'),
    softwareRules: getSoftwareRules()
  };
}

/**
 * ======================================================================
 * FORM SUBMISSION HANDLERS
 * ======================================================================
 */

/**
 * Main Router - Handle POST Requests (API Only)
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const path = data.path || '';
    
    let response;
    
    if (path === 'submit-request') {
      response = apiSubmitRequest(data);
    } else if (path === 'upload-file') {
      response = apiUploadFile(data);
    } else if (path === 'admin-login') {
      response = apiAdminLogin(data);
    } else if (path === 'check-restrictions') {
      response = apiCheckSoftwareRestrictions(data.software);
    } else if (path === 'admin-requests') {
      response = apiGetAdminRequests(data);
    } else if (path === 'admin-approve') {
      response = apiApproveRequest(data);
    } else if (path === 'admin-reject') {
      response = apiRejectRequest(data);
    } else if (path === 'admin-revoke') {
      response = apiRevokeRequest(data);
    } else if (path === 'admin-maintenance-list') {
      response = apiGetMaintenanceList();
    } else if (path === 'admin-maintenance-complete') {
      response = apiCompleteMaintenance(data);
    } else if (path === 'admin-reporting-filters') {
      response = apiGetReportingFilters();
    } else if (path === 'admin-statistics') {
      response = apiGetStatisticsData(data);
    } else if (path === 'admin-check-auth') {
      response = apiCheckAuth(data);
    } else if (path === 'admin-logout') {
      response = apiLogout(data);
    } else if (path === 'admin-save-agenda') {
      response = apiSimpanAgenda(data);
    } else if (path === 'admin-delete-agenda') {
      response = apiHapusAgenda(data);
    } else if (path === 'admin-broadcast-agenda') {
      response = apiSiarkanPengingatAgenda(data);
    } else if (path === 'admin-normalize-dates') {
      response = apiNormalizeSheetDates();
    } else if (path === 'admin-setup-triggers') {
      response = apiCreateDailyTriggers();
    } else if (path === 'admin-get-computer-details') {
      response = apiGetComputerDetails(data);
    } else if (path === 'admin-license-cleanup') {
      response = apiCompleteLicenseCleanup(data);
    } else if (path === 'admin-generate-anydesk-password') {
      response = apiGenerateAnydeskPassword(data);
    } else if (path === 'admin-expired-usage') {
      response = apiGetExpiredUsage();
    } else if (path === 'admin-dashboard-debug') {
      response = apiGetDashboardDebugInfo();
    } else if (path === 'admin-active-software-users') {
      response = apiGetActiveSoftwareUsers(data);
    } else if (path === 'submit-quisioner') {
      response = apiSubmitQuisioner(data);
    } else if (path === 'mitra-request-info') {
      response = apiGetMitraRequestInfo(data);
    } else if (path === 'submit-bukti-bayar') {
      response = apiSubmitBuktiBayar(data);
    } else if (path === 'admin-update-mitra-surat') {
      response = apiUpdateMitraSuratKadep(data);
    } else if (path === 'admin-update-mitra-invoice') {
      response = apiUpdateMitraInvoice(data);
    } else {
      response = { success: false, message: 'API endpoint not found: ' + path };
    }
    
    return createJSONResponse(response);
  } catch (err) {
    return createJSONResponse({ 
      success: false, 
      message: 'Server error: ' + err.toString() 
    });
  }
}

/**
 * Create JSON/JSONP Response
 */
function createJSONResponse(data, e) {
  const json = JSON.stringify(data);
  const callback = (e && e.parameter && e.parameter.callback) || null;
  
  if (callback) {
    return ContentService
      .createTextOutput(callback + "(" + json + ")")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ======================================================================
 * API WRAPPER FUNCTIONS
 * ======================================================================
 */

function apiGetInitialData(renewalId) {
  try {
    const data = getInitialData(renewalId || null);
    
    // Add branding directly to initial data for efficiency
    data.logo = getConfig('LOGO_BASE64') || '';
    data.qr = getConfig('QR_BASE64') || '';
    data.logoUrl = getConfig('LOGO_URL') || '';
    data.qrUrl = getConfig('QR_URL') || '';
    
    return { success: true, data: data };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

/**
 * Handle Questionnaire Submission
 */
function apiSubmitQuisioner(data) {
  try {
    const ss = getSS();
    let sheet = ss.getSheetByName('Quisioner_Responses');
    
    // Create sheet if not exists
    if (!sheet) {
      sheet = ss.insertSheet('Quisioner_Responses');
      sheet.appendRow([
        'Timestamp', 'RequestID', 'Komputer', 'Fasilitas', 
        'Kebersihan', 'Administrasi', 'Software', 'Web Portal', 'Saran'
      ]);
      sheet.getRange(1, 1, 1, 9).setFontWeight('bold').setBackground('#f3f3f3');
    }
    
    // Append data
    sheet.appendRow([
      new Date(),
      data.requestId || 'N/A',
      data.komputer,
      data.fasilitas,
      data.kebersihan,
      data.administrasi,
      data.software,
      data.web_portal,
      data.saran
    ]);
    
    return { success: true, message: 'Terima kasih atas partisipasi Anda!' };
  } catch (err) {
    console.error('apiSubmitQuisioner error:', err);
    return { success: false, message: 'Gagal menyimpan quisioner: ' + err.toString() };
  }
}

function apiGetBranding() {
  try {
    const logo = getConfig('LOGO_BASE64') || '';
    const qr = getConfig('QR_BASE64') || '';
    return { 
      success: true, 
      data: {
        logo: getConfig('LOGO_BASE64') || '',
        qr: getConfig('QR_BASE64') || '',
        logoUrl: getConfig('LOGO_URL') || '',
        qrUrl: getConfig('QR_URL') || ''
      }
    };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiSubmitRequest(data) {
  try {
    const userEmail = data.emailAddress || data.emailUser || "";
    const result = submitTextData(data, userEmail);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

/**
 * Verify submission using composite key: NIM/email + Timestamp window.
 * Mencari entri terbaru di sheet Response yang cocok dengan NIM (atau email untuk Mitra)
 * dan Timestamp-nya masuk dalam window 10 menit setelah waktu submit browser.
 * Tidak memerlukan kolom tambahan apapun di sheet.
 */
function apiVerifySubmission(params) {
  try {
    const nim   = (params.nim   || '').toString().trim().toUpperCase();
    const email = (params.email || '').toString().trim().toLowerCase();
    const submissionStartTime = params.submissionStartTime || '';

    // Minimal harus ada salah satu identifier
    if (!nim && !email) return { success: true, found: false };

    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (!sheet || sheet.getLastRow() < 2) return { success: true, found: false };

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const hMap = {};
    headers.forEach((h, i) => { hMap[h.toString().toLowerCase().trim()] = i; });

    const nimIdx       = hMap['nim'];
    const emailIdx     = hMap['email address'];
    const tsIdx        = hMap['timestamp'];
    const reqIdIdx     = hMap['request_id'];

    if (tsIdx === undefined || reqIdIdx === undefined) return { success: true, found: false };

    // Window waktu: dari 2 menit SEBELUM submit (toleransi clock skew)
    // hingga 10 menit SESUDAH submit (GAS cold start bisa sampai ~30 detik,
    // ditambah buffer untuk lock dan email)
    let windowStart = new Date();
    let windowEnd   = new Date();
    if (submissionStartTime) {
      windowStart = new Date(submissionStartTime);
      windowEnd   = new Date(submissionStartTime);
    }
    windowStart.setMinutes(windowStart.getMinutes() - 2);   // -2 menit (toleransi)
    windowEnd.setMinutes(windowEnd.getMinutes() + 10);      // +10 menit (GAS bisa lambat)

    // Scan 20 baris terakhir untuk performa (submission terbaru pasti di sini)
    const lastRow  = sheet.getLastRow();
    const scanStart = Math.max(2, lastRow - 19);
    const numRows   = lastRow - scanStart + 1;
    const data = sheet.getRange(scanStart, 1, numRows, sheet.getLastColumn()).getValues();

    // Cari dari bawah ke atas (baris terbaru duluan)
    for (let i = data.length - 1; i >= 0; i--) {
      const rowTs    = new Date(data[i][tsIdx] || 0);
      const rowNim   = nimIdx   !== undefined ? (data[i][nimIdx]   || '').toString().trim().toUpperCase() : '';
      const rowEmail = emailIdx !== undefined ? (data[i][emailIdx] || '').toString().trim().toLowerCase() : '';
      const rowReqId = (data[i][reqIdIdx] || '').toString().trim();

      // Cek apakah timestamp masuk window
      if (isNaN(rowTs.getTime()) || rowTs < windowStart || rowTs > windowEnd) continue;

      // Cek apakah NIM cocok (untuk mahasiswa) ATAU email cocok (untuk Mitra / semua)
      const nimMatch   = nim   && rowNim   && rowNim   === nim;
      const emailMatch = email && rowEmail && rowEmail === email;

      if (nimMatch || emailMatch) {
        console.log(`apiVerifySubmission: FOUND — row=${scanStart + i}, NIM=${rowNim}, Email=${rowEmail}, TS=${rowTs}, ReqID=${rowReqId}`);
        return { success: true, found: true, requestId: rowReqId };
      }
    }

    console.log(`apiVerifySubmission: NOT FOUND — NIM=${nim}, Email=${email}, Window=${windowStart.toISOString()} ~ ${windowEnd.toISOString()}`);
    return { success: true, found: false };
  } catch (err) {
    console.error('apiVerifySubmission error:', err);
    return { success: true, found: false }; // Non-blocking
  }
}

function apiUploadFile(data) {
  try {
    data = data || {};
    const sName = data.sheetName || 'Response';
    let rowIdx = parseInt(data.rowIndex) || 0;
    const reqId = data.requestId || "N/A";
    const target = data.targetCol || "Surat Keterangan";
    
    if (typeof writeLog === 'function') {
      writeLog("System", "Upload_Attempt", `Start upload for ID: ${reqId}, Sheet: ${sName}, Row: ${rowIdx}, Col: ${target}`);
    }

    const ss = getSS();
    const sheet = ss.getSheetByName(sName);

    // Pastikan rowIdx akurat dengan mencocokkan requestId
    if (sheet && reqId && reqId !== "N/A") {
      const lastCol = sheet.getLastColumn();
      if (lastCol > 0) {
        const rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
        const reqIdIdx = rawHeaders.findIndex(function (h) {
          const norm = (h || "").toString().toLowerCase().replace(/[\s_]+/g, '_').trim();
          return norm === 'request_id';
        });

        if (reqIdIdx !== -1) {
          // 1. Cek baris yang diberikan terlebih dahulu jika valid
          if (rowIdx > 1 && rowIdx <= sheet.getLastRow()) {
            if (sheet.getRange(rowIdx, reqIdIdx + 1).getValue().toString().trim() !== reqId) {
              rowIdx = 0; // Mismatch, cari baris yang cocok
            }
          }
          // 2. Jika belum cocok, cari dari baris paling bawah ke atas
          if (rowIdx <= 1) {
            const allIds = sheet.getRange(1, reqIdIdx + 1, sheet.getLastRow(), 1).getValues();
            for (let i = allIds.length - 1; i >= 1; i--) {
              if (allIds[i][0].toString().trim() === reqId) {
                rowIdx = i + 1;
                break;
              }
            }
          }
        }
      }
    }

    const fileObj = {
      data: data.fileData,
      mimeType: data.mimeType,
      name: data.fileName
    };

    // --- GATEKEEPER: VALIDASI SEBELUM UPLOAD KE GOOGLE DRIVE ---
    // Hanya berlaku untuk 'Surat Keterangan' pada sheet 'Response'
    if (target === "Surat Keterangan" && sName === 'Response' && sheet && rowIdx > 1) {
      try {
        const lastCol = sheet.getLastColumn();
        const rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
        const rowData = sheet.getRange(rowIdx, 1, 1, lastCol).getValues()[0];

        const titleIdx = rawHeaders.findIndex(function (h) {
          return (h || "").toString().toLowerCase().trim() === 'topik / judul';
        });
        const keperluanIdx = rawHeaders.findIndex(function (h) {
          return (h || "").toString().toLowerCase().trim() === 'keperluan penggunaan';
        });
        const roomPrefIdx = rawHeaders.findIndex(function (h) {
          const norm = (h || "").toString().toLowerCase().replace(/[\s_]+/g, '_').trim();
          return norm === 'computer_room_preference';
        });

        const userTitle     = titleIdx !== -1 ? (rowData[titleIdx] || "").toString() : "";
        const userKeperluan = keperluanIdx !== -1 ? (rowData[keperluanIdx] || "").toString() : "";
        const userRoomPref  = roomPrefIdx !== -1 ? (rowData[roomPrefIdx] || "-").toString() : "-";

        if (typeof evaluateGatekeeperPreUpload === 'function') {
          const gatekeeper = evaluateGatekeeperPreUpload(
            sheet,
            rowIdx,
            fileObj,
            userTitle,
            userRoomPref,
            userKeperluan
          );

          // ❌ JIKA DITOLAK OLEH GATEKEEPER:
          // File TIDAK PERNAH diupload ke Google Drive!
          if (gatekeeper && gatekeeper.passed === false) {
            console.warn(`Gatekeeper: Berkas ID ${reqId} ditolak. Upload ke Drive dibatalkan.`);
            return {
              success: true, // HTTP sukses agar client bisa membaca respon penolakan
              rejectedByAI: true,
              message: gatekeeper.fatalReason,
              violations: gatekeeper.violations
            };
          }

          // ✅ JIKA LOLOS: Tulis hasil audit ringkas ke kolom Gemini langsung
          if (gatekeeper && gatekeeper.decisionResponse && gatekeeper.violations) {
            const geminiIdx = rawHeaders.findIndex(function (h) {
              return (h || "").toString().toLowerCase().trim() === 'gemini';
            });
            const isValid = gatekeeper.violations.length === 0;
            const geminiResult = {
              is_valid: isValid,
              violations: gatekeeper.violations.map(function (v) { return { errorCode: v.errorCode, message: v.message }; }),
              audit_finished: Utilities.formatDate(new Date(), "GMT+7", "HH:mm:ss")
            };
            updateGeminiCell(sheet, rowIdx, geminiIdx, geminiResult, isValid);
          }
        }
      } catch (gateErr) {
        console.error("Gatekeeper error (Fail-open to upload): " + gateErr);
      }
    }

    // Jika lolos gatekeeper (atau fail-open), berkas baru diunggah ke Google Drive
    const result = uploadFileAndUpdateRow(rowIdx, fileObj, sName, target, data.requestId);
    return { success: true, data: result };
  } catch (err) {
    if (typeof writeLog === 'function') writeLog("System", "Upload_Crash", err.toString());
    return { success: false, message: err.toString() };
  }
}

function apiAdminLogin(data) {
  try {
    data = data || {};
    // Basic wrapper for processLogin
    const result = processLogin(data.email, data.password);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetAvailableComputers(room) {
  try {
    const result = getAvailableComputers(room || null);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiCheckSoftwareRestrictions(softwareStr) {
  try {
    const result = checkSoftwareRestrictions(softwareStr);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

/**
 * Admin API Wrappers
 */

function apiGetAdminRequests(data) {
  try {
    data = data || {};
    const result = getPendingRequests();
    return result; // Already returns { success, data, stats, swMap }
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiApproveRequest(data) {
  try {
    data = data || {};
    return approveRequest(
      data.requestId, 
      data.adminNotes, 
      data.activationKey, 
      data.anydeskPassword, 
      data.newComputerName, 
      data.customExpirationDate,
      data.customSeatExpirationDate,
      data.rowIndex,
      data.sheetName
    );
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiRejectRequest(data) {
  try {
    data = data || {};
    const notes = data.adminNotes || data.reason || "";
    return rejectRequest(data.requestId, notes, data.sheetName);
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiRevokeRequest(data) {
  try {
    return revokeRequest(data.requestId, data.adminNotes, data.rowIndex, data.sheetName);
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetMaintenanceList() {
  try {
    const result = getMaintenanceList();
    return result; // Already returns { success, data }
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiCompleteMaintenance(data) {
  try {
    return completeMaintenance(data.computerName, data);
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

/**
 * Updates maintenance details without marking it as Available.
 * If issues are found, status is set to 'Pending Repair'.
 */
function apiUpdateMaintenanceStatus(data) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    const compData = sheet.getDataRange().getValues();
    const headers = compData[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const nameIdx = hMap['nama_komputer'];
    const statusIdx = hMap['status'];
    const notesIdx = hMap['notes'];

    for (let i = 1; i < compData.length; i++) {
      if (compData[i][nameIdx].toString().trim() === data.computerName.trim()) {
        const row = i + 1;
        
        // If issues found, set status to Pending Repair
        let newStatus = data.status || 'Pending Repair';
        if (statusIdx !== -1) sheet.getRange(row, statusIdx + 1).setValue(newStatus);
        
        // Update notes with issues + notes
        let combinedNotes = "";
        if (data.issues) combinedNotes += "[ISSUE] " + data.issues + " ";
        if (data.resolution) combinedNotes += "[NOTE] " + data.resolution;
        
        if (notesIdx !== -1) sheet.getRange(row, notesIdx + 1).setValue(combinedNotes.trim());
        
        // Log to Maintenance_Log
        logMaintenanceActivity(data.computerName, data.mType || 'Progress', 'N/A', data);
        
        return { success: true, message: `Status ${data.computerName} diupdate menjadi ${newStatus}.` };
      }
    }
    return { success: false, message: 'Computer not found' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function apiGetReportingFilters() {
  try {
    const result = getReportingFilters();
    return result; // Already returns { success, prodiList, softwareList }
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetStatisticsData(data) {
  try {
    const result = getStatisticsData(data);
    return result; // Already returns { success, totalRequests, data: statsArray }
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiCheckAuth(data) {
  try {
      const result = checkAuth(data.token);
      return { success: true, data: result };
  } catch (err) {
      return { success: false, message: err.toString() };
  }
}

function apiLogout(data) {
  try {
      const result = logout(data.token);
      return { success: true, data: result };
  } catch (err) {
      return { success: false, message: err.toString() };
  }
}

/**
 * Additional Admin API Wrappers
 */

function apiGetAgendas() {
  try {
    const result = getAgendas();
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiSimpanAgenda(data) {
  try {
    const result = simpanAgenda(data);
    return result; 
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiHapusAgenda(data) {
  try {
    return hapusAgenda(data.rowIndex);
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiSiarkanPengingatAgenda(data) {
  try {
    const result = siarkanPengingatAgenda(data.rowIndex);
    return result; 
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiNormalizeSheetDates() {
  try {
    const result = normalizeSheetDates();
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiCreateDailyTriggers() {
  try {
    const result = createDailyTriggers();
    return result; 
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetComputerDetails(data) {
  try {
    const result = getComputerDetails(data.computerName);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiCompleteLicenseCleanup(data) {
  try {
    return completeLicenseCleanup(data.requestId, data.rowIndex, data.checkAnydesk);
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGenerateAnydeskPassword(data) {
  try {
    const result = generateAnydeskPassword(data.computerName, data.dateStr);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetExpiringLicenses() {
  try {
    const licenses = getExpiringLicenses(30);
    return { success: true, data: licenses };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetDashboardDebugInfo() {
  try {
    const result = getDashboardDebugInfo();
    return result; 
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetExpiredUsage() {
  try {
    return getExpiredUsage();
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function apiGetActiveSoftwareUsers(data) {
  try {
    const result = getActiveSoftwareUsers(data.softwareName);
    return { success: true, data: result };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

// 1. Submit Unified Request Data (Enhanced for Computer Management)
function submitTextData(reg, emailAddress) {
  try {
    const ss = getSS();
    let sheetName = 'Response';
    if (reg.keperluanPenggunaan === 'Mitra') {
        sheetName = 'Mitra';
    }
    
    let responseSheet = ss.getSheetByName(sheetName);
    if (!responseSheet) {
        if (sheetName === 'Mitra') {
           // Auto-create Mitra sheet if missing
           responseSheet = ss.insertSheet('Mitra');
        } else {
           return { success: false, message: 'Response sheet not found' };
        }
    }

    // --- Dynamic Column Mapping ---
    let headers = responseSheet.getLastColumn() > 0 ? 
                  responseSheet.getRange(1, 1, 1, responseSheet.getLastColumn()).getValues()[0] : 
                  [];
    
    // If Mitra sheet is new/empty, initialize headers
    if (sheetName === 'Mitra' && headers.length === 0) {
        headers = ['Timestamp', 'Email Address', 'Nama', 'NIK / NPWP', 'Asal Institusi', 'Alamat Institusi', 'Phone', 'Jangka Waktu', 'Software', 'Surat Keterangan', 'Identitas KTP / NPWP', 'Surat Persetujuan Kadep', 'Invoice', 'Bukti Pembayaran', 'Needs_Computer', 'Computer_Room_Preference', 'Preferred_Computer', 'Status', 'Request_ID', 'Admin_Notes', 'Approval_Date', 'Assigned_Computer', 'Expiration_Date', 'Activation_Key', 'Cleanup_Date'];
        responseSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        SpreadsheetApp.flush();
    }

    const hMap = {};
    headers.forEach((h, i) => { hMap[h.toString().toLowerCase().trim()] = i; });
    
    // Helper to extract index safely (Strict Name Only)
    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di sheet Response!`);
      return idx !== undefined ? idx : -1;
    };

    // DOUBLE CHECK: Is the computer still available?
    const isRenewal = (reg.isRenewal === true || reg.isRenewal === 'true');
    
    // --- CHECK QUOTA BEFORE SUBMITTING ---
    // For Renewal or Mitra, we skip academic quota check
    if (!isRenewal && reg.keperluanPenggunaan !== 'Mitra') {
      const quotaCheck = checkLicenseQuotas(reg.software);
      if (!quotaCheck.success) {
        return { success: false, message: quotaCheck.message };
      }
    }
    
    // If Renewal, ensure we have the old computer info
    if (isRenewal && reg.previousRequestId && !reg.preferredComputer) {
        const oldData = getRenewalData(reg.previousRequestId);
        if (oldData.success) {
            reg.preferredComputer = oldData.data.preferredComputer;
        }
    }

    if (reg.needsComputer && reg.preferredComputer) {
      // Logic: If Renewal, we ALLOW "In-Use" status for the SAME computer.
      if (!isRenewal && reg.preferredComputer !== 'ANTREAN') {
         const isAvailable = isComputerActuallyAvailable(reg.preferredComputer);
         if (!isAvailable) {
            return { success: false, message: 'Maaf, komputer ' + reg.preferredComputer + ' baru saja dipesan orang lain.' };
         }
      }
    }

    // Logic Generation
    const requestId = isRenewal && reg.previousRequestId ? reg.previousRequestId : generateRequestId();
    const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
    const joinString = (reg.computerUserName && reg.computerHostname) ? reg.computerUserName + "@" + reg.computerHostname : "";
    const fileStatus = (reg.linkSurat && reg.linkSurat.length > 5) ? reg.linkSurat : "Uploading...";
    
    // Determine request type
    const rules = getSoftwareRules();
    const selectedSoftwares = reg.software ? reg.software.split(',').map(s => s.trim()) : [];
    
    // Helper: partial validation
    // Find all rules for selected softwares (Partial Match)
    // Rule Key (e.g. "Autodesk") is substring of Selection (e.g. "Autodesk Revit")
    const matchedRules = selectedSoftwares.flatMap(sel => {
        const key = Object.keys(rules).find(k => sel.toLowerCase().includes(k.toLowerCase()));
        return key ? rules[key] : [];
    });

    // FIX: case-insensitive checks because getSoftwareRules() stores rules as lowercase
    const hasBorrow = matchedRules.some(r => r.toLowerCase().includes('borrow license'));
    const hasMakeLabOptional = matchedRules.some(r => r.toLowerCase().includes('cloud license') || r.toLowerCase().includes('akses lisensi server'));
    
    // Fix: Dynamic Truthiness check (Handles "false" string from JSONP)
    const needsComputer = (reg.needsComputer === true || reg.needsComputer === 'true');
    
    let requestType = "Cloud License"; // Default fallback for software-only requests
    const hasServerLicense = matchedRules.some(r => r.toLowerCase().includes('akses lisensi server'));

    if (needsComputer) {
         requestType = (reg.software) ? "Lisensi + Komputer" : "Komputer";
    } else {
        // No computer requested
        if (hasBorrow) requestType = "Borrow License";
        else if (hasServerLicense) requestType = "Akses Lisensi Server";
        else if (hasMakeLabOptional) requestType = "Cloud License";
    }

    // Prepare Row Data (Dynamic)
    const newRow = new Array(headers.length).fill(""); // Initialize with empty strings
    
    const setVal = (name, val) => {
      const idx = getIdx(name);
      if (idx !== -1) newRow[idx] = val;
    };

    // Map Data to Columns (Using exact headers from user list)
    setVal('Timestamp', timestamp);
    setVal('Email Address', emailAddress);
    setVal('Nama', reg.nama);
    setVal('Phone', reg.phone);
    setVal('Email UGM', reg.emailUGM);
    setVal('NIM', reg.nim);
    setVal('Topik / Judul', reg.topikJudul);
    setVal('Prodi', reg.prodi);
    setVal('Universitas', reg.universitas);
    setVal('Keperluan Penggunaan', reg.keperluanPenggunaan);
    setVal('Software', reg.software);
    // FIX "Mei" BUG: Store as Date object instead of string for proper sorting/filtering
    const dMulai = parseDateSheet(reg.mulaiPemakaian) || reg.mulaiPemakaian;
    const dAkhir = parseDateSheet(reg.akhirPemakaian) || reg.akhirPemakaian;
    setVal('Mulai Pemakaian', dMulai);
    setVal('Akhir Pemakaian', dAkhir);
    setVal('Dosen Pembimbing / Pengampu', reg.dosenPembimbing);
    
    setVal('Catatan Tambahan', reg.catatan || "");
    setVal('Progres Sebelumnya', reg.progres || "");
    setVal('Target Selanjutnya', reg.target || "");
    setVal('Kendala', reg.kendala || "");
    
    setVal('Computer UserName', reg.computerUserName);
    setVal('Computer Hostname', reg.computerHostname);
    setVal('JOIN', joinString);
    setVal('Surat Keterangan', fileStatus);
    
    // Mitra Specific
    if (reg.keperluanPenggunaan === 'Mitra') {
        setVal('NIK / NPWP', reg.nikNpwp || "");
        setVal('Asal Institusi', reg.asalInstitusi || "");
        setVal('Alamat Institusi', reg.alamatInstitusi || "");
        setVal('Jangka Waktu', reg.jangkaWaktu || "");
        setVal('Identitas KTP / NPWP', reg.linkIdentitas || "");
    }
    
    // New Columns
    setVal('Request_ID', requestId);
    setVal('Request_Type', requestType);
    setVal('Needs_Computer', needsComputer);
    setVal('Computer_Room_Preference', reg.computerRoomPreference || "");
    setVal('Preferred_Computer', reg.preferredComputer || "");
    // Support status override from frontend (Milestone 20)
    // Normalize to uppercase 'ANTREAN' so hasActiveQueue detection works correctly
    let rawStatus = reg.status || (reg.preferredComputer === 'ANTREAN' ? 'ANTREAN' : '');
    if (!rawStatus) {
      rawStatus = (reg.requestType === 'Mitra') ? 'Pending - Izin' : 'Pending - Approval';
    }
    const normalizedStatus = (rawStatus.toLowerCase() === 'antrean') ? 'ANTREAN' : rawStatus;
    setVal('Status', normalizedStatus);
    setVal('Extension_Count', 0); // Initialize for new requests

    // --- PENTING LOCK ONLY FOR WRITE OPERATIONS ---
    const lock = LockService.getScriptLock();
    lock.waitLock(15000); // 15 seconds timeout
    try {
        // Mark previous request as RENEWED if exists
        if (isRenewal && reg.previousRequestId) {
            try {
                const respSheet = ss.getSheetByName('Response');
                const rData = respSheet.getDataRange().getValues();
                const rHeaders = rData[0].map(h => h.toString().toLowerCase().trim());
                const reqCol = rHeaders.indexOf('request_id');
                const statCol = rHeaders.indexOf('status');
                
                if (reqCol !== -1 && statCol !== -1) {
                    // Look for the LATEST entry with this ID that is NOT already Renewed
                    // We go backwards to find the most recent one
                    for (let i = rData.length - 1; i >= 1; i--) {
                        if (rData[i][reqCol] === reg.previousRequestId && rData[i][statCol] !== 'Renewed') {
                            respSheet.getRange(i + 1, statCol + 1).setValue('Renewed');
                            // In shared ID system, there might be multiple old ones, but usually just one is active
                            break; 
                        }
                    }
                }
            } catch (e) {
                console.error("Error marking old request as Renewed: " + e);
            }
        }

        // --- Batal Cleanup Logika (Milestone 18) ---
        // Jika user kembali memohon di unit yang sama, hapus rencana penghapusan data lama
        if (emailAddress && reg.preferredComputer) {
            try {
                const cleanupIdx = getIdx('Cleanup_Date');
                const emailIdx = getIdx('Email Address');
                const assignedCompIdx = getIdx('Assigned_Computer'); // Important: where data actually lives
                const prefCompIdx = getIdx('Preferred_Computer');

                if (cleanupIdx !== -1 && emailIdx !== -1) {
                    const rData = responseSheet.getDataRange().getValues();
                    const targetEmail = emailAddress.toLowerCase().trim();
                    const targetComp = reg.preferredComputer.trim().toLowerCase();

                    for (let i = rData.length - 1; i >= 1; i--) {
                        const rowEmail = (rData[i][emailIdx] || "").toString().toLowerCase().trim();
                        // Check against both assigned AND preferred to be safe
                        const rowAssigned = (rData[i][assignedCompIdx] || "").toString().trim().toLowerCase();
                        const rowPref = (rData[i][prefCompIdx] || "").toString().trim().toLowerCase();
                        const hasCleanup = rData[i][cleanupIdx] !== "";

                        if (rowEmail === targetEmail && (rowAssigned === targetComp || rowPref === targetComp) && hasCleanup) {
                            responseSheet.getRange(i + 1, cleanupIdx + 1).clearContent();
                        }
                    }
                }
            } catch (e) {
                console.error("Error clearing old Cleanup_Date: " + e);
            }
        }

        responseSheet.appendRow(newRow);
        const lastRow = responseSheet.getLastRow();
        
        // Apply date format to the newly added row
        const mulaiIdx = getIdx('Mulai Pemakaian');
        const akhirIdx = getIdx('Akhir Pemakaian');
        if (mulaiIdx !== -1) responseSheet.getRange(lastRow, mulaiIdx + 1).setNumberFormat("dd-MMM-yyyy");
        if (akhirIdx !== -1) responseSheet.getRange(lastRow, akhirIdx + 1).setNumberFormat("dd-MMM-yyyy");

        SpreadsheetApp.flush(); // FORCE SYNC TO SHEET
    } finally {
        lock.releaseLock();
    }

    // Kirim email secara non-blocking: error email tidak boleh menggagalkan submit
    if (reg.linkSurat && reg.linkSurat.length > 5) {
      try {
        sendNotificationEmails(newRow, reg.linkSurat, headers);
      } catch (emailErr) {
        console.error('Email notification error (non-blocking):', emailErr);
      }
    }

    return { 
      success: true, 
      rowIndex: responseSheet.getLastRow(),
      sheetName: sheetName,
      requestId: requestId,
      needsComputer: reg.needsComputer,
      requestType: requestType
    };
  } catch (e) {
    console.error("Critical error in submitTextData: " + e);
    return { success: false, message: e.toString() };
  }
}

// 2. Upload File Fisik (Langkah Kedua - Jika Metode Upload)
function uploadFileAndUpdateRow(rowIndex, fileObj, sheetName, targetCol, requestId) {
  sheetName = sheetName || 'Response';
  targetCol = targetCol || 'Surat Keterangan';
  console.log(`Starting file upload for row ${rowIndex} in ${sheetName} to ${targetCol}`);
  console.time("upload_process");
  
  try {
    const uploadFolderId = getConfig('UPLOAD_FOLDER_ID');
    if (!uploadFolderId) throw new Error("UPLOAD_FOLDER_ID not found in Config!");
    
    const folder = DriveApp.getFolderById(uploadFolderId);
    if (!folder) throw new Error("Upload folder not accessible!");

    // Robust Base64 Handling: Remove prefix if present (e.g. data:image/png;base64,)
    let base64Data = fileObj.data;
    if (base64Data.includes(',')) {
      base64Data = base64Data.split(',')[1];
    }
    
    const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), fileObj.mimeType, fileObj.name);
    const file = folder.createFile(blob);
    const fileUrl = file.getUrl();
    console.log(`File created successfully: ${fileUrl}`);
    
    const ss = getSS();
    let sheet = ss.getSheetByName(sheetName);
    
    if (!sheet) {
        throw new Error(`Sheet '${sheetName}' tidak ditemukan! Proses dihentikan.`);
    }

    const targetRow = parseInt(rowIndex);
    let finalRow = -1;
    
    if (requestId) {
        const headers = sheet.getRange(1, 1, 1, Math.min(sheet.getLastColumn(), 30)).getValues()[0];
        const reqIdIdx = headers.findIndex(h => (h || "").toString().toLowerCase().trim() === 'request_id');
        
        if (reqIdIdx === -1) {
            throw new Error(`Kolom 'Request_ID' tidak ditemukan di sheet '${sheetName}'!`);
        }
        
        // 1. Cek baris yang diberikan terlebih dahulu (Efisiensi)
        if (!isNaN(targetRow) && targetRow > 1 && targetRow <= sheet.getLastRow()) {
            if (sheet.getRange(targetRow, reqIdIdx + 1).getValue().toString().trim() === requestId) {
                finalRow = targetRow;
            }
        }
        
        // 2. Jika tidak cocok, cari dari bawah ke atas (Robustness)
        if (finalRow === -1) {
            console.warn(`RowIndex mismatch untuk ID ${requestId}. Mencari di seluruh sheet ${sheetName}...`);
            const allIds = sheet.getRange(1, reqIdIdx + 1, sheet.getLastRow(), 1).getValues();
            for (let i = allIds.length - 1; i >= 0; i--) {
                if (allIds[i][0].toString().trim() === requestId) {
                    finalRow = i + 1;
                    break;
                }
            }
        }

        if (finalRow === -1) {
            throw new Error(`Request_ID '${requestId}' tidak ditemukan di sheet '${sheetName}'!`);
        }
    } else {
        // Jika tidak ada requestId, kita terpaksa percaya pada rowIndex (biasanya untuk sistem lama)
        finalRow = targetRow;
    }

    if (isNaN(finalRow) || finalRow <= 0) {
        throw new Error(`Gagal menentukan baris target untuk pembaruan di sheet '${sheetName}'.`);
    }
    
    const lastCol = sheet.getLastColumn();
    if (lastCol === 0) throw new Error(`Sheet ${sheetName} is empty! Cannot find target column.`);
    
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const hMap = {};
    headers.forEach((h, i) => { 
      if (h) hMap[h.toString().toLowerCase().trim()] = i; 
    });
    
    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };
    
    // Find URL column (STRICT)
    let urlColIdx = getIdx(targetCol);

    if (urlColIdx !== -1) {
       // Update Column (1-based)
       sheet.getRange(finalRow, urlColIdx + 1).setValue(fileUrl);
       SpreadsheetApp.flush(); 
       const logMsg = `Updated ${headers[urlColIdx]} for row ${finalRow} (${requestId})`;
       console.log(`Sheet '${sheetName}' updated: ${logMsg}`);
       if (typeof writeLog === 'function') writeLog("System", "Upload_Success", logMsg + " in " + sheetName);
    } else {
       const errMsg = `Kolom '${targetCol}' tidak ditemukan di sheet '${sheetName}'! Found headers: ${headers.join(', ')}`;
       console.warn(errMsg);
       if (typeof writeLog === 'function') writeLog("System", "Upload_Error", errMsg);
    }
    
    // Fetch FULL row for email
    const rowData = sheet.getRange(finalRow, 1, 1, sheet.getLastColumn()).getValues()[0];
    
    // Deferred Email Sending - ONLY for the main letter file
    if (targetCol === 'Surat Keterangan' || targetCol === 'Surat Permohonan') {
        console.log("Sending notification emails...");
        sendNotificationEmails(rowData, fileUrl, headers);
    }
    
    console.timeEnd("upload_process");
    return { success: true, fileUrl: fileUrl };
  } catch (e) {
    console.error("Critical error in uploadFileAndUpdateRow: " + e);
    console.timeEnd("upload_process");
    return { success: false, message: "Upload failed: " + e.toString() };
  }
}

/**
 * ======================================================================
 * EMAIL SYSTEM
 * ======================================================================
 */
function sendNotificationEmails(row, fileUrl, headers) {
  // Safe Fallback if headers missing (should not happen with new calls)
  if (!headers) {
    console.error("Missing headers in sendNotificationEmails");
    return; 
  }

  const hMap = {};
  const headerKeys = headers.map(h => h.toString().toLowerCase().trim());
  headerKeys.forEach((h, i) => { hMap[h] = i; });
  
  console.log(`Notification Debug: Found ${headerKeys.length} headers. Mitra detection keys: 'asal institusi'=${hMap['asal institusi']}, 'nik / npwp'=${hMap['nik / npwp']}`);
  
  const getVal = (name) => {
    const idx = hMap[name.toLowerCase().trim()];
    if (idx === undefined) {
      console.warn(`Warning: Kolom '${name}' tidak ditemukan di header (Notification)!`);
      return "";
    }
    return row[idx];
  };

  const formatFull = (val) => formatDateFullIndo(val);
  const formatFullHMS = (val) => {
    const d = parseDateSheet(val);
    if (!d) return "-";
    const timeStr = Utilities.formatDate(d, Session.getScriptTimeZone(), "HH:mm:ss");
    return `${formatDateFullIndo(d)} ${timeStr}`;
  };

  const escapeHtml = (unsafe) => {
    if (!unsafe) return "";
    return unsafe.toString()
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
  };

  // Extract Data Dynamically (Strict)
  // Robust Mitra Detection: Check for multiple unique Mitra headers
  const isMitraForm = (hMap['asal institusi'] !== undefined || hMap['nik / npwp'] !== undefined); 
  const timestamp = formatFullHMS(getVal('Timestamp'));
  const emailAddress = getVal('Email Address');
  const emailUgm = getVal('Email UGM');
  let emails = [];
  if (emailAddress && emailAddress.toString().includes('@')) emails.push(emailAddress.toString().trim());
  if (emailUgm && emailUgm.toString().includes('@')) emails.push(emailUgm.toString().trim());
  const emailUser = [...new Set(emails)].join(',');
  const nama = escapeHtml(getVal('Nama'));
  const phone = escapeHtml(getVal('Phone'));
  const nim = escapeHtml(getVal('NIM'));
  const topik = escapeHtml(getVal('Topik / Judul'));
  const prodiRaw = escapeHtml(getVal('Prodi'));
  const universitas = escapeHtml(getVal('Universitas'));
  const keperluan = isMitraForm ? 'Mitra' : escapeHtml(getVal('Keperluan Penggunaan'));
  const software = escapeHtml(getVal('Software'));
  const requestType = escapeHtml(getVal('Request_Type'));
  const compUser = escapeHtml(getVal('Computer UserName'));
  const compHost = escapeHtml(getVal('Computer Hostname'));
  const mulai = formatFull(getVal('Mulai Pemakaian'));
  const akhir = formatFull(getVal('Akhir Pemakaian'));
  const dosen = escapeHtml(getVal('Dosen Pembimbing / Pengampu'));
  const progres = escapeHtml(getVal('Progres Sebelumnya'));
  
  // Mitra Fields
  const asalInstitusi = escapeHtml(getVal('Asal Institusi'));
  const nikNpwp = escapeHtml(getVal('NIK / NPWP'));
  const alamatInstitusi = escapeHtml(getVal('Alamat Institusi'));
  const jangkaWaktu = escapeHtml(getVal('Jangka Waktu'));
  const identityUrl = getVal('Identitas KTP / NPWP'); // URL to KTP file
  const catatan = isMitraForm ? "" : escapeHtml(getVal('Catatan Tambahan')); // Mitra sheet has no Catatan column
  let prodiDisplay = (prodiRaw === 'Non-UGM' && universitas) ? `Non-UGM (${universitas})` : prodiRaw;

  // HTML Khusus Info Server
  let serverInfoHtml = "";
  if (requestType.includes("Server") || (compUser && compHost)) {
    serverInfoHtml = `<tr><td style="font-weight: bold; padding: 4px;">Akses Server</td><td style="padding: 4px;">: ${compUser}@${compHost}</td></tr>`;
  }

  // --- A. PENGIRIMAN EMAIL KONFIRMASI ---
  console.log(`Notification Info: isMitraForm=${isMitraForm}. Starting email routine...`);
  if (isMitraForm) {
    sendEmailToMitra({
      nama, emailUser, asalInstitusi, nikNpwp, alamatInstitusi, jangkaWaktu,
      software, requestType, fileUrl, identityUrl, timestamp, serverInfoHtml
    });
  } else {
    // RUTIN EMAIL KE MAHASISWA
    const subjectStudent = `[Komputasi DTSL] Konfirmasi Permohonan - ${nama}`;
    const bodyStudent = `
      <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6;">
        <h3 style="color: #0d6efd;">Bukti Permohonan Layanan Komputasi</h3>
        <p>Halo <strong>${nama}</strong>,</p>
        <p>Data permohonan Anda telah berhasil tersimpan. Berikut rekapitulasi data Anda:</p>
        <table style="border-collapse: collapse; width: 100%; max-width: 600px;">
          <tr><td style="width: 160px; font-weight: bold; padding: 4px;">Nama / NIM</td><td style="padding: 4px;">: ${nama} (${nim})</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Prodi</td><td style="padding: 4px;">: ${prodiDisplay}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Dosen Pengampu</td><td style="padding: 4px;">: ${dosen || '-'}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Topik / Judul</td><td style="padding: 4px;">: ${topik || '-'}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Keperluan</td><td style="padding: 4px;">: ${keperluan}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Software</td><td style="padding: 4px;">: ${software}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Tipe Akses</td><td style="padding: 4px;">: ${requestType}</td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Rencana Penggunaan</td><td style="padding: 4px;">: ${mulai} s/d ${akhir || '-'}</td></tr>
          ${serverInfoHtml}
          <tr><td style="font-weight: bold; padding: 4px;">Surat Keterangan</td><td style="padding: 4px;">: <a href="${fileUrl}">Lihat Dokumen</a></td></tr>
          <tr><td style="font-weight: bold; padding: 4px;">Waktu Submit</td><td style="padding: 4px;">: ${timestamp}</td></tr>
        </table>
        <br>
        <p><strong>Status: &#8987; Menunggu Verifikasi Admin</strong><br>
        <span style="font-size: 13px;">Kami akan memverifikasi berkas Anda. Informasi akses akan dikirimkan melalui email berikutnya.</span></p>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 12px; color: #888;"><em>Email otomatis Layanan Komputasi DTSL FT UGM.</em></p>
      </div>
    `;
    const adminEmail = getConfig('ADMIN_EMAIL');
    try {
      GmailApp.sendEmail(emailUser, subjectStudent, "", { htmlBody: bodyStudent, name: "Admin Layanan Komputasi DTSL", replyTo: adminEmail });
    } catch (e) { console.error("Student Email Error: " + e); }
  }

  // --- B. EMAIL KE ADMIN ---
  const adminEmail = getConfig('ADMIN_EMAIL');
  if (adminEmail && adminEmail.includes("@")) {
    const paramsAdmin = {
      nama, nim, emailUser, phone, asalInstitusi, nikNpwp, alamatInstitusi,
      prodiDisplay, dosen, topik, keperluan, software, requestType,
      mulai, akhir, jangkaWaktu, fileUrl, identityUrl, timestamp, serverInfoHtml, catatan, adminEmail
    };

    if (isMitraForm) {
      sendAdminMitraNotification(paramsAdmin);
    } else {
      // RUTIN EMAIL ADMIN UNTUK MAHASISWA
      const isRenewal = (progres && progres.trim().length > 0);
      const subjectTag = isRenewal ? '[RENEWAL]' : '[NEW]';
      const subjectAdmin = `${subjectTag} ${software} - ${nama}`;
      const safeReplyTo = (emailUser && emailUser.includes("@")) ? emailUser : adminEmail;
      const titleText = isRenewal ? "Perpanjangan Penggunaan Layanan Komputasi" : "Permohonan Baru Layanan Komputasi";
      
      const bodyAdmin = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333;">
          <h3 style="color: #d63384;">&#128276; ${titleText}</h3>
          <p><strong>Aksi:</strong> <a href="https://dtslftugm.github.io/komputasi/admin.html">Buka Admin Dashboard</a> | <a href="${fileUrl}">Lampiran</a> | <a href="mailto:${emailUser}">Balas Email</a> | <a href="${phone}">WhatsApp</a></p>
          <hr>
          <table style="border-collapse: collapse; width: 100%; max-width: 600px;">
            <tr><td style="width: 140px; font-weight: bold; padding: 4px;">Nama</td><td style="padding: 4px;">: ${nama} (${nim})</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Kontak</td><td style="padding: 4px;">: ${phone} | ${emailUser}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Prodi</td><td style="padding: 4px;">: ${prodiDisplay}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Dosen Pengampu</td><td style="padding: 4px;">: ${dosen || '-'}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Topik / Judul</td><td style="padding: 4px;">: ${topik || '-'}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Keperluan</td><td style="padding: 4px;">: ${keperluan}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Software</td><td style="padding: 4px;">: ${software}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Tipe Akses</td><td style="padding: 4px;">: ${requestType}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Rencana Penggunaan</td><td style="padding: 4px;">: ${mulai} s/d ${akhir || '-'}</td></tr>
            ${serverInfoHtml}
            <tr><td style="font-weight: bold; padding: 4px;">Catatan Tambahan</td><td style="padding: 4px;">: ${catatan || '-'}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Spreadsheet</td><td style="padding: 4px;">: <a href="https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}">Link Data</a></td></tr>
          </table>
        </div>
      `;
      try {
        GmailApp.sendEmail(adminEmail, subjectAdmin, "", { htmlBody: bodyAdmin, name: "Sistem Layanan Komputasi", replyTo: safeReplyTo });
      } catch (e) { console.error("Admin Email Error: " + e); }
    }
  } else {
    console.warn("Skipping Admin Email: Value is invalid or empty: '" + adminEmail + "'");
  }

  // --- C. NOTIFIKASI BIRO (MITRA ONLY) ---
  // Keuangan TIDAK dinotifikasi di sini; mereka akan dihubungi setelah Surat Kadep selesai
  if (keperluan === 'Mitra') {
    const biroEmails = getEmailsByRole('biro');
    if (biroEmails.length > 0) {
      const subjectBiro = `[IZIN MITRA] Verifikasi Permohonan Layanan - ${asalInstitusi}`;
      const bodyBiro = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333;">
          <h3 style="color: #6f42c1;">📝 Permohonan Mitra Baru — Perlu Surat Persetujuan KaDep</h3>
          <p>Terdapat permohonan baru penggunaan layanan Lab Komputasi oleh Pihak Ketiga (Mitra). Mohon segera diproses Surat Persetujuan Ketua Departemen sesuai prosedur.</p>
          <hr>
          <table style="border-collapse: collapse; width: 100%;">
            <tr><td style="width: 150px; font-weight: bold; padding: 4px;">Instansi Mitra</td><td style="padding: 4px;">: ${asalInstitusi}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Nama PIC</td><td style="padding: 4px;">: ${nama}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Alamat</td><td style="padding: 4px;">: ${alamatInstitusi}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">NIK / NPWP</td><td style="padding: 4px;">: ${nikNpwp}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Software</td><td style="padding: 4px;">: ${software}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Jangka Waktu</td><td style="padding: 4px;">: ${jangkaWaktu}</td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Surat Keterangan</td><td style="padding: 4px;">: <a href="${fileUrl}">Download Surat</a></td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Identitas Dokumen</td><td style="padding: 4px;">: <a href="${identityUrl}">Buka KTP/NPWP</a></td></tr>
            <tr><td style="font-weight: bold; padding: 4px;">Spreadsheet</td><td style="padding: 4px;">: <a href="https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}">Buka Sheet Mitra</a></td></tr>
          </table>
          <p style="font-size: 12px; color: #666; margin-top: 15px;">Setelah surat selesai, upload atau paste link surat melalui Admin Dashboard agar staf keuangan dapat segera memproses invoice.</p>
        </div>
      `;
      biroEmails.forEach(email => {
        try {
          GmailApp.sendEmail(email, subjectBiro, "", { htmlBody: bodyBiro, name: "Sistem Komputasi Mitra" });
        } catch (e) { console.error("Biro Email Error to " + email + ": " + e); }
      });
    } else {
      console.warn("Tidak ada staf dengan role 'biro' ditemukan di Users sheet.");
    }
  }
}

/**
 * RUTIN EMAIL KHUSUS MITRA (NOTIFIKASI AWAL)
 */
function sendEmailToMitra(p) {
  const subject = `[MITRA] Konfirmasi Permohonan - ${p.nama}`;
  const body = `
    <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6;">
      <h3 style="color: #6f42c1; border-bottom: 2px solid #6f42c1; padding-bottom: 10px;">Konfirmasi Permohonan Layanan (Mitra)</h3>
      <p>Halo <strong>${p.nama}</strong>,</p>
      <p>Terima kasih telah mengajukan permohonan layanan komputasi. Berikut adalah data yang telah kami terima:</p>
      <table style="background-color: #f3f0f7; width: 100%; border-collapse: collapse; border: 1px solid #dcd3f3;">
        <tr><td style="width: 160px; font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">Nama Lengkap</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: ${p.nama}</td></tr>
        <tr><td style="font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">Asal Institusi</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: ${p.asalInstitusi || '-'}</td></tr>
        <tr><td style="font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">NIK / NPWP</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: ${p.nikNpwp || '-'}</td></tr>
        <tr><td style="font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">Software</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: ${p.software}</td></tr>
        <tr><td style="font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">Jangka Waktu</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: ${p.jangkaWaktu || '-'}</td></tr>
        ${p.serverInfoHtml}
        <tr><td style="font-weight: bold; padding: 8px; border-bottom: 1px solid #ddd;">Dokumen Identitas</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">: <a href="${p.identityUrl || p.fileUrl}">Lihat File</a></td></tr>
      </table>
      <br>
      <div style="background-color: #fff3cd; padding: 15px; border-left: 5px solid #ffc107; border-radius: 4px;">
        <strong>Informasi Selanjutnya:</strong><br>
        <p style="margin: 5px 0;">1. Admin akan memverifikasi berkas Anda.</p>
        <p style="margin: 5px 0;">2. Kami akan mengirimkan <strong>Draf Invoice</strong> dan instruksi pembayaran setelah permohonan disetujui.</p>
        <p style="margin: 5px 0;">3. Akses komputasi akan diberikan setelah bukti pembayaran diverifikasi.</p>
      </div>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="font-size: 12px; color: #888;"><em>Sistem Otomatis Layanan Komputasi DTSL FT UGM.</em></p>
    </div>
  `;
  
  const adminEmail = getConfig('ADMIN_EMAIL');
  try {
    GmailApp.sendEmail(p.emailUser, subject, "", { htmlBody: body, name: "Layanan Komputasi DTSL", replyTo: adminEmail });
  } catch (e) { console.error("Mitra Notification Email Error: " + e); }
}

/**
 * RUTIN EMAIL ADMIN KHUSUS MITRA
 */
function sendAdminMitraNotification(p) {
  const subject = `[MITRA NEW] ${p.software} - ${p.nama}`;
  const body = `
    <div style="font-family: sans-serif; font-size: 14px; color: #333;">
      <h3 style="color: #6f42c1;">&#128226; Permohonan Mitra Baru</h3>
      <p><strong>Aksi:</strong> <a href="${p.fileUrl}">Cek KTP/Surat</a> | <a href="mailto:${p.emailUser}">Balas Email</a> | <a href="${p.phone}">WhatsApp</a></p>
      <hr>
      <table style="border-collapse: collapse; width: 100%; max-width: 600px;">
        <tr><td style="width: 140px; font-weight: bold; padding: 4px;">Nama Lengkap</td><td style="padding: 4px;">: ${p.nama}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">NIK / NPWP</td><td style="padding: 4px;">: ${p.nikNpwp || '-'}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">Asal Institusi</td><td style="padding: 4px;">: ${p.asalInstitusi || '-'}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">Alamat Institusi</td><td style="padding: 4px;">: ${p.alamatInstitusi || '-'}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">Kontak User</td><td style="padding: 4px;">: ${p.phone} | ${p.emailUser}</td></tr>
        <tr style="background-color: #f8f9fa;"><td style="font-weight: bold; padding: 4px;">Software</td><td style="padding: 4px;">: ${p.software}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">Tipe Akses</td><td style="padding: 4px;">: ${p.requestType}</td></tr>
        <tr><td style="font-weight: bold; padding: 4px;">Jangka Waktu</td><td style="padding: 4px;">: ${p.jangkaWaktu || '-'}</td></tr>
        ${p.serverInfoHtml}
        <tr><td style="font-weight: bold; padding: 4px;">Spreadsheet</td><td style="padding: 4px;">: <a href="https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}">Buka Sheet Mitra</a></td></tr>
      </table>
      <p style="font-size: 12px; color: #666; margin-top: 15px;">Segera lakukan verifikasi pada Dashboard Admin agar draf invoice dapat dikirimkan ke Mitra.</p>
    </div>
  `;
  
  try {
    GmailApp.sendEmail(p.adminEmail, subject, "", { htmlBody: body, name: "Sistem Layanan Komputasi", replyTo: p.emailUser });
  } catch (e) { console.error("Admin Mitra Email Error: " + e); }
}

/**
 * Send approval email to student
 */
function sendApprovalEmail(row, sheetName = 'Response') {
    if (sheetName === 'Mitra') {
        return sendApprovalEmailToMitra(row);
    }
    const ss = getSS();
    const sheet = ss.getSheetByName(sheetName);
    const headers = sheet.getDataRange().getValues()[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    
    const getVal = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di Response (Approval Email)!`);
      return (idx !== undefined && idx !== -1) ? row[idx] : "";
    };

    const emailUgm = getVal('Email UGM');
    const emailAddr = getVal('Email Address');
    
    let emails = [];
    if (emailAddr && emailAddr.toString().includes('@')) emails.push(emailAddr.toString().trim());
    if (emailUgm && emailUgm.toString().includes('@')) emails.push(emailUgm.toString().trim());
    const emailUser = [...new Set(emails)].join(',');
    
    const nama = getVal('Nama');
    const softwareList = getVal('Software');
    const requestId = getVal('Request_ID');
    const requestType = getVal('Request_Type');
    const expirationDate = getVal('Expiration_Date');
    const activationKey = getVal('Activation_Key');
    const assignedComputer = getVal('Assigned_Computer');
    const roomPreference = getVal('Computer_Room_Preference');
    const adminNotes = getVal('Admin_Notes');
    
    // Fetch Software Resources & Rules
    const swMap = getSoftwareLinkMap();
    const softwareArray = softwareList ? softwareList.split(',').map(s => s.trim()) : [];
    
    // Check if any software requires "Borrow License" from rules
    const needsBorrowKey = softwareArray.some(sw => {
        // Use fuzzy matching for software name
        const swKey = Object.keys(swMap).find(k => sw.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(sw.toLowerCase()));
        const item = swKey ? swMap[swKey] : null;
        return item && item.rules && item.rules.some(r => r.includes('borrow license'));
    });
    
    let adminNotesHtml = "";
    if (adminNotes && adminNotes.trim()) {
        adminNotesHtml = `
            <div style="background-color: #fff3cd; border: 1px solid #ffe69c; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <h4 style="margin-top: 0; margin-bottom: 8px; color: #856404;">&#128221; Catatan Admin</h4>
                <p style="margin-bottom: 0; font-size: 14px; color: #856404; white-space: pre-wrap;">${adminNotes}</p>
            </div>
        `;
    }

    let accessInfoHtml = "";
    if (assignedComputer) {
        const comp = getComputerDetails(assignedComputer);
        if (comp) {
            const actualLocation = comp.location || roomPreference || "";
            const isResearchRoom = actualLocation === 'Ruang Penelitian';
            
            accessInfoHtml += `
                <div style="background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 15px; border-radius: 8px; margin: 15px 0;">
                    <h4 style="margin-top: 0; color: #495057;">&#128187; Akses Komputer Lab</h4>
                    <table style="width: 100%;">
                        <tr><td style="width: 150px; font-weight: bold;">Lokasi Ruang</td><td>: ${actualLocation || '-'}</td></tr>
                        <tr><td style="font-weight: bold;">Nama Komputer</td><td>: ${assignedComputer}</td></tr>
                        ${isResearchRoom ? `
                            <tr><td style="font-weight: bold;">AnyDesk ID</td><td>: ${comp.anydeskId || '-'}</td></tr>
                            <tr><td style="font-weight: bold;">AnyDesk Password</td><td>: ${comp.anydeskPassword || '-'}</td></tr>
                            <tr><td style="font-weight: bold;">IP Address</td><td>: ${comp.ipAddress || '-'}</td></tr>
                        ` : ""}
                    </table>
                    ${isResearchRoom ? 
                        `<p style="margin-bottom: 0; font-size: 13px;">Silakan gunakan aplikasi AnyDesk untuk meremote komputer tersebut. Teamviewer belum menerapkan limitasi durasi, gunakan bila butuh durasi lebih panjang.</p>` : 
                        `<p style="margin-top: 10px; margin-bottom: 0; font-size: 13px; color: #856404; font-weight: bold;">&#9888; Remote Desktop (AnyDesk) tidak diizinkan untuk ruangan ini. Silakan gunakan komputer secara fisik di Lab sesuai jadwal layanan.</p>`
                    }
                </div>
            `;
        }
    }
    
    if ((requestType === "Borrow License" || needsBorrowKey) && activationKey) {
        const keyTitle = needsBorrowKey ? "&#128273; License Activation Key / Borrow Key" : "&#128273; Kode Aktivasi Lisensi";
        const keyDesc = "Gunakan kode di atas untuk mengaktivasi software pada laptop pribadi Anda (sesuai panduan yang terlampir).";
        
        accessInfoHtml += `
            <div style="background-color: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <h4 style="margin-top: 0; color: #0c5460;">${keyTitle}</h4>
                <p style="font-size: 18px; font-family: monospace; font-weight: bold; background: #fff; padding: 10px; border-radius: 4px; border: 1px dashed #0c5460; text-align: center;">
                    ${activationKey}
                </p>
                <p style="margin-bottom: 0; font-size: 13px;">${keyDesc}</p>
            </div>
        `;
    }

    let swResourceHtml = "";
    softwareArray.forEach(sw => {
      // Fuzzy lookup to ensure guides are found even if names vary slightly
      const swKey = Object.keys(swMap).find(k => sw.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(sw.toLowerCase()));
      const links = swKey ? swMap[swKey] : null;

      if (links && (links.guide || links.vendor)) {
        swResourceHtml += `
          <div style="margin-top: 10px; padding: 12px; border: 1px solid #dee2e6; border-radius: 8px; background-color: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
            <div style="font-weight: bold; color: #212529; margin-bottom: 8px; border-bottom: 1px solid #eee; padding-bottom: 5px;">&#128230; ${sw}</div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              ${links.guide ? `<a href="${links.guide}" style="display: inline-block; padding: 8px 16px; background-color: #6c757d; color: #ffffff !important; text-decoration: none; border-radius: 50px; font-size: 12px; font-weight: bold;">&#128218; Panduan Setting</a>` : ""}
              ${links.vendor ? `<a href="${links.vendor}" style="display: inline-block; padding: 8px 16px; background-color: #0d6efd; color: #ffffff !important; text-decoration: none; border-radius: 50px; font-size: 12px; font-weight: bold;">&#128229; Link Download</a>` : ""}
            </div>
          </div>
        `;
      }
    });

    if (swResourceHtml) {
      swResourceHtml = `
        <div style="margin-top: 25px; background-color: #f8f9fa; padding: 15px; border-radius: 10px; border: 1px solid #e9ecef;">
          <h4 style="margin: 0 0 12px 0; color: #343a40; display: flex; align-items: center;">&#9881; Panduan Instalasi & Aktivasi</h4>
          ${swResourceHtml}
          <p style="font-size: 11px; color: #6c757d; margin-top: 12px; font-style: italic;">*Kami menyarankan Anda membaca panduan terlebih dahulu sebelum melakukan instalasi. Link download mungkin mengarah ke server Lab atau portal resmi vendor.</p>
        </div>
      `;
    }

    const formattedExpDate = formatDateFullIndo(expirationDate);

    const subject = `[KOMPUTASI DTSL] Permohonan DISETUJUI - ${requestId}`;
    const body = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #198754; border-bottom: 2px solid #198754; padding-bottom: 10px;">&#9989; Permohonan Disetujui</h2>
            <p>Halo <strong>${nama}</strong>,</p>
            <p>Kami telah memverifikasi dokumen Anda dan dengan senang hati memberitahukan bahwa permohonan layanan komputasi Anda telah <strong>DISETUJUI</strong>.</p>
            
            <table style="width: 100%; border-collapse: collapse; background: #f9f9f9; padding: 10px; border-radius: 5px;">
                <tr><td style="width: 150px; font-weight: bold; padding: 5px;">Request ID</td><td>: ${requestId}</td></tr>
                <tr><td style="font-weight: bold; padding: 5px;">Jenis Layanan</td><td>: ${requestType}</td></tr>
                <tr><td style="font-weight: bold; padding: 5px;">Software</td><td>: ${softwareList}</td></tr>
                <tr><td style="font-weight: bold; padding: 5px;">Tgl Berakhir</td><td>: <strong style="color: #d63384;">${formattedExpDate}</strong></td></tr>
            </table>

            ${adminNotesHtml}
            ${accessInfoHtml}
            ${swResourceHtml}

            <p style="margin-top: 20px;"><strong>Perhatian:</strong></p>
            <ul style="padding-left: 20px;">
                <li>Akses berlaku hingga tanggal berakhir tersebut di atas.</li>
                <li>Anda dapat mengajukan perpanjangan sebelum masa berlaku habis.</li>
                <li>Gunakan fasilitas ini dengan bijak dan hanya untuk keperluan akademis.</li>
            </ul>

            <p>Jika ada kendala teknis, silakan hubungi admin Komputasi DTSL.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 11px; color: #999; text-align: center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
        </div>
    `;

    try {
        GmailApp.sendEmail(emailUser, subject, "", { 
            htmlBody: body, 
            name: "Admin Layanan Komputasi DTSL",
            replyTo: getConfig('ADMIN_EMAIL')
        });
    } catch (e) {
        console.error("Approval Email Error: " + e);
    }
}

/**
 * RUTIN APPROVAL KHUSUS MITRA
 */
function sendApprovalEmailToMitra(row) {
    const ss = getSS();
    const sheet = ss.getSheetByName('Mitra');
    const headers = sheet.getDataRange().getValues()[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    
    const getVal = (name) => {
        const idx = hMap[name.toLowerCase().trim()];
        return (idx !== undefined && idx !== -1) ? row[idx] : "";
    };

    const emailUgm = getVal('Email UGM');
    const emailAddr = getVal('Email Address');
    let emails = [];
    if (emailAddr && emailAddr.toString().includes('@')) emails.push(emailAddr.toString().trim());
    if (emailUgm && emailUgm.toString().includes('@')) emails.push(emailUgm.toString().trim());
    const emailUser = [...new Set(emails)].join(',');
    const nama = getVal('Nama');
    const softwareList = getVal('Software');
    const expirationDate = getVal('Expiration_Date');
    const adminNotes = getVal('Admin_Notes');
    const formattedExpDate = formatDateFullIndo(expirationDate);

    const subject = `[MITRA] Permohonan DISETUJUI - ${nama}`;
    const body = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #6f42c1; border-bottom: 2px solid #6f42c1; padding-bottom: 10px;">&#9989; Permohonan Disetujui</h2>
            <p>Halo <strong>${nama}</strong>,</p>
            <p>Kami telah memverifikasi permohonan Anda dan saat ini statusnya adalah <strong>DISETUJUI</strong>.</p>
            
            <table style="width: 100%; border-collapse: collapse; background: #f3f0f7; padding: 10px; border-radius: 5px;">
                <tr><td style="width: 150px; font-weight: bold; padding: 5px;">Layanan</td><td>: ${softwareList}</td></tr>
                <tr><td style="font-weight: bold; padding: 5px;">Berakhir Hingga</td><td>: <strong style="color: #6f42c1;">${formattedExpDate}</strong></td></tr>
            </table>

            ${(function() {
                const assignedComp = getVal('Assigned_Computer');
                if (assignedComp && assignedComp !== '-' && assignedComp !== 'Auto Assign') {
                    const comp = getComputerDetails(assignedComp);
                    if (comp && comp.location === 'Ruang Penelitian') {
                        return `
                            <div style="background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 15px; border-radius: 8px; margin: 15px 0;">
                                <h4 style="margin-top: 0; color: #6f42c1;">&#128187; Akses Remote Desktop</h4>
                                <table style="width: 100%;">
                                    <tr><td style="width: 150px; font-weight: bold;">Nama Komputer</td><td>: ${assignedComp}</td></tr>
                                    <tr><td style="font-weight: bold;">AnyDesk ID</td><td>: ${comp.anydeskId || '-'}</td></tr>
                                    <tr><td style="font-weight: bold;">AnyDesk Password</td><td>: ${comp.anydeskPassword || '-'}</td></tr>
                                    <tr><td style="font-weight: bold;">IP Address</td><td>: ${comp.ipAddress || '-'}</td></tr>
                                </table>
                                <p style="margin-top: 10px; margin-bottom: 0; font-size: 13px;">Gunakan AnyDesk untuk mengakses komputer penelitian Anda secara remote.</p>
                            </div>
                        `;
                    }
                }
                return "";
            })()}

            ${(function() {
                const reqId = getVal('Request_ID');
                const invoiceLink = getVal('Invoice');
                const suratKadepLink = getVal('Surat Persetujuan Kadep');
                const frontendUrl = (getWebAppUrl() || 'https://dtslftugm.github.io/komputasi').replace(/\/+$/, '');
                const uploadUrl = frontendUrl + '/upload-bukti.html?id=' + encodeURIComponent(reqId);
                const invoiceHtml = invoiceLink ? `<p>&#128203; <strong>Invoice:</strong> <a href="${invoiceLink}" style="color:#6f42c1;">Lihat Invoice &amp; Kode Bayar</a></p>` : '';
                const suratHtml = suratKadepLink ? `<p>&#128196; <strong>Surat Persetujuan KaDep:</strong> <a href="${suratKadepLink}" style="color:#6f42c1;">Download Surat</a></p>` : '';
                return `
            <div style="background-color: #fff3cd; border: 1px solid #ffe69c; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <h4 style="margin-top: 0; margin-bottom: 8px; color: #856404;">&#128179; Instruksi Pembayaran &amp; Invoice</h4>
                ${suratHtml}
                ${invoiceHtml}
                <p>Silakan melakukan pembayaran sesuai invoice di atas. Setelah melakukan pembayaran, mohon unggah bukti pembayaran melalui tautan berikut:</p>
                <p style="text-align: center; margin-top: 15px;">
                    <a href="${uploadUrl}" style="background-color: #6f42c1; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-weight: bold;">Unggah Bukti Bayar</a>
                </p>
                ${adminNotes ? `<p style="margin-top: 10px; font-size: 13px;"><strong>Catatan:</strong> ${adminNotes}</p>` : ""}
            </div>`;
            })()}

            <p>Akses ke sistem komputasi akan kami aktifkan segera setelah bukti pembayaran Anda berhasil divalidasi oleh tim keuangan kami.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 11px; color: #999; text-align: center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
        </div>
    `;

    try {
        GmailApp.sendEmail(emailUser, subject, "", { htmlBody: body, name: "Layanan Komputasi DTSL (Mitra)", replyTo: getConfig('ADMIN_EMAIL') });
    } catch (e) { console.error("Mitra Approval Email Error: " + e); }
}


/**
 * Send rejection email to student
 */
function sendRejectionEmail(row, headers, sheetName = 'Response') {
    if (sheetName === 'Mitra') {
        return sendRejectionEmailToMitra(row, headers);
    }
    if (!headers) {
       console.error("Missing headers in sendRejectionEmail");
       return;
    }
    
    const isMitraForm = (sheetName === 'Mitra');
    const hMap = {};
    headers.forEach((h, i) => { hMap[h.toString().toLowerCase().trim()] = i; });
    
    const getVal = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      return (idx !== undefined && idx !== -1) ? row[idx] : "";
    };

    const emailUgm = getVal('Email UGM');
    const emailAddr = getVal('Email Address');
    let emails = [];
    if (emailAddr && emailAddr.toString().includes('@')) emails.push(emailAddr.toString().trim());
    if (emailUgm && emailUgm.toString().includes('@')) emails.push(emailUgm.toString().trim());
    const emailStudent = [...new Set(emails)].join(',');
    const nama = getVal('Nama');
    const requestId = getVal('Request_ID');
    const adminNotes = getVal('Admin_Notes');
    
    if (!emailStudent || !emailStudent.includes('@')) {
        console.error("Rejection Email Skipped: Invalid or missing email address for " + nama);
        return;
    }
    
    const subject = isMitraForm ? `Update Permohonan - ${nama}` : `[KOMPUTASI DTSL] Permohonan BELUM DISETUJUI - ${requestId}`;
    const body = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">&#9888; Permohonan Belum Disetujui</h2>
            <p>Halo <strong>${nama}</strong>,</p>
            <p>Mohon maaf, permohonan layanan komputasi Anda dengan ID <strong>${requestId}</strong> saat ini belum dapat disetujui dengan alasan berikut:</p>
            
            <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 8px; color: #721c24; margin: 15px 0;">
                <strong>Catatan Admin:</strong><br>
                ${adminNotes || "Dokumen tidak lengkap atau tanggal tidak sesuai."}
            </div>

            <p>Terima kasih atas pengertian serta perhatian Anda.</p>
            
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 11px; color: #999; text-align: center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
        </div>
    `;

    const adminEmail = getConfig('ADMIN_EMAIL');
    const options = { 
        htmlBody: body, 
        name: "Admin Layanan Komputasi DTSL"
    };
    if (adminEmail) options.replyTo = adminEmail;

    try {
        GmailApp.sendEmail(emailStudent, subject, "", options);
    } catch (e) {
        console.error("Rejection Email Error: " + e);
    }
}

/**
 * RUTIN REJECTION KHUSUS MITRA
 */
function sendRejectionEmailToMitra(row, headers) {
    const hMap = {};
    headers.forEach((h, i) => { hMap[h.toString().toLowerCase().trim()] = i; });
    const getVal = (name) => {
        const idx = hMap[name.toLowerCase().trim()];
        return (idx !== undefined && idx !== -1) ? row[idx] : "";
    };

    // Fix: declare variables that were missing
    const emailUgm = getVal('Email UGM');
    const emailAddr = getVal('Email Address');
    let emails = [];
    if (emailAddr && emailAddr.toString().includes('@')) emails.push(emailAddr.toString().trim());
    if (emailUgm && emailUgm.toString().includes('@')) emails.push(emailUgm.toString().trim());
    const emailUser = [...new Set(emails)].join(',');
    const nama = getVal('Nama');
    const adminNotes = getVal('Admin_Notes');

    if (!emailUser || !emailUser.includes('@')) {
        console.error("Mitra Rejection Email Skipped: Invalid or missing email address for " + nama);
        return;
    }

    const subject = `[MITRA] Update Permohonan - ${nama}`;
    const body = `
        <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">&#9888; Permohonan Belum Dapat Disetujui</h2>
            <p>Halo <strong>${nama}</strong>,</p>
            <p>Terima kasih atas permohonan yang Anda ajukan. Namun, mohon maaf saat ini kami belum dapat menyetujui permohonan tersebut dengan alasan:</p>
            <div style="background-color: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 8px; color: #721c24; margin: 15px 0;">
                ${adminNotes || 'Mohon hubungi admin untuk informasi lebih lanjut.'}
            </div>
            <p>Silakan hubungi admin jika ingin melakukan klarifikasi atau silakan melakukan permohonan ulang.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 11px; color: #999; text-align: center;">Layanan Komputasi DTSL FT UGM.</p>
        </div>
    `;

    const adminEmail = getConfig('ADMIN_EMAIL');
    const options = { 
        htmlBody: body, 
        name: "Layanan Komputasi DTSL (Mitra)"
    };
    if (adminEmail) options.replyTo = adminEmail;

    try {
        GmailApp.sendEmail(emailUser, subject, "", options);
    } catch (e) { console.error("Mitra Rejection Email Error: " + e); }
}


/**
 * 3. RENEWAL DATA FETCHER
 * Pre-fills form based on previous Request ID
 */
function getRenewalData(requestId) {
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const reqIdIdx = headers.indexOf('request_id');

    if (reqIdIdx === -1) return { success: false, message: "Column Request_ID not found" };

    // Iterate backwards to find the LATEST (most recent) request for this ID
    // We prefer a "Granted" or "Renewed" entry over "Pending" if multiple exist
    let renewalCount = 0;
    let latestRow = -1;

    for (let i = data.length - 1; i >= 1; i--) {
        if (data[i][reqIdIdx] == requestId) {
            const stat = (data[i][headers.indexOf('status')] || "").toString().toLowerCase().trim();
            // Count all valid sessions for this ID (Granted, Renewed, Expired)
            if (['granted', 'renewed', 'expired'].indexOf(stat) !== -1) {
                renewalCount++;
            }
            
            if (latestRow === -1) {
                latestRow = i;
            }
        }
    }

    if (latestRow !== -1) {
            const row = data[latestRow];
            
            const hMap = {};
            headers.forEach((h, i) => { hMap[h] = i; });
            
            const getVal = (name) => {
                const idx = hMap[name.toLowerCase().trim()];
                if (idx === undefined) {
                    console.warn(`Warning: Kolom '${name}' tidak ditemukan di Response (Renewal Fetch)!`);
                    return "";
                }
                return row[idx] || "";
            };

            return {
                success: true,
                data: {
                    nama: getVal('Nama'),
                    nim: getVal('NIM'),
                    emailAddress: getVal('Email Address'),
                    emailUGM: getVal('Email UGM'),
                    phone: getVal('Phone'),
                    prodi: getVal('Prodi'),
                    universitas: getVal('Universitas'),
                    dosenPembimbing: getVal('Dosen Pembimbing / Pengampu'),
                    topikJudul: getVal('Topik / Judul'),
                    software: getVal('Software'),
                    requestType: getVal('Request_Type'),
                    keperluanPenggunaan: getVal('Keperluan Penggunaan'),
                    computerRoomPreference: getVal('Computer_Room_Preference'),
                    preferredComputer: getVal('Preferred_Computer'),
                    computerUserName: getVal('Computer UserName'),
                    computerHostname: getVal('Computer Hostname'),
                    needsComputer: getVal('Needs_Computer'),
                    catatan: getVal('Catatan Tambahan'),
                    linkSurat: getVal('Surat Keterangan'),
                    previousRequestId: requestId,
                    renewalCount: renewalCount,
                    latestStatus: (function() {
                        const s = getVal('Status');
                        return s ? s.toString().toLowerCase().trim() : "";
                    })(),
                    assignedComputer: getVal('Assigned_Computer'),
                    assignedComputerLocation: (function() {
                        const compName = getVal('Assigned_Computer');
                        if (!compName) return "";
                        const compDetails = getComputerDetails(compName);
                        return compDetails ? compDetails.location : "";
                    })(),
                    isComputerOccupied: (function() {
                        const compName = getVal('Assigned_Computer');
                        if (!compName) return false;
                        // Use the existing logic to check if computer is available
                        return !isComputerActuallyAvailable(compName);
                    })(),
                    currentOccupantRequestId: (function() {
                        const compName = getVal('Assigned_Computer');
                        if (!compName) return "";
                        const compDetails = getComputerDetails(compName);
                        return compDetails ? (compDetails.requestId || "") : "";
                    })(),
                    debugTrace: (function() {
                        const compName = getVal('Assigned_Computer');
                        if (!compName) return "";
                        const compDetails = getComputerDetails(compName);
                        return compDetails ? (compDetails.debugTrace || "") : "";
                    })(),
                    previousExpirationDate: (function() {
                        const d = getVal('Expiration_Date');
                        if (d instanceof Date) {
                            return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
                        }
                        return "";
                    })()
                }
            };
    }
    return { success: false, message: "Request ID not found" };
}


/**
 * Validasi login user
 */
function processLogin(email, password) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Users');
    if (!sheet) return { success: false, message: 'Sheet Users tidak ditemukan' };

    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });

    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };

    const emailIdx = getIdx('Email');
    const passIdx = getIdx('Password');
    const nameIdx = getIdx('Nama');
    const roleIdx = getIdx('Role');
    const statusIdx = getIdx('Status');

    for (let i = 1; i < data.length; i++) {
      const rowEmail = data[i][emailIdx];
      const rowPass = data[i][passIdx];
      const rowStatus = (statusIdx !== -1 ? data[i][statusIdx] : "Aktif") || "Aktif";

      if (rowEmail === email && rowPass === password) {
        if (rowStatus.toLowerCase() === 'nonaktif') {
          writeLog(email, "Login Failed", "Akun dinonaktifkan");
          return { success: false, message: 'Akun Anda dinonaktifkan.' };
        }

        // Create Session Token (UUID)
        const token = Utilities.getUuid();
        const userData = {
          email: email,
          nama: nameIdx !== -1 ? data[i][nameIdx] : email,
          role: roleIdx !== -1 ? data[i][roleIdx] : "Staff",
          timestamp: new Date().getTime()
        };

        // Save to Script Cache (Shared)
        const cache = CacheService.getScriptCache();
        const duration = getSessionDuration();
        cache.put(token, JSON.stringify(userData), duration);

        writeLog(email, "Login Success", "User logged in successfully");
        return { success: true, token: token, user: userData };
      }
    }

    writeLog(email, "Login Failed", "Email atau Password salah");
    return { success: false, message: 'Email atau Password salah.' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Verifikasi apakah sesi masih aktif
 * @param {string} token - Token sesi dari client
 */
function checkAuth(token) {
  if (!token) return { authenticated: false };

  const cache = CacheService.getScriptCache();
  const sessionData = cache.get(token);

  if (!sessionData) {
    return { authenticated: false, message: "Sesi telah habis. Silakan login kembali." };
  }

  // Refresh session duration
  const userData = JSON.parse(sessionData);
  userData.timestamp = new Date().getTime();
  const duration = getSessionDuration();
  cache.put(token, JSON.stringify(userData), duration);

  return { authenticated: true, user: userData };
}


/**
 * Logout user
 */
function logout(token) {
  if (token) {
    const cache = CacheService.getScriptCache();
    const sessionData = cache.get(token);
    if (sessionData) {
      const userData = JSON.parse(sessionData);
      writeLog(userData.email, "Logout", "User logged out");
    }
    cache.remove(token);
  }
  return { success: true };
}


function sendBroadcastEmail(email, info) {
    const subject = `[BROADCAST] Agenda Lab: ${info.kegiatan}`;
    const startDisplay = Utilities.formatDate(new Date(info.mulai), Session.getScriptTimeZone(), "EEE, dd MMM yyyy HH:mm");
    const endDisplay = Utilities.formatDate(new Date(info.selesai), Session.getScriptTimeZone(), "EEE, dd MMM yyyy HH:mm");
    
    const body = `
        <div style="font-family: sans-serif; color: #333;">
            <h3 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">Pemberitahuan Agenda Lab</h3>
            <p>Halo Pengguna Lab Komputasi,</p>
            <p>Kami ingin menginformasikan bahwa akan ada agenda kegiatan di <strong>${info.ruangan}</strong>:</p>
            <table style="background: #f8f9fa; padding: 15px; border-radius: 8px; width: 100%;">
                <tr><td style="font-weight: bold; width: 120px;">Kegiatan</td><td>: ${info.kegiatan}</td></tr>
                <tr><td style="font-weight: bold;">Mulai</td><td>: ${startDisplay}</td></tr>
                <tr><td style="font-weight: bold;">Selesai</td><td>: ${endDisplay}</td></tr>
                <tr><td style="font-weight: bold;">Keterangan</td><td>: ${info.deskripsi || "-"}</td></tr>
            </table>
            <p>Bagi Anda yang sedang menggunakan fasilitas di ruangan tersebut pada waktu di atas, dimohon kebijaksanaannya untuk menyesuaikan jadwal penggunaan.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 12px; color: #888;"><em>Email otomatis Layanan Komputasi DTSL FT UGM.</em></p>
        </div>
    `;
    GmailApp.sendEmail(email, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi DTSL" });
}

function apiUpdatePreferredComputer(params) {
  if (!checkAuth(params.token)) return { success: false, message: 'Unauthorized' };
  const requestId = params.requestId;
  const newComputer = params.newComputer;
  const sheetName = params.sheetName || 'Response';
  if (!requestId || !newComputer) return { success: false, message: 'Missing parameters' };
  return updatePreferredComputer(requestId, newComputer, sheetName);
}

// ======================================================================
// MITRA WORKFLOW FUNCTIONS
// ======================================================================

/**
 * Mengambil semua email dari sheet Users berdasarkan Role.
 */
function getEmailsByRole(role) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Users');
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return [];
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const emailIdx = headers.indexOf('email');
    const roleIdx  = headers.indexOf('role');
    const statIdx  = headers.indexOf('status');
    if (emailIdx === -1 || roleIdx === -1) return [];
    const results = [];
    for (let i = 1; i < data.length; i++) {
      const rowRole   = (data[i][roleIdx]  || '').toString().toLowerCase().trim();
      const rowEmail  = (data[i][emailIdx] || '').toString().trim();
      const rowStatus = statIdx !== -1 ? (data[i][statIdx] || 'aktif').toString().toLowerCase() : 'aktif';
      if (rowRole === role.toLowerCase() && rowEmail.includes('@') && rowStatus !== 'nonaktif') {
        results.push(rowEmail);
      }
    }
    return results;
  } catch (e) {
    console.error('getEmailsByRole error: ' + e);
    return [];
  }
}

/**
 * Upload file base64 ke Google Drive, return URL publik.
 */
function uploadFileToDrive(base64Data, fileName, mimeType, folderName) {
  const bytes  = Utilities.base64Decode(base64Data);
  const blob   = Utilities.newBlob(bytes, mimeType, fileName);
  const folder = (function() {
    const found = DriveApp.getFoldersByName(folderName || 'Mitra Uploads');
    return found.hasNext() ? found.next() : DriveApp.createFolder(folderName || 'Mitra Uploads');
  })();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

/**
 * Kirim email status update singkat ke Mitra di setiap tahap proses.
 */
function sendMitraStatusUpdate(emailUser, nama, stage) {
  if (!emailUser || !emailUser.includes('@')) return;
  let title = '', message = '', color = '#6f42c1';
  if (stage === 'surat_kadep') {
    title   = 'Permohonan Anda Sedang Diproses';
    message = 'Permohonan Anda telah mendapat persetujuan Kepala Departemen dan kini sedang diproses oleh tim keuangan untuk pembuatan invoice.';
    color   = '#0d6efd';
  } else if (stage === 'bukti_diterima') {
    title   = 'Bukti Pembayaran Diterima';
    message = 'Bukti pembayaran Anda telah kami terima dan sedang dalam proses verifikasi. Kami akan menghubungi Anda setelah dana terkonfirmasi.';
    color   = '#198754';
  }
  if (!title) return;
  const body = `<div style="font-family:sans-serif;font-size:14px;color:#333;line-height:1.6;max-width:560px;border:1px solid #eee;padding:20px;border-radius:10px;">
    <h3 style="color:${color};border-bottom:2px solid ${color};padding-bottom:8px;">&#128179; ${title}</h3>
    <p>Halo <strong>${nama}</strong>,</p><p>${message}</p>
    <hr style="border:0;border-top:1px solid #eee;margin:20px 0;">
    <p style="font-size:11px;color:#999;text-align:center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
  </div>`;
  try {
    GmailApp.sendEmail(emailUser, '[Komputasi DTSL] ' + title, '', {
      htmlBody: body, name: 'Layanan Komputasi DTSL', replyTo: getConfig('ADMIN_EMAIL')
    });
  } catch (e) { console.error('sendMitraStatusUpdate error: ' + e); }
}

/**
 * Info permohonan Mitra untuk halaman upload-bukti.html (PUBLIC).
 */
function apiGetMitraRequestInfo(params) {
  try {
    const requestId = (params.requestId || params.id || '').toString().trim();
    if (!requestId) return { success: false, message: 'Request ID diperlukan.' };
    const ss    = getSS();
    const sheet = ss.getSheetByName('Mitra');
    if (!sheet) return { success: false, message: 'Sheet Mitra tidak ditemukan.' };
    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    const getIdx = n => { const x = hMap[n.toLowerCase().trim()]; return x !== undefined ? x : -1; };
    const reqIdIdx = getIdx('Request_ID');
    if (reqIdIdx === -1) return { success: false, message: 'Kolom Request_ID tidak ditemukan.' };
    for (let i = 1; i < data.length; i++) {
      if ((data[i][reqIdIdx] || '').toString().trim() !== requestId) continue;
      const row    = data[i];
      const getVal = n => { const x = getIdx(n); return x !== -1 ? (row[x] || '').toString() : ''; };
      const status = getVal('Status').toLowerCase();
      return {
        success: true,
        data: {
          requestId, nama: getVal('Nama'), asalInstitusi: getVal('Asal Institusi'),
          software: getVal('Software'), jangkaWaktu: getVal('Jangka Waktu'),
          invoice: getVal('Invoice'), status,
          isValidForUpload: (status === 'pending - payment')
        }
      };
    }
    return { success: false, message: 'Request ID tidak ditemukan.' };
  } catch (e) { return { success: false, message: e.toString() }; }
}

/**
 * Mitra upload bukti pembayaran (PUBLIC).
 */
function apiSubmitBuktiBayar(params) {
  try {
    const requestId = (params.requestId || '').toString().trim();
    const fileData  = params.fileData || '';
    const fileName  = params.fileName || 'bukti_bayar.pdf';
    const mimeType  = params.mimeType || 'application/pdf';
    if (!requestId) return { success: false, message: 'Request ID diperlukan.' };
    if (!fileData)  return { success: false, message: 'File bukti bayar diperlukan.' };
    const ss    = getSS();
    const sheet = ss.getSheetByName('Mitra');
    if (!sheet) return { success: false, message: 'Sheet Mitra tidak ditemukan.' };
    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    const getIdx = n => { const x = hMap[n.toLowerCase().trim()]; return x !== undefined ? x : -1; };
    const reqIdIdx  = getIdx('Request_ID');
    const statusIdx = getIdx('Status');
    const buktiIdx     = getIdx('Bukti Pembayaran');
    const namaIdx      = getIdx('Nama');
    const emailIdx     = getIdx('Email Address');
    const institusiIdx = getIdx('Asal Institusi');
    for (let i = 1; i < data.length; i++) {
      if ((data[i][reqIdIdx] || '').toString().trim() !== requestId) continue;
      const curStatus = (data[i][statusIdx] || '').toString().toLowerCase();
      if (curStatus !== 'pending - payment') {
        return { success: false, message: 'Status tidak memungkinkan upload. Status saat ini: ' + curStatus };
      }
      const fileUrl = uploadFileToDrive(fileData, fileName, mimeType, 'Bukti Bayar Mitra');
      const rowNum  = i + 1;
      if (buktiIdx  !== -1) sheet.getRange(rowNum, buktiIdx  + 1).setValue(fileUrl);
      if (statusIdx !== -1) sheet.getRange(rowNum, statusIdx + 1).setValue('Pending - Approval');
      SpreadsheetApp.flush();
      const nama      = namaIdx      !== -1 ? (data[i][namaIdx]      || '').toString() : '';
      const emailUser = emailIdx     !== -1 ? (data[i][emailIdx]     || '').toString() : '';
      const institusi = institusiIdx !== -1 ? (data[i][institusiIdx] || '').toString() : '';
      // Bangun magic link konfirmasi untuk keuangan (tanpa login)
      const gasUrl        = ScriptApp.getService().getUrl();
      const konfirmasiUrl = gasUrl + '?path=konfirmasi-bayar-valid&id=' + encodeURIComponent(requestId);
      const keuEmails = getEmailsByRole('keuangan');
      keuEmails.forEach(email => {
        try {
          const body = `<div style="font-family:sans-serif;font-size:14px;color:#333;max-width:600px;border:1px solid #eee;padding:20px;border-radius:10px;">
            <h3 style="color:#198754;border-bottom:2px solid #198754;padding-bottom:8px;">&#128179; Bukti Bayar Mitra Diterima</h3>
            <p>Mitra <strong>${nama}</strong> dari <strong>${institusi}</strong> (ID: <strong>${requestId}</strong>) telah mengunggah bukti pembayaran.</p>
            <p style="text-align:center;margin:20px 0;">
              <a href="${fileUrl}" style="background:#6c757d;color:white;padding:10px 18px;border-radius:5px;text-decoration:none;margin-right:8px;">&#128196; Lihat Bukti</a>
              <a href="${konfirmasiUrl}" style="background:#198754;color:white;padding:10px 18px;border-radius:5px;text-decoration:none;font-weight:bold;">&#10003; Konfirmasi Pembayaran Valid</a>
            </p>
            <p style="font-size:13px;color:#6c757d;">Klik tombol <em>Konfirmasi Pembayaran Valid</em> jika bukti sudah sesuai. Sistem akan otomatis mengirimkan notifikasi kepada admin server dan admin komputer.</p>
            <hr style="border:0;border-top:1px solid #eee;margin:16px 0;">
            <p style="font-size:11px;color:#999;text-align:center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM</p>
          </div>`;
          GmailApp.sendEmail(email, `[KONFIRMASI BAYAR] ${nama} — ${institusi}`, '', { htmlBody: body, name: 'Layanan Komputasi DTSL (Mitra)' });
        } catch (e) { console.error('keu email err: ' + e); }
      });
      sendMitraStatusUpdate(emailUser, nama, 'bukti_diterima');
      return { success: true, message: 'Bukti pembayaran berhasil dikirim. Tim kami akan memverifikasinya terlebih dahulu.' };
    }
    return { success: false, message: 'Request ID tidak ditemukan.' };
  } catch (e) { return { success: false, message: e.toString() }; }
}

/**
 * KONFIRMASI PEMBAYARAN MITRA — Magic Link (Tanpa Login)
 * Dipanggil dari doGet saat keuangan klik tombol konfirmasi di email.
 * Mengembalikan HTML string (bukan JSON).
 * One-time use: hanya berlaku saat status = 'pending - approval', selain itu akan menampilkan status terakhir.
 */
function apiKonfirmasiBayarValid(params) {
  try {
    const requestId = (params.requestId || params.id || '').toString().trim();
    if (!requestId) return buildKonfirmasiHtml(false, 'Request ID tidak ditemukan.', '', '');

    const ss    = getSS();
    const sheet = ss.getSheetByName('Mitra');
    if (!sheet) return buildKonfirmasiHtml(false, 'Sheet Mitra tidak ditemukan.', '', '');

    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap    = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    const getIdx = n => { const x = hMap[n.toLowerCase().trim()]; return x !== undefined ? x : -1; };

    const reqIdIdx      = getIdx('Request_ID');
    const statusIdx     = getIdx('Status');
    const namaIdx       = getIdx('Nama');
    const emailIdx      = getIdx('Email Address');
    const phoneIdx      = getIdx('Phone');
    const institusiIdx  = getIdx('Asal Institusi');
    const jangkaIdx     = getIdx('Jangka Waktu');
    const suratKadepIdx = getIdx('Surat Persetujuan Kadep');

    for (let i = 1; i < data.length; i++) {
      if ((data[i][reqIdIdx] || '').toString().trim() !== requestId) continue;

      const curStatus = (data[i][statusIdx] || '').toString().toLowerCase().trim();
      const nama      = namaIdx     !== -1 ? (data[i][namaIdx]     || '').toString() : '';
      const institusi = institusiIdx !== -1 ? (data[i][institusiIdx] || '').toString() : '';

      // One-time: jika sudah dikonfirmasi atau status tidak sesuai
      if (curStatus !== 'pending - approval') {
        return buildKonfirmasiHtml(false,
          `Konfirmasi ini sudah pernah diproses atau tidak berlaku untuk status saat ini (<strong>${data[i][statusIdx] || '-'}</strong>).`,
          nama, institusi);
      }

      // Update status ke Pending - Aktivasi
      const rowNum = i + 1;
      if (statusIdx !== -1) sheet.getRange(rowNum, statusIdx + 1).setValue('Pending - Aktivasi');
      SpreadsheetApp.flush();

      const emailUser  = emailIdx      !== -1 ? (data[i][emailIdx]      || '').toString() : '';
      const phone      = phoneIdx      !== -1 ? (data[i][phoneIdx]      || '').toString() : '';
      const jangka     = jangkaIdx     !== -1 ? (data[i][jangkaIdx]     || '').toString() : '';
      const suratKadep = suratKadepIdx !== -1 ? (data[i][suratKadepIdx] || '').toString() : '';

      // [1] Kirim permohonan akun internet SSO ke admin server (role 'admin server')
      try {
        const adminServerEmails = getEmailsByRole('admin server');
        adminServerEmails.forEach(email => {
          try {
            const suratHtml = suratKadep
              ? `<p><a href="${suratKadep}" style="color:#6f42c1;">Lihat Surat Persetujuan KaDep</a></p>`
              : '<p><em>(Surat Persetujuan KaDep belum tersedia)</em></p>';
            const inetBody = `
              <div style="font-family:sans-serif;font-size:14px;color:#333;line-height:1.7;max-width:600px;border:1px solid #dee2e6;padding:24px;border-radius:10px;">
                <h2 style="color:#0d6efd;border-bottom:2px solid #0d6efd;padding-bottom:8px;">&#128274; Permohonan Pembuatan Akun Akses Internet (SSO)</h2>
                <p>Kepada Yth. Admin Server,</p>
                <p>Pembayaran Mitra berikut telah dikonfirmasi valid oleh Keuangan. Mohon dibuatkan akun SSO Internet sesuai jangka waktu yang tertera:</p>
                <table style="width:100%;border-collapse:collapse;background:#f8f9fa;border-radius:6px;margin:16px 0;">
                  <tr><td style="width:180px;font-weight:bold;padding:8px 12px;border-bottom:1px solid #dee2e6;">Nama</td><td style="padding:8px 12px;border-bottom:1px solid #dee2e6;">${nama}</td></tr>
                  <tr><td style="font-weight:bold;padding:8px 12px;border-bottom:1px solid #dee2e6;">Email Address</td><td style="padding:8px 12px;border-bottom:1px solid #dee2e6;">${emailUser}</td></tr>
                  <tr><td style="font-weight:bold;padding:8px 12px;border-bottom:1px solid #dee2e6;">Phone</td><td style="padding:8px 12px;border-bottom:1px solid #dee2e6;">${phone}</td></tr>
                  <tr><td style="font-weight:bold;padding:8px 12px;border-bottom:1px solid #dee2e6;">Asal Institusi</td><td style="padding:8px 12px;border-bottom:1px solid #dee2e6;">${institusi}</td></tr>
                  <tr><td style="font-weight:bold;padding:8px 12px;">Jangka Waktu</td><td style="padding:8px 12px;">${jangka}</td></tr>
                </table>
                <div style="background:#e8f4fd;border:1px solid #b8d9f5;padding:14px;border-radius:6px;">
                  <strong>&#128196; Surat Persetujuan Kepala Departemen:</strong>
                  ${suratHtml}
                </div>
                <hr style="border:0;border-top:1px solid #eee;margin:20px 0;">
                <p style="font-size:11px;color:#999;text-align:center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM &mdash; Request ID: ${requestId}</p>
              </div>`;
            GmailApp.sendEmail(email, `[PERMOHONAN AKUN INTERNET] Mitra: ${nama} (${institusi})`, '', {
              htmlBody: inetBody, name: 'Layanan Komputasi DTSL', replyTo: getConfig('ADMIN_EMAIL')
            });
          } catch (e) { console.error('admin server email err: ' + e); }
        });
      } catch (inetErr) { console.error('Admin server notif error: ' + inetErr); }

      // [2] Kirim notifikasi singkat ke admin komputer (role 'admin')
      try {
        const adminEmails = getEmailsByRole('admin');
        adminEmails.forEach(email => {
          try {
            const body = `<div style="font-family:sans-serif;font-size:14px;color:#333;max-width:560px;border:1px solid #eee;padding:20px;border-radius:10px;">
              <h3 style="color:#0d6efd;border-bottom:2px solid #0d6efd;padding-bottom:8px;">&#128187; Permohonan Mitra Siap Diproses</h3>
              <p>Pembayaran dari <strong>${nama}</strong> (${institusi}) dengan ID <strong>${requestId}</strong> telah dikonfirmasi valid oleh Keuangan.</p>
              <p>Mohon segera menyiapkan unit komputer untuk Mitra tersebut. Setelah siap, lakukan proses <strong>Grant</strong> melalui Admin Dashboard.</p>
              <hr style="border:0;border-top:1px solid #eee;margin:16px 0;">
              <p style="font-size:11px;color:#999;text-align:center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM</p>
            </div>`;
            GmailApp.sendEmail(email, `[MITRA SIAP DIPROSES] ${nama} — ${institusi}`, '', {
              htmlBody: body, name: 'Layanan Komputasi DTSL', replyTo: getConfig('ADMIN_EMAIL')
            });
          } catch (e) { console.error('admin komputer email err: ' + e); }
        });
      } catch (admErr) { console.error('Admin notif error: ' + admErr); }

      return buildKonfirmasiHtml(true,
        'Konfirmasi berhasil diterima. Tim admin server dan admin komputer telah diberitahu untuk segera memproses.',
        nama, institusi);
    }
    return buildKonfirmasiHtml(false, 'Request ID tidak ditemukan di sistem.', '', '');
  } catch (e) {
    console.error('apiKonfirmasiBayarValid error: ' + e);
    return buildKonfirmasiHtml(false, 'Terjadi kesalahan sistem: ' + e.toString(), '', '');
  }
}

/**
 * Helper: membuat halaman HTML konfirmasi yang ditampilkan ke browser keuangan.
 */
function buildKonfirmasiHtml(success, message, nama, institusi) {
  const color = success ? '#198754' : '#dc3545';
  const icon  = success ? '&#9989;' : '&#9888;';
  const title = success ? 'Konfirmasi Berhasil' : 'Tidak Dapat Dikonfirmasi';
  const mitraInfo = (nama || institusi)
    ? `<div style="background:#f8f9fa;border-radius:8px;padding:12px 16px;margin:16px 0;text-align:left;font-size:14px;">
        <strong>Mitra:</strong> ${nama}<br>
        <strong>Institusi:</strong> ${institusi}
      </div>`
    : '';
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Konfirmasi Pembayaran - Layanan Komputasi DTSL</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#f0f2f5;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
    .card{background:#fff;border-radius:16px;padding:44px 36px;max-width:480px;width:100%;box-shadow:0 8px 32px rgba(0,0,0,.1);text-align:center}
    .icon{font-size:56px;margin-bottom:16px}
    h2{color:${color};font-size:22px;margin-bottom:12px}
    p{color:#555;line-height:1.65;font-size:15px}
    .footer{font-size:11px;color:#aaa;margin-top:28px;border-top:1px solid #eee;padding-top:16px}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${icon}</div>
    <h2>${title}</h2>
    ${mitraInfo}
    <p>${message}</p>
    <p class="footer">Layanan Komputasi DTSL &mdash; Fakultas Teknik UGM</p>
  </div>
</body>
</html>`;
}

/**
 * Admin: update Surat KaDep → notif keuangan + status update ke Mitra.
 */
function apiUpdateMitraSuratKadep(params) {
  try {
    const authResult = checkAuth(params.token);
    if (!authResult || !authResult.authenticated) return { success: false, message: 'Unauthorized' };
    const requestId = (params.requestId || '').toString().trim();
    if (!requestId) return { success: false, message: 'Request ID diperlukan.' };
    const ss    = getSS();
    const sheet = ss.getSheetByName('Mitra');
    if (!sheet) return { success: false, message: 'Sheet Mitra tidak ditemukan.' };
    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    const getIdx = n => { const x = hMap[n.toLowerCase().trim()]; return x !== undefined ? x : -1; };
    const reqIdIdx   = getIdx('Request_ID');
    const statusIdx  = getIdx('Status');
    const suratIdx   = getIdx('Surat Persetujuan Kadep');
    for (let i = 1; i < data.length; i++) {
      if ((data[i][reqIdIdx] || '').toString().trim() !== requestId) continue;
      let finalLink = (params.suratLink || '').toString().trim();
      if (!finalLink && params.fileData) {
        finalLink = uploadFileToDrive(params.fileData, params.fileName || 'surat_kadep.pdf', params.mimeType || 'application/pdf', 'Surat KaDep Mitra');
      }
      if (!finalLink) return { success: false, message: 'Link atau file surat diperlukan.' };
      const rowNum = i + 1;
      if (suratIdx  !== -1) sheet.getRange(rowNum, suratIdx  + 1).setValue(finalLink);
      if (statusIdx !== -1) sheet.getRange(rowNum, statusIdx + 1).setValue('Pending - Invoice');
      SpreadsheetApp.flush();
      const row       = data[i];
      const getVal    = n => { const x = getIdx(n); return x !== -1 ? (row[x] || '').toString() : ''; };
      const nama      = getVal('Nama');
      const institusi = getVal('Asal Institusi');
      const emailUser = getVal('Email Address');
      const jangka    = getVal('Jangka Waktu');
      const software  = getVal('Software');
      const keuEmails = getEmailsByRole('keuangan');
      keuEmails.forEach(email => {
        try {
          const body = `<div style="font-family:sans-serif;font-size:14px;">
            <h3 style="color:#198754;">Surat KaDep Selesai — Mohon Buat Invoice</h3>
            <p>Mitra <strong>${nama}</strong> dari <strong>${institusi}</strong> (ID: ${requestId})</p>
            <p>Software: ${software} | Jangka: ${jangka}</p>
            <p><a href="${finalLink}" style="background:#6f42c1;color:white;padding:8px 14px;border-radius:4px;text-decoration:none;">Lihat Surat KaDep</a></p>
            <p>Mohon buat invoice dan upload melalui Admin Dashboard.</p></div>`;
          GmailApp.sendEmail(email, `[INVOICE MITRA] ${institusi}`, '', { htmlBody: body, name: 'Sistem Mitra' });
        } catch (e) { console.error('keu invoice email err: ' + e); }
      });
      sendMitraStatusUpdate(emailUser, nama, 'surat_kadep');
      return { success: true, message: 'Surat KaDep disimpan. Staf keuangan telah dinotifikasi.' };
    }
    return { success: false, message: 'Request ID tidak ditemukan.' };
  } catch (e) { return { success: false, message: e.toString() }; }
}

/**
 * Admin: update Invoice → kirim email lengkap ke Mitra dengan link upload bukti.
 */
function apiUpdateMitraInvoice(params) {
  try {
    const authResult = checkAuth(params.token);
    if (!authResult || !authResult.authenticated) return { success: false, message: 'Unauthorized' };
    const requestId = (params.requestId || '').toString().trim();
    if (!requestId) return { success: false, message: 'Request ID diperlukan.' };
    const ss    = getSS();
    const sheet = ss.getSheetByName('Mitra');
    if (!sheet) return { success: false, message: 'Sheet Mitra tidak ditemukan.' };
    const data    = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });
    const getIdx = n => { const x = hMap[n.toLowerCase().trim()]; return x !== undefined ? x : -1; };
    const reqIdIdx   = getIdx('Request_ID');
    const statusIdx  = getIdx('Status');
    const invoiceIdx = getIdx('Invoice');
    const suratIdx   = getIdx('Surat Persetujuan Kadep');
    for (let i = 1; i < data.length; i++) {
      if ((data[i][reqIdIdx] || '').toString().trim() !== requestId) continue;
      let finalLink = (params.invoiceLink || '').toString().trim();
      if (!finalLink && params.fileData) {
        finalLink = uploadFileToDrive(params.fileData, params.fileName || 'invoice.pdf', params.mimeType || 'application/pdf', 'Invoice Mitra');
      }
      if (!finalLink) return { success: false, message: 'Link atau file invoice diperlukan.' };
      const rowNum = i + 1;
      if (invoiceIdx !== -1) sheet.getRange(rowNum, invoiceIdx + 1).setValue(finalLink);
      if (statusIdx  !== -1) sheet.getRange(rowNum, statusIdx  + 1).setValue('Pending - Payment');
      SpreadsheetApp.flush();
      const row       = data[i];
      const getVal    = n => { const x = getIdx(n); return x !== -1 ? (row[x] || '').toString() : ''; };
      const nama      = getVal('Nama');
      const emailUser = getVal('Email Address');
      const jangka    = getVal('Jangka Waktu');
      const software  = getVal('Software');
      const institusi = getVal('Asal Institusi');
      const suratLink = suratIdx !== -1 ? (row[suratIdx] || '').toString() : '';
      const frontendUrl = (getWebAppUrl() || 'https://dtslftugm.github.io/komputasi').replace(/\/+$/, '');
      const uploadUrl   = frontendUrl + '/upload-bukti.html?id=' + encodeURIComponent(requestId);
      if (emailUser && emailUser.includes('@')) {
        const body = `<div style="font-family:sans-serif;font-size:14px;color:#333;max-width:600px;">
          <h2 style="color:#6f42c1;border-bottom:2px solid #6f42c1;padding-bottom:8px;">Invoice &amp; Instruksi Pembayaran</h2>
          <p>Halo <strong>${nama}</strong>, berikut invoice dan instruksi pembayaran Mitra dari <strong>${institusi}</strong>.</p>
          <p>Software: <strong>${software}</strong> | Jangka: <strong>${jangka}</strong></p>
          <div style="background:#f8f9fa;padding:15px;border-radius:8px;margin:12px 0;">
            ${suratLink ? `<p>&#10003; <a href="${suratLink}">Surat Persetujuan Kepala Departemen</a></p>` : ''}
            <p>&#10003; <a href="${finalLink}">Invoice &amp; Kode Pembayaran</a></p>
          </div>
          <p style="text-align:center;margin-top:18px;">
            <a href="${uploadUrl}" style="background:#6f42c1;color:white;padding:12px 28px;text-decoration:none;border-radius:6px;font-weight:bold;">Unggah Bukti Bayar</a>
          </p>
          <p style="font-size:12px;color:#888;margin-top:16px;">Akses akan diaktifkan setelah bukti pembayaran diverifikasi.</p></div>`;
        try {
          GmailApp.sendEmail(emailUser, `[MITRA] Invoice & Instruksi Pembayaran - ${nama}`, '', {
            htmlBody: body, name: 'Layanan Komputasi DTSL (Mitra)', replyTo: getConfig('ADMIN_EMAIL')
          });
        } catch (e) { console.error('Mitra invoice email error: ' + e); }
      }
      return { success: true, message: 'Invoice disimpan. Email dikirim ke Mitra.' };
    }
    return { success: false, message: 'Request ID tidak ditemukan.' };
  } catch (e) { return { success: false, message: e.toString() }; }
}
