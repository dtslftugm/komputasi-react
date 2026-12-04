/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL
 * VERSION: STABLE 20.0
 * UPDATED: 2026-03-21
 * ======================================================================
 */


/**
 * Detects if a software requires lab computer based on SW-List Rules
 * Software is lab-only if it does NOT have "Cloud License" option
 * (i.e., it can only be used in Ruang Komputer or Ruang Penelitian)
 */
function isLabOnlySoftware(softwareName) {
  const rules = getSoftwareRules();
  Logger.log('Checking if lab-only: ' + softwareName);
  Logger.log('Available rules: ' + JSON.stringify(Object.keys(rules)));
  
  // Try exact match first
  if (rules[softwareName]) {
    const swTypes = rules[softwareName].map(type => type.toLowerCase().trim());
    const hasCloud = swTypes.some(type => type.includes('cloud license'));
    const hasBorrow = swTypes.some(type => type.includes('borrow license'));
    return !(hasCloud || hasBorrow);
  }
  
  // Try partial match
  const lowerSwName = softwareName.toLowerCase();
  for (const [key, allowedTypes] of Object.entries(rules)) {
    const lowerKey = key.toLowerCase();
    if (lowerSwName.includes(lowerKey) || lowerKey.includes(lowerSwName)) {
      const hasCloud = allowedTypes.some(type => type.toLowerCase().includes('cloud license'));
      const hasBorrow = allowedTypes.some(type => type.toLowerCase().includes('borrow license'));
      return !(hasCloud || hasBorrow);
    }
  }
  
  Logger.log('No match found for: ' + softwareName);
  return false; // Default to not lab-only if no rule found
}

/**
 * Checks software restrictions and returns detailed requirements
 * Returns object with:
 * - requiresLab: true if student MUST use lab computer (no Cloud/Server license)
 * - requiresNetwork: true if student MUST be in internal network (Server license case)
 * - allowedRooms: array of permitted physical rooms
 */
function checkSoftwareRestrictions(softwareList) {
  if (!softwareList) return { requiresLab: false, requiresNetwork: false, allowedRooms: [] };
  
  const rules = getSoftwareRules();
  const softwareArray = softwareList.split(',').map(s => s.trim());
  const physicalRooms = ['Ruang Penelitian', 'Ruang Komputer 1', 'Ruang Komputer 2'];
  
  let requiresLabTotal = false;
  let requiresNetworkTotal = false;
  let needsBorrowKey = false;
  let commonAllowedRooms = [...physicalRooms];
  let isRestricted = false;
  
  softwareArray.forEach(swName => {
    let swRules = null;
    if (rules[swName]) {
      swRules = rules[swName];
    } else {
      const lowerSwName = swName.toLowerCase();
      for (const [key, allowedTypes] of Object.entries(rules)) {
        const lowerKey = key.toLowerCase();
        if (lowerSwName.includes(lowerKey) || lowerKey.includes(lowerSwName)) {
          swRules = allowedTypes;
          break;
        }
      }
    }
    
    if (swRules) {
      const swTypes = swRules.map(type => type.toLowerCase().trim());
      const hasCloud = swTypes.some(type => type.includes('cloud license'));
      const hasServer = swTypes.some(type => type.includes('akses lisensi server'));
      const hasBorrow = swTypes.some(type => type.includes('borrow license'));
      
      if (hasBorrow) needsBorrowKey = true;

      // If NO Cloud License AND NO Server License AND NO Borrow License -> MUST use lab computer
      if (!hasCloud && !hasServer && !hasBorrow) {
        requiresLabTotal = true;
      }
      
      // If NO Cloud License (or Borrow) BUT HAS Server License -> Can use laptop but MUST be in network
      if (!hasCloud && !hasBorrow && hasServer) {
        requiresNetworkTotal = true;
      }
      
      const swPhysicalRooms = swRules.filter(t => 
        physicalRooms.some(pr => t.toLowerCase().includes(pr.toLowerCase()))
      );
      if (swPhysicalRooms.length > 0) {
        isRestricted = true;
        commonAllowedRooms = commonAllowedRooms.filter(r => 
          swPhysicalRooms.some(spr => spr.toLowerCase().includes(r.toLowerCase()))
        );
      }
    }
  });
  
  return {
    requiresLab: requiresLabTotal,
    requiresNetwork: requiresNetworkTotal,
    needsBorrowKey: needsBorrowKey,
    allowedRooms: isRestricted ? commonAllowedRooms : physicalRooms,
    success: commonAllowedRooms.length > 0
  };
}

/**
 * Gets available computers, optionally filtered by room
 */
function getAvailableComputers(roomFilter = null) {
  try {
    const ss = getSS();
    const computerSheet = ss.getSheetByName('Komputer');
    const responseSheet = ss.getSheetByName('Response');
    if (!computerSheet) return [];
    
    // --- Dynamic Headers for Komputer Sheet ---
    const compData = computerSheet.getDataRange().getValues();
    if (compData.length < 2) return [];
    
    const headers = compData[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const getVal = (row, name) => {
        const idx = hMap[name.toLowerCase().trim()];
        if (idx === undefined) {
            console.warn(`Warning: Kolom '${name}' tidak ditemukan di Komputer!`);
            return "";
        }
        return row[idx];
    };

    // 1. Get all pending computer names from Response & Mitra to avoid collisions
    let pendingComputers = new Set();
    const sheetsToScan = ['Response', 'Mitra'];
    
    sheetsToScan.forEach(sName => {
      const s = ss.getSheetByName(sName);
      if (s) {
        const sData = s.getDataRange().getValues();
        if (sData.length > 1) {
          const sHeaders = sData[0].map(h => h.toString().toLowerCase().trim());
          const prefIdx = sHeaders.indexOf('preferred_computer');
          const statIdx = sHeaders.indexOf('status');
          const assignedIdx = sHeaders.indexOf('assigned_computer');
          
          if (statIdx !== -1) {
            for (let i = 1; i < sData.length; i++) {
                const status = (sData[i][statIdx] || "").toString().toLowerCase().trim();
                if (status.startsWith('pending') || status === 'antrean') {
                    const preferredComp = prefIdx !== -1 ? sData[i][prefIdx] : "";
                    if (preferredComp && preferredComp !== 'Auto Assign' && preferredComp !== 'ANTREAN') {
                    pendingComputers.add(preferredComp.toString().trim());
                }
            }
                // Also check 'Granted' but not yet updated in Komputer sheet (rare but safe)
                if (status === 'granted' && assignedIdx !== -1) {
                    const assignedComp = sData[i][assignedIdx];
                    if (assignedComp) pendingComputers.add(assignedComp.toString().trim());
        }
      }
    }
        }
      }
    });
    
    const computers = [];
    for (let i = 1; i < compData.length; i++) {
      const row = compData[i];
      const namaKomputer = getVal(row, 'Nama_Komputer');
      const status = getVal(row, 'Status');
      const lokasi = getVal(row, 'Lokasi');
      
      const compNameStr = namaKomputer.toString().trim();
      const kategori = (getVal(row, 'Kategori') || "Laboratorium").toString().trim();
      
      // Filter by status, room, dan tidak dalam pending request
      // CRITICAL: Hanya komputer 'Laboratorium' yang ditampilkan.
      // Menampilkan kedua status komputer 'Available' dan 'In Use' sehingga user dapat memilihnya untuk mengantre.
      const isValidStatus = (status === 'Available' || status === 'In Use');
      if (kategori === 'Laboratorium' && isValidStatus) {
        if (!roomFilter || lokasi === roomFilter) {
          const isAvailableFlag = (status === 'Available') && !pendingComputers.has(compNameStr);
          computers.push({
            name: compNameStr,
            location: lokasi,
            softwareInstalled: getVal(row, 'Software_Installed'),
            isAvailable: isAvailableFlag
          });
        }
      }
    }
    
    return computers;
  } catch (e) {
    Logger.log('Error getting available computers: ' + e);
    return [];
  }
}

/**
 * Helper pengecekan unit komputer memang benar-benar tersedia
 */
function isComputerActuallyAvailable(computerName) {
  if (!computerName || computerName === 'Auto Assign') return true;
  
  const availableList = getAvailableComputers();
  return availableList.some(c => c.name === computerName && c.isAvailable === true);
}

/**
 * Auto-assigns a computer based on room preference and software requirements
 * Note: This function is typically called before approveRequest to select a computer
 */
function autoAssignComputer(requestId, roomPreference, softwareNeeded, userName, userEmail) {
  const allComputers = getAvailableComputers(roomPreference === 'Any' ? null : roomPreference);
  const availableComputers = allComputers.filter(c => c.isAvailable === true);
  
  if (availableComputers.length === 0) {
    return { success: false, message: 'Tidak ada komputer tersedia di ruangan ini.' };
  }
  
  // Filter computers that have the required software
  let matchingComputers = availableComputers;
  if (softwareNeeded) {
    const requiredSoftwareList = softwareNeeded.split(',').map(s => s.trim());
    matchingComputers = availableComputers.filter(comp => {
      const installedSoftware = comp.softwareInstalled ? comp.softwareInstalled.toLowerCase() : '';
      return requiredSoftwareList.some(reqSoft => installedSoftware.includes(reqSoft.toLowerCase()));
    });
  }
  
  // If no exact match, use any available computer
  if (matchingComputers.length === 0) {
    matchingComputers = availableComputers;
  }
  
  // Randomly select from matching computers
  const selectedComputer = matchingComputers[Math.floor(Math.random() * matchingComputers.length)];
  
  // Return selected computer info; actual assignment happens in approveRequest
  return {
    success: true,
    computerName: selectedComputer.name,
    location: selectedComputer.location
  };
}

/**
 * Gets detailed information about a specific computer
 */
function getComputerDetails(computerName) {
  if (!computerName) return null;
  let trace = `[Trace: ${computerName}] `;
  try {
    const ss = getSS();
    trace += "Accessing Sheet 'Komputer'... ";
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { error: "Sheet Komputer not found", debugTrace: trace };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    trace += `Headers found: [${headers.join(", ")}]. `;
    
    const getIdx = (name) => {
      const searchName = name.toLowerCase().trim();
      const idx = hMap[searchName];
      trace += `Lookup '${name}' -> ${idx !== undefined ? 'FOUND at ' + idx : 'NOT FOUND'}. `;
      return idx !== undefined ? idx : -1;
    };
    
    const nameIdx = getIdx('Nama_Komputer');
    const locIdx = getIdx('Lokasi');
    const adIdIdx = getIdx('ANYDESK_ID');
    const adPassIdx = getIdx('ANYDESK_PASSWORD');
    const ipIdx = getIdx('IP_ADDR');
    const reqIdIdx = getIdx('Request_ID');

    const searchName = computerName.toString().trim().toLowerCase();
    
    for (let i = 1; i < data.length; i++) {
        const rowName = (data[i][nameIdx] || "").toString().trim().toLowerCase();
        if (rowName === searchName) {
            const rid = reqIdIdx !== -1 ? data[i][reqIdIdx] : '';
            trace += `Matched row ${i+1}. Request_ID value: '${rid}'.`;
            return {
              name: data[i][nameIdx],
              location: locIdx !== -1 ? data[i][locIdx] : '-',
              anydeskId: adIdIdx !== -1 ? data[i][adIdIdx] : '-',
              anydeskPassword: adPassIdx !== -1 ? data[i][adPassIdx] : '-',
              ipAddress: ipIdx !== -1 ? data[i][ipIdx] : '-',
              requestId: rid || '',
              debugTrace: trace
            };
        }
    }
    trace += "Computer name not found in rows.";
    return { error: "Computer not found", debugTrace: trace };
    Logger.log(`Komputer "${searchName}" tidak ditemukan.`);
    return null;
  } catch (e) {
    console.error('Error in getComputerDetails: ' + e);
    return null;
  }
}

/**
 * Updates computer status
 */
function updateComputerStatus(computerName, newStatus, notes = "") {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { success: false, message: 'Komputer sheet tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const getIdx = (name) => {
      const idx = hMap[name];
      if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di Komputer! (Status Update)`);
      return idx !== undefined ? idx : -1;
    };

    const nameIdx = getIdx('Nama_Komputer');
    const statusIdx = getIdx('Status');
    const notesIdx = getIdx('Notes');

    for (let i = 1; i < data.length; i++) {
      if (nameIdx !== -1 && data[i][nameIdx] === computerName) {
        if (statusIdx !== -1) sheet.getRange(i + 1, statusIdx + 1).setValue(newStatus);
        if (notes && notesIdx !== -1) {
          sheet.getRange(i + 1, notesIdx + 1).setValue(notes);
        }
        return { success: true };
      }
    }
    return { success: false, message: 'Komputer tidak ditemukan' };
  } catch (e) {
    console.error("Error updating computer status:", e);
    return { success: false, message: e.toString() };
  }
}

/**
 * Completes license cleanup and marks request as Expired
 */
function completeLicenseCleanup(requestId, rowIndex = -1, sendEmailConfirm = false, preloadedContext = null) {
  var dLogs = [];
  try {
    dLogs.push("--- start completeLicenseCleanup ---");
    dLogs.push("requestId: " + requestId + " | rowIndex: " + rowIndex);
    const ss = getSS();
    const sheet = preloadedContext && preloadedContext.respSheet ? preloadedContext.respSheet : ss.getSheetByName('Response');
    if (!sheet) return { success: false, message: 'Response sheet tidak ditemukan' };
    
    const data = preloadedContext && preloadedContext.rData ? preloadedContext.rData : sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const statusIdx = hMap['status'];
    const reqIdIdx = hMap['request_id'];

    dLogs.push("Headers: " + headers.join(", "));
    dLogs.push("statusIdx: " + statusIdx + " | reqIdIdx: " + reqIdIdx);

    let targetRow = -1;
    if (requestId && requestId !== "N/A" && reqIdIdx !== -1) {
        const safeReqId = String(requestId).trim();
        // SEARCH BOTTOM-UP to find the most recent matching request that is REVOKED
        for (let i = data.length - 1; i >= 1; i--) {
            const currentReqId = (data[i][reqIdIdx] || "").toString().trim();
            const currentStatus = (data[i][statusIdx] || "").toString().toLowerCase().trim();
            
            if (currentReqId === safeReqId && currentStatus === 'revoked') {
                targetRow = i + 1;
                dLogs.push("MATCH FOUND at row " + targetRow + " (Status: Revoked)");
                break;
            }
        }
    }
    
    if (targetRow === -1 && rowIndex > 0) {
       targetRow = rowIndex;
       dLogs.push("MATCH NOT FOUND by ID+Status, using rowIndex: " + targetRow);
    }

    if (targetRow !== -1 && statusIdx !== -1) {
        // Find assigned software from the row
        const softwareIdx = hMap['software'];
        const softwareUsed = softwareIdx !== undefined ? (data[targetRow - 1][softwareIdx] || "").toString() : "";
        dLogs.push("Target Row: " + targetRow + " | Software: " + softwareUsed);
        
        const reqTypeIdx = hMap['request_type'];
        const requestType = reqTypeIdx !== undefined && data[targetRow - 1][reqTypeIdx] ? data[targetRow - 1][reqTypeIdx].toString() : "Akses Lisensi Server";
        const currentReqId = reqIdIdx !== -1 && data[targetRow - 1][reqIdIdx] ? data[targetRow - 1][reqIdIdx].toString() : "N/A";
        
        // Finalize transition from Revoked to Expired
        if (softwareUsed) {
            dLogs.push("Finalizing license cleanup for: " + softwareUsed);
            // Release InUse for non-auto-release types (Cloud License / Server License)
            // yang belum dikurangi saat revokeRequest karena admin perlu manual hapus di vendor portal
            const isBorrow = requestType.toLowerCase().includes('borrow') || requestType.toLowerCase().includes('pinjam');
            if (!isBorrow) {
              releaseSoftwareLicenses(softwareUsed);
              dLogs.push("InUse decremented for: " + softwareUsed + " (deferred from revoke)");
            }
            
            const namaIdx = hMap['nama'];
            const nimIdx = hMap['nim'];
            const prodiIdx = hMap['prodi'];
            const kepIdx = hMap['keperluan penggunaan'];
            const emailUgmIdx = hMap['email ugm'];
            const emailAddrIdx = hMap['email address'];

            const userName = namaIdx !== undefined ? (data[targetRow - 1][namaIdx] || "").toString().trim() : "Pengguna";
            const userNim = nimIdx !== undefined ? (data[targetRow - 1][nimIdx] || "").toString().trim() : "-";
            const userProdi = prodiIdx !== undefined ? (data[targetRow - 1][prodiIdx] || "").toString().trim() : "";
            const userKeperluan = kepIdx !== undefined ? (data[targetRow - 1][kepIdx] || "").toString().trim() : "";
            
            let emails = [];
            if (emailAddrIdx !== undefined && data[targetRow - 1][emailAddrIdx] && data[targetRow - 1][emailAddrIdx].toString().includes('@')) emails.push(data[targetRow - 1][emailAddrIdx].toString().trim());
            if (emailUgmIdx !== undefined && data[targetRow - 1][emailUgmIdx] && data[targetRow - 1][emailUgmIdx].toString().includes('@')) emails.push(data[targetRow - 1][emailUgmIdx].toString().trim());
            const userEmail = [...new Set(emails)].join(', ');

            logMaintenanceActivity(softwareUsed, requestType, currentReqId, {
                customTask: 'Pembersihan akses cloud vendor',
                status: 'Selesai',
                notes: `Menyelesaikan pencabutan akses lisensi ${softwareUsed} untuk ${userName} (NIM: ${userNim}) dari dashboard vendor.`
            }, preloadedContext, {
                userName: userName,
                userNim: userNim,
                userProdi: userProdi,
                userKeperluan: userKeperluan,
                softwareName: softwareUsed,
                userEmail: userEmail,
                requestType: requestType
            });
            dLogs.push("Logged activity to Maintenance_Log");
        }

        dLogs.push("Setting Status to Expired for row " + targetRow);
        sheet.getRange(targetRow, statusIdx + 1).setValue('Expired');

        // --- Set Cleanup_Date (Milestone 18) ---
        // Only applicable if the user was assigned a physical computer (Windows Profile cleanup needed).
        // License-only users without a computer have nothing to clean up on disk.
        const cleanupIdx = hMap['cleanup_date'];
        const expDateIdx = hMap['expiration_date'];
        const assignedCompIdx = hMap['assigned_computer'];
        const assignedCompName = assignedCompIdx !== undefined ? (data[targetRow - 1][assignedCompIdx] || "").toString().trim() : "";
        const hasPhysicalComputer = assignedCompName && assignedCompName !== "-" && assignedCompName !== "Auto Assign" && assignedCompName !== "ANTREAN";

        if (cleanupIdx !== undefined && hasPhysicalComputer) {
             const gracePeriod = parseInt(getConfig('Grace_Period', '60')) || 60;
             let baseDate = new Date();
             
             // Try to get base from current expiration date
             if (expDateIdx !== undefined) {
                 const sheetExpDate = parseDateSheet(data[targetRow - 1][expDateIdx]);
                 if (sheetExpDate) {
                     baseDate = new Date(sheetExpDate);
                 }
             }
             
             baseDate.setDate(baseDate.getDate() + gracePeriod);
             
             // Write as Date Object and set format for UI consistency
             const cell = sheet.getRange(targetRow, cleanupIdx + 1);
             cell.setValue(baseDate);
             cell.setNumberFormat("dd-MMM-yyyy"); 

             dLogs.push("Cleanup_Date set as Date Object: " + baseDate.toString());
        } else if (cleanupIdx !== undefined && !hasPhysicalComputer) {
             // Clear any existing Cleanup_Date for license-only users (no disk cleanup needed)
             sheet.getRange(targetRow, cleanupIdx + 1).clearContent();
             dLogs.push("Cleanup_Date skipped (license-only, no physical computer assigned).");
        }

        // --- Send Confirmation Email (Optional Checkbox) ---
        if (sendEmailConfirm) {
            dLogs.push("Attempting to send confirmation email.");
            const emailUgmIdx = hMap['email ugm'];
            const emailAddrIdx = hMap['email address'];
            const namaIdx = hMap['nama'];
            
            let emails = [];
            if (emailAddrIdx !== undefined && data[targetRow - 1][emailAddrIdx] && data[targetRow - 1][emailAddrIdx].toString().includes('@')) emails.push(data[targetRow - 1][emailAddrIdx].toString().trim());
            if (emailUgmIdx !== undefined && data[targetRow - 1][emailUgmIdx] && data[targetRow - 1][emailUgmIdx].toString().includes('@')) emails.push(data[targetRow - 1][emailUgmIdx].toString().trim());
            const userEmail = [...new Set(emails)].join(',');
            const userName = namaIdx !== undefined ? (data[targetRow - 1][namaIdx] || "").toString().trim() : "Pengguna";

            if (userEmail && softwareUsed) {
                try {
                    const subject = "Konfirmasi Pencabutan Akses Lisensi - " + softwareUsed;
                    
                    // Create direct parameterized quizioner link
                    const quizLink = `https://dtslftugm.github.io/komputasi/quisioner?reqid=${currentReqId !== "N/A" ? currentReqId : ""}`;
                    
                    let body = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">`;
                    body += `<p>Yth. <b>${userName}</b>,</p>`;
                    body += `<p>Sesuai dengan pemutakhiran data pada Dashboard Layanan Komputasi DTSL, kami menginformasikan bahwa akses Anda untuk perangkat lunak <b>${softwareUsed}</b> telah berhasil <b>dicabut / dihentikan</b>.</p>`;
                    body += `<p>Penghapusan ini dilakukan guna memberikan kuota lisensi kepada pengguna lain yang sedang mengantre, atau sebagai bagian dari pemeliharaan rutin paska berhentinya masa aktif lisensi.</p>`;
                    body += `<br>`;
                    body += `<p><b>Mohon kesediaannya untuk memberikan evaluasi / feedback</b> atas layanan kami melalui tautan quisioner berikut:</p>`;
                    body += `<h3><a href="${quizLink}" style="color: #0056b3; text-decoration: none;">📋 Isi Quisioner Layanan</a></h3>`;
                    body += `<br>`;
                    body += `<p>Bila di kemudian hari Anda membutuhkan akses komputasi kembali, silakan ajukan permohonan melalui portal utama kami di <a href="https://ugm.id/komputasidtsl" style="color: #0056b3; text-decoration: none;">ugm.id/komputasidtsl</a>.</p>`;
                    body += `<hr style="border: 1px solid #eee; margin: 20px 0;">`;
                    body += `<p style="font-size: 12px; color: #666;">Pesan ini dihasilkan secara otomatis oleh Sistem Layanan Komputasi DTSL. Harap tidak membalas email ini secara langsung.</p>`;
                    body += `</div>`;
                    
                    GmailApp.sendEmail(userEmail, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi DTSL" });
                    dLogs.push("Confirmation email sent to " + userEmail);
                } catch (mailErr) {
                    dLogs.push("Failed to send email: " + mailErr.toString());
                }
            } else {
                dLogs.push("Cannot send email, missing userEmail or softwareUsed.");
            }
        }

        return { success: true, message: 'Cleanup Lisensi Selesai.', dLogs: dLogs };
    }
    dLogs.push("FAILURE: No targetRow identified.");
    return { success: false, message: 'Data permohonan tidak ditemukan.', dLogs: dLogs };
  } catch (e) {
    dLogs.push("EXCEPTION: " + e.toString());
    return { success: false, message: e.toString(), dLogs: dLogs };
  }
}

/**
 * Get all pending requests for admin dashboard
 * Resilient version with dynamic column finding
 */
function getPendingRequests() {
  try {
    const ss = getSS();
    const swRules = getSoftwareRules();
    
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // --- SOFTWARE LICENSE MONITORING & VENDOR MAP FOR IN-MEMORY CALCULATION ---
    let swExpiringCount = 0;
    const vendorMap = {};
    const swSheet = ss.getSheetByName('SW-List');
    if (swSheet) {
      const swData = swSheet.getDataRange().getValues();
      if (swData.length > 1) {
        const swHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
        const swExpIdx = swHeaders.indexOf('expired_date');
        const prodIdx = swHeaders.indexOf('product');
        const vendIdx = swHeaders.indexOf('vendor');
        
        const reminderThreshold = new Date(now);
        reminderThreshold.setDate(now.getDate() + 30); // Standardized to 30 days in Milestone 10
          
        for (let k = 1; k < swData.length; k++) {
            if (prodIdx !== -1 && vendIdx !== -1) {
                const prod = (swData[k][prodIdx] || "").toString().trim();
                const vend = (swData[k][vendIdx] || "").toString().trim();
                if (prod) vendorMap[prod] = vend;
            }

            if (swExpIdx !== -1) {
              const expVal = swData[k][swExpIdx];
              const expDate = parseDateSheet(expVal);
              if (expDate) {
                const expCompare = new Date(expDate);
                expCompare.setHours(0,0,0,0);
                if (expCompare <= reminderThreshold) {
                  swExpiringCount++;
                }
              }
            }
        }
      }
    }

    const revokedCandidates = [];
    let standaloneRevokedCount = 0;
    let cleanupTasksCount = 0;
    
    const sheetsToProcess = [
      { name: 'Response', type: 'Academic' },
      { name: 'Mitra', type: 'Mitra' }
    ];

    const results = [];
    const activeUsersList = [];
    const nimMap = {};
    const sessionCountMap = {};
    const latestExpMap = {};
    const latestSeatExpMap = {};
    let activeUsersCount = 0;
    let toRevokeCount = 0;
    const statusSummary = {};
    let totalRows = 0;
    let antreanCount = 0; // Milestone 20

    sheetsToProcess.forEach(sheetInfo => {
      const sheet = ss.getSheetByName(sheetInfo.name);
      if (!sheet) return;
    
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;
    totalRows += (data.length - 1);

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { hMap[h] = i; });

    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };

      // Common Indices
    const statusIdx = getIdx('Status');
    const requestIdIdx = getIdx('Request_ID');
    const fileUrlIdx = getIdx('Surat Keterangan');
    const nameIdx = getIdx('Nama');
    const emailUgmIdx = getIdx('Email UGM');
    const emailAddrIdx = getIdx('Email Address');
    const emailIdx = (emailUgmIdx !== -1) ? emailUgmIdx : emailAddrIdx;
    const phoneIdx = getIdx('Phone');
    const nimIdx = getIdx('NIM');
    const prodiIdx = getIdx('Prodi');
    const universitasIdx = getIdx('Universitas');
    const dosenIdx = getIdx('Dosen Pembimbing / Pengampu');
    const topikIdx = getIdx('Topik / Judul');
    const catatanIdx = getIdx('Catatan Tambahan');
    const swIdx = getIdx('Software');
    const typeIdx = getIdx('Request_Type');
    const roomIdx = getIdx('Computer_Room_Preference');
    const necessityIdx = getIdx('Keperluan Penggunaan');
    const prefCompIdx = getIdx('Preferred_Computer');
    const assignedCompIdx = getIdx('Assigned_Computer');
    const expDateIdx = getIdx('Expiration_Date');
    const seatExpDateIdx = getIdx('Seat_Expiration');
    const extCountIdx = getIdx('Extension_Count');
    const needsCompIdx = getIdx('Needs_Computer');
    const mulaiPemakaianIdx = getIdx('Mulai Pemakaian');
    const cleanupIdx = getIdx('Cleanup_Date');
    const computerUsernameIdx = getIdx('Computer UserName');
    const computerHostnameIdx = getIdx('Computer Hostname');
    const joinIdx = getIdx('JOIN');
    const progresSebelumnyaIdx = getIdx('Progres Sebelumnya');
    const targetSelanjutnyaIdx = getIdx('Target Selanjutnya');
    const kendalaIdx = getIdx('Kendala');
    
      // Mitra Specific Indices
      const asalInstIdx = getIdx('Asal Institusi');
      const nikNpwpIdx = getIdx('NIK / NPWP');
      const alamatInstIdx = getIdx('Alamat Institusi');
      const uploadKTPIdx = getIdx('Identitas KTP / NPWP');
      const buktiPembayaranIdx = getIdx('Bukti Pembayaran');
    
    // --- OPTIMIZATION (Milestone 18): Map-based Expiration & Period Lookup ---
    if (requestIdIdx !== -1 && statusIdx !== -1 && expDateIdx !== -1) {
        for (let j = 1; j < data.length; j++) {
            const id = (data[j][requestIdIdx] || "").toString().trim();
            const stat = (data[j][statusIdx] || "").toString().toLowerCase().trim();
            if (id && id !== "N/A" && stat !== 'pending' && stat !== 'antrean' && stat !== '') {
                // License Expiry
                const ev = data[j][expDateIdx];
                const ed = parseDateSheet(ev);
                if (ed && (!latestExpMap[id] || ed > latestExpMap[id])) {
                    latestExpMap[id] = ed;
                }
                
                // Seat Expiry
                if (seatExpDateIdx !== -1) {
                    const sev = data[j][seatExpDateIdx];
                    const sed = parseDateSheet(sev);
                    if (sed && (!latestSeatExpMap[id] || sed > latestSeatExpMap[id])) {
                        latestSeatExpMap[id] = sed;
                    }
                }
                
                // If it was granted, renewed, or expired, it counts as a session
                if (['granted', 'renewed', 'expired'].indexOf(stat) !== -1) {
                    sessionCountMap[id] = (sessionCountMap[id] || 0) + 1;
                }
            }
        }
    }
    
    // NIM History Tracker
    const nimMap = {};
    if (nimIdx !== -1) {
        for (let k = 1; k < data.length; k++) {
            const nim = (data[k][nimIdx] || "").toString().replace(/\s/g, '').toUpperCase();
            const stat = (data[k][statusIdx] || "").toString().toLowerCase().trim();
            if (nim && stat !== 'pending' && stat !== 'antrean' && stat !== '') {
                nimMap[nim] = true;
            }
        }
    }
    
    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        let statusRaw = statusIdx !== -1 ? (row[statusIdx] || "").toString().trim() : "";
        let status = statusRaw.toLowerCase();
        
        statusSummary[status] = (statusSummary[status] || 0) + 1;

        // In-memory revoked license & cleanup calculation for dashboard counts
        const reqType = typeIdx !== -1 ? (row[typeIdx] || "").toString().trim().toLowerCase() : "";
        const reqId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
        const cleanupVal = cleanupIdx !== -1 ? row[cleanupIdx] : null;
        const cleanupDate = parseDateSheet(cleanupVal);

        // A. Handle Revoked Licenses
        if (status === 'revoked' && (reqType.includes('license') || reqType.includes('lisensi') || reqType.includes('cloud'))) {
          const swNameStr = swIdx !== -1 ? (row[swIdx] || "").toString().trim() : "";
          const swArray = swNameStr.split(',');
          let validLicensesInRow = 0;
          for (let s = 0; s < swArray.length; s++) {
            const swName = swArray[s].trim();
            const vendor = vendorMap[swName] || "Unknown";
            if (vendor.toUpperCase() !== 'CSI' && vendor.toUpperCase() !== 'PTV') {
              validLicensesInRow++;
            }
          }
          
          if (validLicensesInRow > 0) {
            if (reqId && reqId !== "N/A") {
              revokedCandidates.push({ reqId: reqId, count: validLicensesInRow });
            } else {
              standaloneRevokedCount += validLicensesInRow;
            }
          }
        }

        // B. Handle Data Cleanup (Grace Period Habis)
        if (cleanupDate && (status === 'revoked' || status === 'expired')) {
          const daysUntilCleanup = Math.ceil((cleanupDate - now) / (1000 * 60 * 60 * 24));
          if (daysUntilCleanup <= 2) {
            cleanupTasksCount++;
          }
        }
        
        if (status === 'granted') {
          try {
            const expVal = expDateIdx !== -1 ? row[expDateIdx] : null;
            const expDate = parseDateSheet(expVal);
            
            if (expDate) {
              const expCompare = new Date(expDate);
              expCompare.setHours(0, 0, 0, 0);
              
              if (expCompare < now) {
                toRevokeCount++;
              } else {
                activeUsersCount++;
                activeUsersList.push({
                  nama: row[nameIdx],
                  nim: row[nimIdx],
                  email: row[emailIdx],
                  software: row[swIdx],
                  room: row[roomIdx],
                  computer: row[assignedCompIdx] || row[prefCompIdx] || "-",
                  expiredOn: formatDateIndo(expDate),
                  requestId: row[requestIdIdx],
                  periodCount: sessionCountMap[row[requestIdIdx]] || 1,
                  needsComputer: needsCompIdx !== -1 ? (row[needsCompIdx] === true || String(row[needsCompIdx]).toLowerCase() === 'true') : false
                });
              }
            } else {
              activeUsersCount++; // Fallback if no date
              activeUsersList.push({
                nama: row[nameIdx],
                nim: row[nimIdx],
                email: row[emailIdx],
                software: row[swIdx],
                room: row[roomIdx],
                computer: row[assignedCompIdx] || row[prefCompIdx] || "-",
                expiredOn: "N/A",
                requestId: row[requestIdIdx],
                needsComputer: needsCompIdx !== -1 ? (row[needsCompIdx] === true || String(row[needsCompIdx]).toLowerCase() === 'true') : false
              });
            }
          } catch (err) {
            activeUsersCount++; 
          }
        }
        
        if (status === 'antrean') antreanCount++; // Milestone 20
        
        const isPending = (
            status === "" || 
            status === 'antrean' ||
            status.startsWith('pending')
        );
        if (isPending) {
          results.push({
            rowIndex: i + 1,
            timestamp: row[0] ? (function(d) {
                try {
                    const dt = d instanceof Date ? d : new Date(d);
                    return Utilities.formatDate(dt, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss 'GMT+7'");
                } catch(e) { return d.toString(); }
            })(row[0]) : "",
            email: emailIdx !== -1 ? (row[emailIdx] || "").toString() : "",
            emailUser: emailIdx !== -1 ? (row[emailIdx] || "").toString() : "", // Alias for consistency
            phone: phoneIdx !== -1 ? (row[phoneIdx] || "").toString() : "",
            nama: nameIdx !== -1 ? (row[nameIdx] || "").toString() : "No Name",
            nim: nimIdx !== -1 ? (row[nimIdx] || "").toString() : "-",
            prodi: prodiIdx !== -1 ? (row[prodiIdx] || "").toString() : "-",
            universitas: universitasIdx !== -1 ? (row[universitasIdx] || "").toString() : "-",
            dosen: dosenIdx !== -1 ? (row[dosenIdx] || "").toString() : "-",
            topik: topikIdx !== -1 ? (row[topikIdx] || "").toString() : "-",
            mulaiPemakaian: mulaiPemakaianIdx !== -1 ? (row[mulaiPemakaianIdx] || "").toString() : "-",
            catatan: catatanIdx !== -1 ? (row[catatanIdx] || "").toString() : "-",
            software: swIdx !== -1 ? (row[swIdx] || "").toString() : "-",
            keperluan: necessityIdx !== -1 ? (row[necessityIdx] || "").toString() : "-",
            requestType: typeIdx !== -1 ? (row[typeIdx] || "Unknown").toString() : "Standard",
            fileUrl: fileUrlIdx !== -1 ? (row[fileUrlIdx] || "").toString() : "",
            requestId: requestIdIdx !== -1 ? (row[requestIdIdx] || "N/A").toString() : "N/A",
            roomPreference: roomIdx !== -1 ? (row[roomIdx] || "").toString() : "",
            preferredComputer: prefCompIdx !== -1 ? (row[prefCompIdx] || "").toString() : "",
            computerUsername: computerUsernameIdx !== -1 ? (row[computerUsernameIdx] || "").toString() : "",
            computerHostname: computerHostnameIdx !== -1 ? (row[computerHostnameIdx] || "").toString() : "",
            serverConfigString: joinIdx !== -1 ? (row[joinIdx] || "").toString() : "",
            email: emailAddrIdx !== -1 ? (row[emailAddrIdx] || "").toString() : "",
            emailUGM: emailUgmIdx !== -1 ? (row[emailUgmIdx] || "").toString() : "",
            progresSebelumnya: progresSebelumnyaIdx !== -1 ? (row[progresSebelumnyaIdx] || "").toString() : "",
            targetSelanjutnya: targetSelanjutnyaIdx !== -1 ? (row[targetSelanjutnyaIdx] || "").toString() : "",
            kendala: kendalaIdx !== -1 ? (row[kendalaIdx] || "").toString() : "",
            isRenewal: (function() {
                const currentId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
                return !!(currentId && currentId !== "N/A" && latestExpMap[currentId]);
            })(),
            periodCount: (function() {
                const currentId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
                return (sessionCountMap[currentId] || 0) + 1; // Existing periods + this new pending one
            })(),
            status: statusRaw.toUpperCase(),
            sheetName: sheetInfo.name,
            asalInstitusi: asalInstIdx !== -1 ? (row[asalInstIdx] || "").toString() : "",
            nikNpwp: nikNpwpIdx !== -1 ? (row[nikNpwpIdx] || "").toString() : "",
            alamatInstitusi: alamatInstIdx !== -1 ? (row[alamatInstIdx] || "").toString() : "",
            identityUrl: uploadKTPIdx !== -1 ? (row[uploadKTPIdx] || '').toString() : '',
            buktiPembayaran: buktiPembayaranIdx !== -1 ? (row[buktiPembayaranIdx] || '').toString() : '',
            hasNimHistory: (function() {
                const currentId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
                if (currentId && currentId !== "N/A" && latestExpMap[currentId]) return true; // It's a renewal
                
                const currentNim = nimIdx !== -1 ? (row[nimIdx] || "").toString().replace(/\s/g, '').toUpperCase() : "";
                return !!(currentNim && nimMap[currentNim]);
            })(),
            prevExpirationDate: (function() {
                const currentId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
                return (currentId && currentId !== "N/A") ? (latestExpMap[currentId] || null) : null;
            })(),
            prevSeatExpirationDate: (function() {
                const currentId = requestIdIdx !== -1 ? (row[requestIdIdx] || "").toString().trim() : "";
                return (currentId && currentId !== "N/A") ? (latestSeatExpMap[currentId] || null) : null;
            })(),
            needsKey: (function() {
                const s = (row[swIdx] || "").toString();
                if (!s) return false;
                const selected = s.split(',').map(function(item) { return item.trim(); });
                return selected.some(function(sel) {
                    const key = Object.keys(swRules).find(function(k) { return sel.toLowerCase().indexOf(k.toLowerCase()) !== -1; });
                    const rules = key ? swRules[key] : [];
                    // FIX: case-insensitive check because getSoftwareRules() stores rules as lowercase
                    return rules.some(function(r) { return r.toLowerCase().indexOf('borrow license') !== -1; });
                });
            })(),
            needsServerInfo: (function() {
                const s = (row[swIdx] || "").toString();
                if (!s) return false;
                const selected = s.split(',').map(function(item) { return item.trim(); });
                return selected.some(function(sel) {
                    const key = Object.keys(swRules).find(function(k) { return sel.toLowerCase().indexOf(k.toLowerCase()) !== -1; });
                    const rules = key ? swRules[key] : [];
                    return rules.some(function(r) { return r.toLowerCase().indexOf('akses lisensi server') !== -1; });
                });
            })()
          });
        }
    }
});
    
    // --- LAB OCCUPANCY & MAINTENANCE CALCULATION ---
    let labUsed = 0;
    let labTotal = 0;
    let labMaintenance = 0;
    let pcMaintCount = 0;
    const maintenancePcReqIds = new Set();
    const compSheet = ss.getSheetByName('Komputer');
    if (compSheet) {
      const compData = compSheet.getDataRange().getValues();
      if (compData.length > 1) {
        const kHeaders = compData[0].map(h => h.toString().toLowerCase().trim());
        const kStatusIdx = kHeaders.indexOf('status');
        const kReqIdIdx = kHeaders.indexOf('request_id');
        if (kStatusIdx !== -1) {
          for (let j = 1; j < compData.length; j++) {
            labTotal++;
            const kStatus = (compData[j][kStatusIdx] || "").toString().trim().toLowerCase();
            if (kStatus === 'in use') labUsed++;
            if (kStatus === 'in maintenance') labMaintenance++;
            
            if (kStatus === 'in maintenance' || kStatus === 'pending repair') {
              pcMaintCount++;
              const reqId = kReqIdIdx !== -1 ? (compData[j][kReqIdIdx] || "").toString().trim() : "";
              if (reqId && reqId !== "N/A") {
                maintenancePcReqIds.add(reqId);
              }
            }
          }
        }
      }
    }

    // --- EXACT LICENSE MAINTENANCE COUNT (Optimized in-memory) ---
    let revokedLicensesCount = standaloneRevokedCount;
    revokedCandidates.forEach(cand => {
      if (!maintenancePcReqIds.has(cand.reqId)) {
        revokedLicensesCount += cand.count;
      }
    });

    const licenseMaintenanceCount = revokedLicensesCount + cleanupTasksCount + (pcMaintCount - labMaintenance);

    return { 
      success: true, 
      activeUsers: activeUsersList,
      data: results,
      stats: {
        pending: results.length - antreanCount, // Exclude antrean from regular pending count
        antrean: antreanCount,
        activeUsers: activeUsersCount,
        toRevoke: toRevokeCount,
        labUsed: labUsed,
        labMaintenance: labMaintenance,
        swExpiring: swExpiringCount,
        licenseMaintenance: licenseMaintenanceCount,
        labTotal: labTotal,
        grandTotalRows: totalRows
      },
      swMap: getSoftwareLinkMap(),
      config: {
        durationRegular: Number(getConfig('DURATION_REGULAR')) || 30,
        seatExpiration: Number(getConfig('SEAT_EXPIRATION')) || 14
      }
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Mendapatkan filter unik untuk halaman laporan (Prodi & Software)
 */
function getReportingFilters() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (!sheet) return { success: false, message: "Response sheet missing" };

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return { success: true, prodiList: [], softwareList: [] };

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const prodiIdx = headers.indexOf('prodi');
    const softwareIdx = headers.indexOf('software');
    const tsIdx = headers.indexOf('timestamp');

    const prodiSet = new Set();
    const softwareSet = new Set();
    const yearSet = new Set();

    for (let i = 1; i < data.length; i++) {
        // Collect Prodi
        if (prodiIdx !== -1 && data[i][prodiIdx]) prodiSet.add(data[i][prodiIdx].toString().trim());
        
        // Collect Software
        if (softwareIdx !== -1 && data[i][softwareIdx]) {
            data[i][softwareIdx].toString().split(',').forEach(s => softwareSet.add(s.trim()));
        }

        // Collect Years from Timestamp (minimal tahun 2020)
        if (tsIdx !== -1 && data[i][tsIdx]) {
            const date = parseDateSheet(data[i][tsIdx]);
            if (date && date.getFullYear() >= 2020) {
                yearSet.add(date.getFullYear().toString());
            }
        }
    }

    // Collect Vendors from SW-List
    const vendorSet = new Set();
    const swSheet = ss.getSheetByName('SW-List');
    if (swSheet) {
      const swData = swSheet.getDataRange().getValues();
      if (swData.length > 1) {
        const swHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
        const vIdx = swHeaders.indexOf('vendor');
        if (vIdx !== -1) {
          for (let k = 1; k < swData.length; k++) {
            const vVal = swData[k][vIdx];
            if (vVal) vendorSet.add(vVal.toString().trim());
          }
        }
      }
    }

    return {
        success: true,
        prodiList: Array.from(prodiSet).sort(),
        softwareList: Array.from(softwareSet).sort(),
        vendorList: Array.from(vendorSet).sort(),
        yearList: Array.from(yearSet).sort((a, b) => b - a) // Descending order
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Mendapatkan data statistik berdasarkan filter
 * @param {Object} filters { prodi, software, year, semester }
 */
function getStatisticsData(filters) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (!sheet) return { success: false, message: "Response sheet missing" };

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return { success: true, stats: [] };

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const prodiIdx = hMap['prodi'];
    const swIdx = hMap['software'];
    const dateIdx = hMap['timestamp']; // Using submission timestamp for reporting period
    const statusIdx = hMap['status'];

    let totalLicenses = 0;
    const statsMap = {}; // Key: Software, Value: Count
    const prodiMap = {}; // Key: Prodi, Value: Count (License Units)
    const vendorMap = {}; // Key: Vendor, Value: Count

    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const rowProdi = (prodiIdx !== -1 ? row[prodiIdx] : "Lainnya").toString().trim() || "Lainnya";
        const rowSoftware = (swIdx !== -1 ? row[swIdx] : "").toString().trim();
        const rowDate = parseDateSheet(row[dateIdx]);
        const rowStatus = (statusIdx !== -1 ? row[statusIdx] : "").toString().toLowerCase().trim();

        // ONLY Count successful/active requests (Granted, Finished, Revoked, Expired)
        // Skip Pending and Rejected for contract planning as they didn't result in license usage
        if (rowStatus === 'rejected' || rowStatus.startsWith('pending') || rowStatus === '') continue;
        if (!rowDate) continue;

        // Apply Filters
        if (filters.prodi && filters.prodi !== "Semua" && rowProdi !== filters.prodi) continue;
        
        const rowSemester = getSemester(rowDate);
        const rowYear = rowDate.getFullYear().toString();

        if (filters.semester && filters.semester !== "Semua" && rowSemester !== filters.semester) continue;
        if (filters.year && filters.year !== "Semua" && rowYear !== filters.year) continue;

        // Software mapping for Vendor filter
        const softwares = rowSoftware.split(',').map(s => s.trim()).filter(Boolean);
        
        // Vendor Filter Logic
        if (filters.vendor && filters.vendor !== "Semua") {
            // Load Mapping (Ideally cached or loaded once per request)
            if (!this._swVendorMap) {
                this._swVendorMap = {};
                const swSheet = ss.getSheetByName('SW-List');
                if (swSheet) {
                    const swData = swSheet.getDataRange().getValues();
                    const swHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
                    const pIdx = swHeaders.indexOf('product');
                    const vIdx = swHeaders.indexOf('vendor');
                    if (pIdx !== -1 && vIdx !== -1) {
                        for (let k = 1; k < swData.length; k++) {
                            this._swVendorMap[swData[k][pIdx].toString().trim()] = swData[k][vIdx].toString().trim();
                        }
                    }
                }
            }
            
            // Check if any software in this row belongs to the target vendor
            const hasTargetVendor = softwares.some(sw => this._swVendorMap[sw] === filters.vendor);
            if (!hasTargetVendor) continue;
        }

        // Count logic: if explicit software filter provided
        if (filters.software && filters.software !== "Semua") {
            if (!softwares.includes(filters.software)) continue;
        }

        // Aggregate by individual software
        softwares.forEach(sw => {
            // If filtering for software, only count the target, otherwise count all
            if (filters.software && filters.software !== "Semua" && sw !== filters.software) return;
            
            // If filtering for Vendor, skip softwares not belonging to that vendor
            if (filters.vendor && filters.vendor !== "Semua" && this._swVendorMap[sw] !== filters.vendor) return;

            statsMap[sw] = (statsMap[sw] || 0) + 1;
            totalLicenses++;
            
            // Collect Vendor Info for Insights
            if (!this._swVendorMap) {
                this._swVendorMap = {};
                const swSheet = ss.getSheetByName('SW-List');
                if (swSheet) {
                    const swData = swSheet.getDataRange().getValues();
                    const swHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
                    const pIdx = swHeaders.indexOf('product');
                    const vIdx = swHeaders.indexOf('vendor');
                    if (pIdx !== -1 && vIdx !== -1) {
                        for (let k = 1; k < swData.length; k++) {
                            this._swVendorMap[swData[k][pIdx].toString().trim()] = swData[k][vIdx].toString().trim();
                        }
                    }
                }
            }
            const vName = this._swVendorMap ? this._swVendorMap[sw] : null;
            if (vName) vendorMap[vName] = (vendorMap[vName] || 0) + 1;
            
            // Map usage count by Prodi (Focus on license volume)
            prodiMap[rowProdi] = (prodiMap[rowProdi] || 0) + 1;
        });
    }

    const totalUnits = totalLicenses;

    // Function to get Top Item from Map
    const getTop = (map) => {
        let max = 0, top = "-";
        for (let k in map) {
            if (map[k] > max) { max = map[k]; top = k; }
        }
        return top;
    };

    // Convert statsMap to array for frontend
    const statsArray = Object.keys(statsMap).map(sw => ({
        software: sw,
        count: statsMap[sw]
    })).sort((a, b) => b.count - a.count);

    // Convert prodiMap to array for breakdown table
    const prodiArray = Object.keys(prodiMap).map(p => ({
        prodi: p,
        count: prodiMap[p]
    })).sort((a, b) => b.count - a.count);

    return {
        success: true,
        totalRequests: totalUnits, // Now represents total license units
        data: statsArray,
        prodiBreakdown: prodiArray,
        topSoftware: getTop(statsMap),
        topProdi: getTop(prodiMap),
        topVendor: getTop(vendorMap)
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Diagnostic function to debug the dashboard data
 */
function getDashboardDebugInfo() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (!sheet) return { error: "Response sheet tidak ditemukan" };
    
    const data = sheet.getDataRange().getValues();
    const swRules = getSoftwareRules();
    const headers = data[0];
    const rowCount = data.length;
    
    // Check first 3 rows
    const sampleRows = data.slice(1, 4).map(row => {
      return row.map((cell, idx) => `${headers[idx] || idx}: ${cell}`).join(' | ');
    });
    
    const komputerSheet = ss.getSheetByName('Komputer');
    let komputerReport = "Komputer sheet tidak ditemukan";
    if (komputerSheet) {
      const kData = komputerSheet.getDataRange().getValues();
      komputerReport = {
        headers: kData[0],
        rows: kData.slice(1, 4).map(row => row.map(cell => cell instanceof Date ? cell.toISOString() : cell.toString()))
      };
    }
    
    return {
      success: true,
      headers: headers,
      rowCount: rowCount,
      sampleRows: sampleRows,
      sheetName: sheet.getName(),
      komputerInfo: komputerReport
    };
  } catch (e) {
    return { success: false, message: "Debug Error: " + e.toString() };
  }
}

/**
 * Dump Komputer sheet for debugging data gaps
 */
function dumpKomputerData() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { error: "Komputer sheet tidak ditemukan" };
    return sheet.getDataRange().getValues();
  } catch (e) {
    return { error: e.toString() };
  }
}

/**
 * Approve a request and set expiration/activation key
 */
function approveRequest(requestId, adminNotes, activationKey, anydeskPassword, newComputerName = null, customExpirationDate = null, customSeatExpirationDate = null, rowIndexOverride = -1, sheetName = 'Response') {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { success: false, message: 'Sheet ' + sheetName + ' tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const findCol = (nm) => {
      const idx = hMap[nm.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };

    const requestIdIdx = findCol('Request_ID'); 
    const statusIdx = findCol('Status');
    const notesIdx = findCol('Admin_Notes');
    const appDateIdx = findCol('Approval_Date');
    const expDateIdx = findCol('Expiration_Date');
    const keyIdx = findCol('Activation_Key');
    const roomIdx = findCol('Computer_Room_Preference');
    const prefCompIdx = findCol('Preferred_Computer');
    const assignedCompIdx = findCol('Assigned_Computer');
    const seatExpDateIdx = findCol('Seat_Expiration');
    const extCountIdx = findCol('Extension_Count');
    const softwareIdx = findCol('Software');
    const anydeskPassIdx = findCol('Anydesk Password'); // Make sure we have these
    const typeIdx = findCol('Request_Type');
    // Extra indices for Maintenance_Log humanistic entries (per RULES.md)
    const namaIdx = findCol('Nama');
    const nimIdx = findCol('NIM');
    const prodiIdx = findCol('Prodi');
    const keperluanIdx = findCol('Keperluan Penggunaan');
    const swRules = getSoftwareRules();

    var debugLogs = [];
    var logMsg = function(msg) {
        Logger.log(msg);
        debugLogs.push(msg);
    };

    logMsg("=== APPROVAL DEBUG START ===");
    logMsg("Headers Found: " + headers.join(" | "));
    logMsg(`Indices -> ReqID: ${requestIdIdx}, Status: ${statusIdx}, AppDate: ${appDateIdx}, ExpDate: ${expDateIdx}`);

    let rowIndex = -1;
    let rowData = null;
    
    const searchIdx = requestIdIdx !== -1 ? requestIdIdx : 20; 
    const safeReqId = String(requestId).trim();

    // PRIORITY 1: Precise Row Index from Frontend
    if (rowIndexOverride > 0 && rowIndexOverride <= data.length) {
        const potentialRow = data[rowIndexOverride - 1];
        const currentId = requestIdIdx !== -1 ? (potentialRow[requestIdIdx] || "").toString().trim() : "";
        const stat = statusIdx !== -1 ? (potentialRow[statusIdx] || "").toString().toLowerCase().trim() : "";
        
        // Ensure ID matches and row is still pending/unprocessed
        if (currentId === safeReqId && (stat.startsWith('pending') || stat === 'antrean' || stat === '')) {
            rowIndex = rowIndexOverride;
            rowData = potentialRow;
            logMsg("MATCH FOUND via rowIndex: " + rowIndex);
        }
    }

    // PRIORITY 2: Fallback to Bottom-up ID search (Legacy behavior)
    if (rowIndex === -1) {
        for (let i = data.length - 1; i >= 1; i--) {
          const stat = statusIdx !== -1 ? (data[i][statusIdx] || "").toString().toLowerCase().trim() : "";
          const currentId = (data[i][searchIdx] || "").toString().trim();
          if (currentId === safeReqId && (stat.startsWith('pending') || stat === 'antrean' || stat === '')) {
            rowIndex = i + 1;
            rowData = data[i];
            logMsg("MATCH FOUND via ID search at row: " + rowIndex);
            break;
          }
        }
    }
    
    if (rowIndex === -1) {
        logMsg("FAILURE: Request ID " + safeReqId + " not found with Pending/Empty status.");
        return { success: false, message: 'Request ID tidak ditemukan: ' + requestId };
    }
    logMsg("MATCH FOUND at row: " + rowIndex);

    // Detect Renewal: In shared-ID system, a renewal is an entry where the ID exists more than once
    // but the dashboard specifically targets the 'Pending' one. 
    // We check if there's an existing 'Granted' or 'Renewed' entry with the same ID.
    let isRenewal = false;
    let prevExtCount = 0;
    for (let i = 1; i < data.length; i++) {
        const currentId = (data[i][searchIdx] || "").toString().trim();
        // Check ALL other rows with same ID (to find highest extension count)
        const currentStatus = statusIdx !== -1 ? (data[i][statusIdx] || "").toString().toLowerCase().trim() : "";
        // A renewal is only valid if there's an existing 'Granted' or 'Renewed' session to extend
        if (i + 1 != rowIndex && currentId === safeReqId && (currentStatus === 'granted' || currentStatus === 'renewed')) {
            isRenewal = true;
            const currentExtCount = extCountIdx !== -1 ? Number(data[i][extCountIdx]) || 0 : 0;
            if (currentExtCount >= prevExtCount) {
                prevExtCount = currentExtCount;
            }
        }
    }
    const newExtCount = isRenewal ? prevExtCount + 1 : 0;
    logMsg(`Renewal Check -> isRenewal: ${isRenewal}, New Extension Count: ${newExtCount}`);
    
    // 1. Calculate Expiration Date
    let roomPref = roomIdx !== -1 ? rowData[roomIdx] : "";
    let expirationDate;
    let seatExpirationDate = null;
    
    // Base Date for calculation
    let baseDate = new Date();
    let seatBaseDate = new Date();
    if (isRenewal) {
        // Find previous expiration dates to append from
        for (let i = data.length - 1; i >= 1; i--) {
            const currentId = (data[i][searchIdx] || "").toString().trim();
            if (i + 1 !== rowIndex && currentId === safeReqId && !data[i][statusIdx].toString().toLowerCase().startsWith('pending')) {
                // License Expiry Base
                const oldExpDateRaw = expDateIdx !== -1 ? data[i][expDateIdx] : null;
                const oldExpDate = parseDateSheet(oldExpDateRaw);
                if (oldExpDate) {
                    baseDate = new Date(oldExpDate.getTime());
                    if (baseDate < new Date()) baseDate = new Date();
                }
                
                // Seat Expiry Base
                const oldSeatExpRaw = seatExpDateIdx !== -1 ? data[i][seatExpDateIdx] : null;
                const oldSeatExp = parseDateSheet(oldSeatExpRaw);
                if (oldSeatExp) {
                    seatBaseDate = new Date(oldSeatExp.getTime());
                    if (seatBaseDate < new Date()) seatBaseDate = new Date();
                }
                break;
            }
        }
    }

    // 1. Calculate Expiration Dates (Standard durations from Config)
    const durationRegular = Number(getConfig('DURATION_REGULAR')) || 30;
    const seatLimit = Number(getConfig('SEAT_EXPIRATION')) || 14;
    const reqType = typeIdx !== -1 ? (rowData[typeIdx] || "").toString() : "";
    const isPhysical = reqType.includes('Komputer');
    const softwareStr = softwareIdx !== -1 ? (rowData[softwareIdx] || "").toString() : "";
    const requestedSw = softwareStr.split(',').map(s => s.trim());

    // Gather software rules for detection
    let hasServerLicense = false;
    let onlyResearchRoom = true;
    let hasNonResearchRule = false;

    requestedSw.forEach(swName => {
        const rules = swRules[swName] ? swRules[swName].map(r => r.toLowerCase().trim()) : [];
        if (rules.some(r => r.includes('akses lisensi server'))) hasServerLicense = true;
        
        const isStrictResearch = rules.every(r => r.includes('ruang penelitian'));
        if (!isStrictResearch) onlyResearchRoom = false; // There's a software that can be used elsewhere (Cloud/Borrow)
        
        if (rules.some(r => !r.includes('ruang penelitian'))) hasNonResearchRule = true;
    });

    seatExpirationDate = null;
    
    // License Duration Override Logic
    let licenseDays = durationRegular;
    if (onlyResearchRoom && roomPref === 'Ruang Penelitian') {
        licenseDays = seatLimit; // Strictly for lab use
    } else if (hasServerLicense && roomPref === 'Ruang Penelitian') {
        licenseDays = seatLimit; // Server access tied to lab machine
    }

    if (customExpirationDate) {
        expirationDate = parseDateSheet(customExpirationDate);
    } 
    if (!expirationDate) {
        expirationDate = new Date(baseDate.getTime());
        expirationDate.setDate(expirationDate.getDate() + licenseDays);
    }

    // Seat Duration (Physical occupancy)
    if (isPhysical) {
        if (customSeatExpirationDate) {
            seatExpirationDate = parseDateSheet(customSeatExpirationDate);
        } else {
            const isResearch = (roomPref === 'Ruang Penelitian');
            const seatDays = isResearch ? seatLimit : durationRegular;
            seatExpirationDate = new Date(seatBaseDate.getTime());
            seatExpirationDate.setDate(seatExpirationDate.getDate() + seatDays);
        }
    }
    
    logMsg(`Final Expiry -> License: ${expirationDate}, Seat: ${seatExpirationDate}`);
    
    // 2. Update Response Sheet
    logMsg("Request ID: " + requestId + " | Is Renewal: " + isRenewal);
    logMsg("Target Row Index for Update: " + rowIndex);
    
    if (statusIdx !== -1) {
        var currentStatus = sheet.getRange(rowIndex, statusIdx + 1).getValue();
        logMsg("Current Status at row " + rowIndex + " before update: " + currentStatus);
        
        sheet.getRange(rowIndex, statusIdx + 1).setValue('Granted');
        logMsg("Status successfully changed to Granted.");
    }

    if (notesIdx !== -1) sheet.getRange(rowIndex, notesIdx + 1).setValue(adminNotes || "");
    
    if (appDateIdx !== -1) {
        logMsg("Writing Approval Date to column " + (appDateIdx + 1));
        const appRange = sheet.getRange(rowIndex, appDateIdx + 1);
        appRange.setValue(new Date());
        appRange.setNumberFormat("dd-MMM-yyyy");
    } else {
        logMsg("WARNING: Approval_Date column NOT found.");
    }

    // Save to Sheet (Generic Expiration)
    if (expDateIdx !== -1) {
        const expRange = sheet.getRange(rowIndex, expDateIdx + 1);
        expRange.setValue(expirationDate);
        expRange.setNumberFormat("dd-MMM-yyyy");
    }
    
    // Save Seat Expiration (New Column)
    if (seatExpDateIdx !== -1 && seatExpirationDate) {
        const sExpRange = sheet.getRange(rowIndex, seatExpDateIdx + 1);
        sExpRange.setValue(seatExpirationDate);
        sExpRange.setNumberFormat("dd-MMM-yyyy");
    }

    // Save Extension Count
    if (extCountIdx !== -1) {
        sheet.getRange(rowIndex, extCountIdx + 1).setValue(newExtCount);
    }
    
    if (keyIdx !== -1) sheet.getRange(rowIndex, keyIdx + 1).setValue(activationKey || "");
    
    // 2.1 Increment Software In-Use Count (SW-List)
    const softwareUsed = softwareIdx !== -1 ? rowData[softwareIdx] : "";
    if (softwareUsed && !isRenewal) {
      claimSoftwareLicenses(softwareUsed.toString(), debugLogs);
    }
    
    // 3. If it's a computer request, update the Komputer sheet status (and save assignment to Response)
    let assignedComputer = prefCompIdx !== -1 ? rowData[prefCompIdx] : "";
    
    // Support admin override/reassignment
    if (newComputerName) {
      assignedComputer = newComputerName;
      // Also update Preferred_Computer if it was an override
      if (prefCompIdx !== -1) {
        sheet.getRange(rowIndex, prefCompIdx + 1).setValue(newComputerName);
      }
    }

    // MANDATORY FIX: Always save the FINAL assigned computer to Assigned_Computer column
    if (assignedCompIdx !== -1 && assignedComputer && assignedComputer !== 'Auto Assign') {
      sheet.getRange(rowIndex, assignedCompIdx + 1).setValue(assignedComputer);
    }

    if (assignedComputer && assignedComputer !== 'Auto Assign') {
        const compSheet = ss.getSheetByName('Komputer');
        if (compSheet) {
            const lock = LockService.getScriptLock();
            try {
                lock.waitLock(10000);
            } catch (lockError) {
                return { success: false, message: 'Gagal mendapatkan lock untuk alokasi komputer. Silakan coba lagi.' };
            }
            try {
                const compData = compSheet.getDataRange().getValues();
                if (compData.length > 1) {
                    const kHeaders = compData[0].map(h => h.toString().toLowerCase().trim());
                    const kMap = {};
                    kHeaders.forEach((h, i) => kMap[h] = i);
                    
                    const getKIdx = (name) => {
                      const idx = kMap[name.toLowerCase().trim()];
                      if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di Komputer! (Approval)`);
                      return idx !== undefined ? idx : -1;
                    };

                    const nameIdx = getKIdx('Nama_Komputer');
                    const statusKIdx = getKIdx('Status');
                    const userKIdx = getKIdx('Nama_Pengguna');
                    const emailKIdx = getKIdx('User_Email');
                    const reqIdKIdx = getKIdx('Request_ID');
                    const expDateKIdx = getKIdx('Expiration_Date');
                    const adPassIdx = getKIdx('ANYDESK_PASSWORD');
                    const locKIdx = getKIdx('Lokasi');

                    let actualLocation = "";
                    if (nameIdx !== -1) {
                        for (let j = 1; j < compData.length; j++) {
                            if (compData[j][nameIdx] === assignedComputer) {
                                // Double check if already in use by another request (though rare for single admin, it's very safe)
                                if (statusKIdx !== -1) {
                                    const currentKStatus = (compData[j][statusKIdx] || "").toString().toLowerCase().trim();
                                    if (currentKStatus === 'in use') {
                                        const currentKReqId = reqIdKIdx !== -1 ? (compData[j][reqIdKIdx] || "").toString().trim() : "";
                                        if (currentKReqId && currentKReqId !== String(requestId).trim()) {
                                            return { success: false, message: `Komputer ${assignedComputer} sudah digunakan oleh Request ID ${currentKReqId}.` };
                                        }
                                    }
                                }

                                actualLocation = locKIdx !== -1 ? compData[j][locKIdx] : "";
                                
                                // Milestone Fix: If location changed, update room preference in Response sheet
                                if (actualLocation && actualLocation !== roomPref) {
                                    roomPref = actualLocation;
                                    if (roomIdx !== -1) {
                                        sheet.getRange(rowIndex, roomIdx + 1).setValue(actualLocation);
                                    }
                                }

                                if (statusKIdx !== -1) compSheet.getRange(j + 1, statusKIdx + 1).setValue('In Use');
                                
                                // Headers for Response sheet are already defined above (case-insensitive)
                                const getIdx = findCol;

                                const namaStdIdx = getIdx('Nama');
                                const emailStdIdx = getIdx('Email Address');
                                const tsIdx = getIdx('Timestamp');

                                if (userKIdx !== -1 && namaStdIdx !== -1) compSheet.getRange(j + 1, userKIdx + 1).setValue(rowData[namaStdIdx]);
                                if (emailKIdx !== -1 && emailStdIdx !== -1) compSheet.getRange(j + 1, emailKIdx + 1).setValue(rowData[emailStdIdx]);
                                if (reqIdKIdx !== -1) compSheet.getRange(j + 1, reqIdKIdx + 1).setValue(requestId);
                                if (expDateKIdx !== -1) {
                                    const kExpRange = compSheet.getRange(j + 1, expDateKIdx + 1);
                                    // For computers, use Seat Expiration for rotation
                                    kExpRange.setValue(seatExpirationDate || expirationDate); 
                                    kExpRange.setNumberFormat("dd-MMM-yyyy");
                                }
                                
                                // Ensure AnyDesk Password is valid
                                let finalPass = anydeskPassword;
                                
                                // ANYDESK LOGIC: Only for Ruang Penelitian (Remote Use)
                                // Milestone Fix: Check ACTUAL location of computer
                                if (actualLocation === 'Ruang Penelitian') {
                                    if (!finalPass || finalPass === '-' || finalPass.toString().includes('Error')) {
                                        const tsIdx = findCol('Timestamp');
                                        const subDate = tsIdx !== -1 ? rowData[tsIdx] : null;
                                        finalPass = generateAnydeskPassword(assignedComputer, subDate);
                                    }
                                    
                                    if (adPassIdx !== -1) compSheet.getRange(j + 1, adPassIdx + 1).setValue(finalPass);
                                    if (anydeskPassIdx !== -1) sheet.getRange(rowIndex, anydeskPassIdx + 1).setValue(finalPass);
                                } else {
                                    if (adPassIdx !== -1) compSheet.getRange(j + 1, adPassIdx + 1).setValue("-");
                                }
                                break; // Computer found and updated, exit loop J
                            }
                        }
                    }
                }
                SpreadsheetApp.flush();
            } finally {
                lock.releaseLock();
            }
        }
    }
    
    SpreadsheetApp.flush();
    const updatedRowData = sheet.getRange(rowIndex, 1, 1, sheet.getLastColumn()).getValues()[0];
    
    // Safety Force: ensures Admin_Notes is correctly reflected if setValue was buffered
    if (notesIdx !== -1) updatedRowData[notesIdx] = adminNotes || "";
    // Safety Force: ensures Activation_Key is correctly reflected for Borrow License email
    if (keyIdx !== -1 && activationKey) updatedRowData[keyIdx] = activationKey;

    // --- LOG TO MAINTENANCE_LOG ---
    const logNama      = namaIdx      !== -1 ? (updatedRowData[namaIdx] || "-")      : "-";
    const logNim       = nimIdx       !== -1 ? (updatedRowData[nimIdx] || "-")       : "-";
    const logProdi     = prodiIdx     !== -1 ? (updatedRowData[prodiIdx] || "-")     : "-";
    const logKeperluan = keperluanIdx !== -1 ? (updatedRowData[keperluanIdx] || "-") : "-";
    const logSoftware  = softwareIdx  !== -1 ? (updatedRowData[softwareIdx] || "-")  : "-";
    const logComputer  = assignedCompIdx !== -1 ? (updatedRowData[assignedCompIdx] || "-") : "-";
    const logRoom      = roomIdx      !== -1 ? (updatedRowData[roomIdx] || "-")      : "-";
    const hasComputer  = logComputer && logComputer !== '-' && logComputer !== 'Auto Assign' && logComputer !== 'Belum Dialokasikan';

    const logTask = hasComputer
      ? `Verifikasi dokumen, Alokasi komputer ${logComputer} (${logRoom}), Pengiriman email konfirmasi`
      : `Verifikasi dokumen, Penerbitan Activation Key, Pengiriman email konfirmasi`;
    const logDesc = hasComputer
      ? `Memproses permohonan akses komputer dan lisensi ${logSoftware} untuk kegiatan ${logKeperluan}, atas nama ${logNama} dengan NIM ${logNim} dari prodi ${logProdi}. Komputer dialokasikan: ${logComputer} di ${logRoom}.`
      : `Memproses permohonan penggunaan lisensi ${logSoftware} untuk kegiatan ${logKeperluan}, atas nama ${logNama} dengan NIM ${logNim} dari prodi ${logProdi}.`;
    const logType = hasComputer ? 'Approval Lisensi + Komputer' : 'Approval Lisensi';

    logMaintenanceActivity(logSoftware, logType, requestId, {
      customTask: logTask,
      notes: logDesc,
      status: 'Granted'
    });

    sendApprovalEmail(updatedRowData, sheetName);
    
    return { success: true, message: "OK_V3" }; // Dihapus debugLogs untuk menghindari 404 URL limit
  } catch (e) {
    Logger.log('Error in approveRequest: ' + e);
    return { success: false, message: e.toString() };
  }
}

/**
 * Reject a request
 */
function rejectRequest(requestId, adminNotes, sheetName = 'Response') {
    try {
        const ss = getSS();
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) return { success: false, message: 'Sheet ' + sheetName + ' tidak ditemukan' };
        
        const data = sheet.getDataRange().getValues();
        const headers = data[0].map(h => h.toString().toLowerCase().trim());
        const hMap = {};
        headers.forEach((h, i) => { hMap[h.toString().toLowerCase().trim()] = i; });
        
        const getIdx = (name) => {
          const idx = hMap[name.toLowerCase().trim()];
          if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di Response! (Rejection)`);
          return idx !== undefined ? idx : -1;
        };

        const requestIdIdx = getIdx('Request_ID'); 
        const statusIdx = getIdx('Status');
        const notesIdx = getIdx('Admin_Notes');

        let rowIndex = -1;
        const searchIdx = requestIdIdx !== -1 ? requestIdIdx : 20; 
        const safeReqId = String(requestId).trim();
        for (let i = data.length - 1; i >= 1; i--) {
            const stat = statusIdx !== -1 ? (data[i][statusIdx] || "").toString().toLowerCase().trim() : "";
            const currentId = (data[i][searchIdx] || "").toString().trim();
            if (currentId === safeReqId && (stat.startsWith('pending') || stat === 'antrean' || stat === '')) {
                rowIndex = i + 1;
                break;
            }
        }
        
        if (rowIndex === -1) return { success: false, message: 'Request ID tidak ditemukan' };
        
        if (statusIdx !== -1) sheet.getRange(rowIndex, statusIdx + 1).setValue('Rejected');
        if (notesIdx !== -1) sheet.getRange(rowIndex, notesIdx + 1).setValue(adminNotes || "");
        
        SpreadsheetApp.flush(); // Ensure synchronous write
        
        // Release assigned computer if any
        const assignedCompIdx = getIdx('Assigned_Computer');
        const prefCompIdx = getIdx('Preferred_Computer');
        
        let compToFree = "";
        if (assignedCompIdx !== -1 && data[rowIndex - 1][assignedCompIdx]) {
            compToFree = data[rowIndex - 1][assignedCompIdx].toString().trim();
        } else if (prefCompIdx !== -1 && data[rowIndex - 1][prefCompIdx]) {
            compToFree = data[rowIndex - 1][prefCompIdx].toString().trim();
        }

        if (compToFree && compToFree !== '-' && compToFree !== 'Auto Assign' && compToFree !== 'Belum Dialokasikan') {
            try {
                updateComputerStatus(compToFree, 'Available', 'Rejected: ' + requestId);
            } catch (err) {
                console.error("Error freeing computer during rejection: " + err);
            }
        }

        // Send email
        const rowData = sheet.getRange(rowIndex, 1, 1, sheet.getLastColumn()).getValues()[0];
        // Force the notes into the rowData array to be 100% sure the latest notes are sent
        if (notesIdx !== -1) rowData[notesIdx] = adminNotes || "";
        
        try {
            sendRejectionEmail(rowData, headers, sheetName);
        } catch (mailErr) {
            console.error("Failed to send rejection email: " + mailErr);
        }

        // --- LOG TO MAINTENANCE_LOG ---
        const rejNamaIdx = getIdx('Nama');
        const rejNimIdx  = getIdx('NIM');
        const rejSwIdx   = getIdx('Software');
        const rejNama = rejNamaIdx !== -1 ? (rowData[rejNamaIdx] || "-") : "-";
        const rejNim  = rejNimIdx  !== -1 ? (rowData[rejNimIdx]  || "-") : "-";
        const rejSw   = rejSwIdx   !== -1 ? (rowData[rejSwIdx]   || "Lisensi") : "Lisensi";
        logMaintenanceActivity(rejSw, 'Penolakan Permohonan', requestId, {
          customTask: 'Evaluasi dokumen, Pengiriman email penolakan',
          notes: `Menolak permohonan penggunaan lisensi ${rejSw} atas nama ${rejNama} dengan NIM ${rejNim}. Alasan: ${adminNotes || '-'}.`,
          status: 'Rejected'
        });
        
        return { success: true };
    } catch (e) {
        return { success: false, message: e.toString() };
    }
}

/**
 * Update the preferred computer for a request to reserve it immediately.
 * This prevents race conditions where other users might book the computer while admin is processing.
 */
function updatePreferredComputer(requestId, newComputer, sheetName = 'Response') {
    try {
        const ss = getSS();
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) return { success: false, message: 'Sheet ' + sheetName + ' tidak ditemukan' };

        const data = sheet.getDataRange().getValues();
        const headers = data[0].map(h => h.toString().toLowerCase().trim());
        const hMap = {};
        headers.forEach((h, i) => hMap[h] = i);

        const requestIdIdx = hMap['request_id'];
        const prefCompIdx = hMap['preferred_computer'];

        if (requestIdIdx === undefined || prefCompIdx === undefined) {
            return { success: false, message: 'Kolom Request_ID atau Preferred_Computer tidak ditemukan.' };
        }

        let rowIndex = -1;
        for (let i = 1; i < data.length; i++) {
            if (data[i][requestIdIdx].toString().trim() === requestId.toString().trim()) {
                rowIndex = i + 1;
                break;
            }
        }

        if (rowIndex !== -1) {
            sheet.getRange(rowIndex, prefCompIdx + 1).setValue(newComputer);
            return { success: true };
        }
        return { success: false, message: 'Request ID tidak ditemukan.' };
    } catch (e) {
        return { success: false, message: e.toString() };
    }
}

/**
 * Revoke an active/expired request and release its computer & software
 */
function revokeRequest(requestId, adminNotes = "", rowIndex = -1, sheetName = 'Response') {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { success: false, message: 'Sheet ' + sheetName + ' tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const findCol = (nm) => {
      const idx = hMap[nm.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };

    const requestIdIdx = findCol('Request_ID');
    const statusIdx = findCol('Status');
    const notesIdx = findCol('Admin_Notes');
    const assignedCompIdx = findCol('Assigned_Computer');
    const softwareIdx = findCol('Software');
    const nameIdx = findCol('Nama');
    const typeIdx = findCol('Request_Type');
    const expDateIdx = findCol('Expiration_Date');
    const cleanupDateIdx = findCol('Cleanup_Date');

    let targetRow = -1;
    let assignedComputer = "";
    let softwareUsed = "";
    
    // 1. Try to find the latest matching Request_ID from bottom-up (Avoid already revoked)
    if (requestId && requestId !== "N/A" && requestIdIdx !== -1) {
        const safeReqId = String(requestId).trim();
        for (let i = data.length - 1; i >= 1; i--) {
          const stat = statusIdx !== -1 ? (data[i][statusIdx] || "").toString().toLowerCase().trim() : "";
          const currentId = (data[i][requestIdIdx] || "").toString().trim();
          if (currentId === safeReqId && stat !== 'revoked' && stat !== 'rejected') {
            targetRow = i + 1;
            assignedComputer = assignedCompIdx !== -1 ? data[i][assignedCompIdx] : "";
            softwareUsed = softwareIdx !== -1 ? data[i][softwareIdx] : "";
            break;
          }
        }
    }
    
    // 2. Fallback to rowIndex jika Request_ID tidak ditemukan
    if (targetRow === -1 && rowIndex > 0 && rowIndex <= data.length) {
        targetRow = rowIndex;
        const rowData = data[targetRow - 1];
        assignedComputer = assignedCompIdx !== -1 ? rowData[assignedCompIdx] : "";
        softwareUsed = softwareIdx !== -1 ? rowData[softwareIdx] : "";
    }
    
    if (targetRow === -1) return { success: false, message: 'ID Permohonan tidak ditemukan (atau rowIndex tidak valid)' };
    
    // --- FETCH VENDOR MAP ---
    const vendorMap = {};
    const swSheet = ss.getSheetByName('SW-List');
    if (swSheet) {
        const swData = swSheet.getDataRange().getValues();
        if (swData.length > 1) {
            const sHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
            const pIdx = sHeaders.indexOf('product');
            const vIdx = sHeaders.indexOf('vendor');
            if (pIdx !== -1 && vIdx !== -1) {
                for (let j = 1; j < swData.length; j++) {
                    const prod = (swData[j][pIdx] || "").toString().trim();
                    const vend = (swData[j][vIdx] || "").toString().trim();
                    if (prod) vendorMap[prod] = vend;
                }
            }
        }
    }

    // 3. Update status in Response sheet
    // DECISION: If it's an automated vendor (CSI, PTV) or 'Borrow License', skip Maintenance queue and go straight to 'Expired'
    const reqTypeIdx = findCol('Request_Type');
    const requestType = reqTypeIdx !== -1 ? (sheet.getRange(targetRow, reqTypeIdx + 1).getValue() || "").toString() : "";
    
    let finalStatus = 'Revoked';
    const isAutomatedVendor = (function() {
       if (!softwareUsed) return false;
       const sws = softwareUsed.split(',').map(s => s.trim());
       return sws.every(sw => {
          const v = (vendorMap[sw]) ? vendorMap[sw].toUpperCase() : "";
          return v === 'CSI' || v === 'PTV';
       });
    })();
    
    const isBorrowType = requestType && (requestType.toLowerCase().includes('borrow') || requestType.toLowerCase().includes('pinjam'));

    if (isAutomatedVendor || isBorrowType) {
       finalStatus = 'Expired';
    }

    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
    } catch (lockError) {
      return { success: false, message: 'Gagal mendapatkan lock untuk pencabutan request. Silakan coba lagi.' };
    }
    
    try {
      if (statusIdx !== -1) {
        const currentStatus = sheet.getRange(targetRow, statusIdx + 1).getValue().toString().toLowerCase().trim();
        if (currentStatus === 'revoked' || currentStatus === 'expired' || currentStatus === 'rejected') {
          // Already revoked/expired/rejected, return success early to avoid double decrement/releases
          return { success: true, message: `Permohonan sudah berstatus ${currentStatus}, proses pencabutan dilewati.` };
        }
        sheet.getRange(targetRow, statusIdx + 1).setValue(finalStatus);
      }
      
      if (notesIdx !== -1 && adminNotes) {
         const existingNotes = (sheet.getRange(targetRow, notesIdx + 1).getValue() || "").toString();
         sheet.getRange(targetRow, notesIdx + 1).setValue(existingNotes + (existingNotes ? "\n" : "") + "[" + finalStatus.toUpperCase() + "]: " + adminNotes);
      }
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    
    let finalCleanupDateStr = "H+60";
    
    // 4. Release computer if assigned
    if (assignedComputer && assignedComputer !== 'Auto Assign') {
      const routineReason = `[NOTE] Maintenance Required: License/Session Expired (${finalStatus})`;
      releaseComputer(assignedComputer, routineReason, adminNotes);
      
      // Set Configurable Data Retention Cleanup Date (Milestone 18)
      const cleanupDateIdx = findCol('Cleanup_Date');
      if (cleanupDateIdx !== -1) {
          const gracePeriod = parseInt(getConfig('Grace_Period', '60')) || 60;
          const expDateIdx = findCol('Expiration_Date');
          let baseDate = new Date();
          
          if (expDateIdx !== -1) {
             const sheetExpDate = parseDateSheet(sheet.getRange(targetRow, expDateIdx + 1).getValue());
             if (sheetExpDate) baseDate = new Date(sheetExpDate);
          }
          
          baseDate.setDate(baseDate.getDate() + gracePeriod);
          finalCleanupDateStr = formatDateIndo(baseDate);
          
          // Write as Date Object (Milestone 18 Fix)
          const cell = sheet.getRange(targetRow, cleanupDateIdx + 1);
          cell.setValue(baseDate);
          cell.setNumberFormat("dd-MMM-yyyy");
      }
    }

    // 5. Release software licenses (Decrement inUse)
    // Hanya kurangi InUse langsung jika lisensi bersifat auto-release (Borrow / vendor otomatis).
    // Untuk Cloud License, admin harus manual hapus akun di portal vendor terlebih dahulu,
    // sehingga InUse baru dikurangi saat completeLicenseCleanup.
    const isAutoRelease = isBorrowType || isAutomatedVendor;
    if (softwareUsed && isAutoRelease) {
      releaseSoftwareLicenses(softwareUsed);
    }

    // --- LOG TO MAINTENANCE_LOG ---
    {
      const revNama = nameIdx !== -1 ? (sheet.getRange(targetRow, nameIdx + 1).getValue() || "-").toString() : "-";
      const revNimCell = findCol('NIM');
      const revNim  = revNimCell !== -1 ? (sheet.getRange(targetRow, revNimCell + 1).getValue() || "-").toString() : "-";
      const taskDesc = isAutoRelease
        ? 'Pencabutan akses, Pembebasan slot lisensi, Pengiriman email notifikasi'
        : 'Pencabutan akses, Pengiriman email notifikasi (InUse dikurangi setelah admin menyelesaikan cleanup vendor)';
      logMaintenanceActivity(softwareUsed || 'Lisensi', 'Pencabutan Akses', requestId, {
        customTask: taskDesc,
        notes: `Mencabut akses lisensi ${softwareUsed} dari ${revNama} (NIM: ${revNim}). Alasan: ${adminNotes || '-'}.`,
        status: finalStatus
      });
    }
    
    // 6. Send Email 1 (Revocation Notice)
    const emailUgmIdx = findCol('Email UGM');
    const emailAddrIdx = findCol('Email Address');
    let emails = [];
    if (emailAddrIdx !== -1) {
        let e1 = (sheet.getRange(targetRow, emailAddrIdx + 1).getValue() || "").toString().trim();
        if (e1.includes('@')) emails.push(e1);
    }
    if (emailUgmIdx !== -1) {
        let e2 = (sheet.getRange(targetRow, emailUgmIdx + 1).getValue() || "").toString().trim();
        if (e2.includes('@')) emails.push(e2);
    }
    const userEmail = [...new Set(emails)].join(',');
    const userName = nameIdx !== -1 ? (sheet.getRange(targetRow, nameIdx + 1).getValue() || "").toString().trim() : "Pengguna";

    if (userEmail && softwareUsed) {
      try {
        const subject = "Konfirmasi Pencabutan Akses Lisensi - " + softwareUsed;
        const quizLink = `https://dtslftugm.github.io/komputasi/quisioner?reqid=${requestId !== "N/A" ? requestId : ""}`;
        
        // Determine if it is a dual request
        const isDual = requestType.toLowerCase().includes('komputer');
        
        let body = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">`;
        body += `<p>Yth. <b>${userName}</b>,</p>`;
        body += `<p>Sesuai dengan pemutakhiran data pada Dashboard Layanan Komputasi DTSL, kami menginformasikan bahwa akses Anda untuk perangkat lunak <b>${softwareUsed}</b> telah resmi <b>dicabut / dihentikan</b>.</p>`;
        
        if (isDual && assignedComputer && assignedComputer !== 'Auto Assign') {
            // Dual PC + License: Event 1 warns about H+60, omits questionnaire
            body += `<br>`;
            body += `<p style="padding: 15px; background-color: #fff3cd; border-left: 5px solid #ffc107; color: #856404; margin-bottom: 20px;">`;
            body += `<b>⚠️ INFO PENTING RETENSI DATA KOMPUTER</b><br><br>`;
            body += `Sebagai informasi tambahan, profil pengguna Windows Anda beserta keseluruhan data di dalam komputer lab (<b>${assignedComputer}</b>) akan <b>dihapus secara permanen</b> pada tanggal <b>${finalCleanupDateStr}</b>.`;
            body += `</p>`;
        } else {
            // License Only: Ask for feedback now
            body += `<br>`;
            body += `<p><b>Mohon kesediaannya untuk memberikan evaluasi / feedback</b> atas layanan kami melalui tautan quisioner berikut:</p>`;
            body += `<h3><a href="${quizLink}" style="color: #0056b3; text-decoration: none;">Isi Quisioner Layanan</a></h3>`;
        }

        body += `<br>`;
        body += `<p>Bila di kemudian hari Anda membutuhkan akses komputasi kembali, silakan ajukan permohonan melalui <a href="https://ugm.id/komputasidtsl" style="color: #0056b3; text-decoration: none;">ugm.id/komputasidtsl</a>.</p>`;
        body += `<hr style="border: 1px solid #eee; margin: 20px 0;">`;
        body += `<p style="font-size: 12px; color: #666;">Pesan ini dihasilkan secara otomatis oleh Sistem Layanan Komputasi DTSL. Harap tidak membalas email ini secara langsung.</p>`;
        body += `</div>`;
        
        GmailApp.sendEmail(userEmail, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi DTSL" });
      } catch(err) {
        console.error("Failed to send Revocation email: " + err);
      }
    }
    
    return { success: true, message: `Berhasil Set ${finalStatus}${requestId !== 'N/A' ? ' ' + requestId : ''}. Computer: ${assignedComputer || 'None'}` };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Release a computer and set it to Maintenance status
 */
function releaseComputer(computerName, reason = "", adminNotes = "") {
  try {
    if (!computerName || computerName === 'Auto Assign') return { success: false, message: 'Invalid computer name' };
    
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { success: false, message: 'Komputer sheet tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim()); // Case-insensitive
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      return idx !== undefined ? idx : -1;
    };

    const nameIdx = getIdx('Nama_Komputer');
    const statusIdx = getIdx('Status');
    const notesIdx = getIdx('Notes');
    const userIdx = getIdx('Nama_Pengguna');
    const emailIdx = getIdx('User_Email');
    const reqIdIdx = getIdx('Request_ID');
    const expDateIdx = getIdx('Expiration_Date');

    if (nameIdx === -1) return { success: false, message: 'Kolom Nama_Komputer tidak ditemukan' };

    for (let i = 1; i < data.length; i++) {
      if (data[i][nameIdx].toString().trim() === computerName.toString().trim()) {
        // Construct the final reason for notes
        let finalReason = "";
        if (reason) {
          finalReason += `[NOTE] ${reason}`;
        }
        if (adminNotes) {
          finalReason += (finalReason ? "\n" : "") + adminNotes;
        }

        // Set Manual Maintenance
        if (statusIdx !== -1) sheet.getRange(i + 1, statusIdx + 1).setValue('In Maintenance');
        if (notesIdx !== -1) sheet.getRange(i + 1, notesIdx + 1).setValue(finalReason);
        
        // CLEARING user fields is now moved to completeMaintenance
        // This allows admin to see WHO was the last user during maintenance tasks
        
        return { success: true };
      }
    }
    return { success: false, message: `Komputer '${computerName}' tidak ditemukan` };
  } catch (e) {
     console.error("Error releaseComputer:", e);
     return { success: false, message: e.toString() };
  }
}

/**
 * Release software licenses in SW-List sheet
 */
function releaseSoftwareLicenses(softwareListStr) {
  try {
    if (!softwareListStr) return;
    const ss = getSS();
    const sheet = ss.getSheetByName('SW-List');
    if (!sheet) return;

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;
    
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const swIdx = hMap['product']; // Assuming column name is 'Product'
    const inUseIdx = hMap['inuse']; // Use 'inuse' as mentioned by user

    if (swIdx === undefined || inUseIdx === undefined) {
      console.warn("SW-List: Kolom Product/InUse tidak ditemukan.");
      return;
    }

    const swItems = softwareListStr.split(',').map(s => s.trim());
    
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // Re-read data under lock to get up-to-date in-use values
      const currentData = sheet.getDataRange().getValues();
      swItems.forEach(swName => {
        for (let i = 1; i < currentData.length; i++) {
          // FIX: case-insensitive match to avoid silent InUse sync failures
          if (currentData[i][swIdx].toString().trim().toLowerCase() === swName.toLowerCase()) {
            let currentInUse = parseInt(currentData[i][inUseIdx]) || 0;
            if (currentInUse > 0) {
              sheet.getRange(i + 1, inUseIdx + 1).setValue(currentInUse - 1);
            }
            break;
          }
        }
      });
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.error("Error releasing software licenses:", e);
  }
}

/**
 * Check if license quota for given software list is still available
 */
function checkLicenseQuotas(softwareListStr) {
  try {
    if (!softwareListStr) return { success: true };
    const ss = getSS();
    const sheet = ss.getSheetByName('SW-List');
    if (!sheet) return { success: true };

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return { success: true };

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const swIdx = hMap['product'];
    const inUseIdx = hMap['inuse'];
    const quotaIdx = hMap['quota'];
    const expDateIdx = hMap['expired_date'];

    if (swIdx === undefined) {
      console.warn("SW-List: Kolom Product tidak ditemukan. Batalkan.");
      return { success: true };
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const swItems = softwareListStr.split(',').map(s => s.trim());
    for (let swName of swItems) {
      if (!swName) continue;
      
      for (let i = 1; i < data.length; i++) {
        if (data[i][swIdx].toString().trim() === swName) {
          // --- Milestone 10: Check Expiration ---
          if (expDateIdx !== undefined) {
            const expVal = data[i][expDateIdx];
            const expDate = parseDateSheet(expVal);
            if (expDate) {
              const expCompare = new Date(expDate);
              expCompare.setHours(0, 0, 0, 0);
              if (expCompare < now) {
                return { 
                  success: false, 
                  message: `Maaf, lisensi untuk ${swName} sudah kadaluarsa (Expired: ${formatDateIndo(expDate)}). Silakan pilih software lain.` 
                };
              }
            }
          }

          // --- Check Quota ---
          const currentInUse = (inUseIdx !== undefined) ? (parseInt(data[i][inUseIdx]) || 0) : 0;
          const quotaVal = (quotaIdx !== undefined) ? data[i][quotaIdx] : "";
          const quota = (quotaVal === "" || quotaVal === null) ? -1 : parseInt(quotaVal);
          
          if (quota !== -1 && currentInUse >= quota) {
            return { 
              success: false, 
              message: `Maaf, kuota lisensi untuk ${swName} sudah habis (${currentInUse}/${quota === -1 ? '∞' : quota}). Silakan hubungi admin atau pilih software lain.` 
            };
          }
          break;
        }
      }
    }
    
    return { success: true };
  } catch (e) {
    console.error("Error checking license quotas:", e);
    return { success: true }; // Allow submission if check fails
  }
}

function claimSoftwareLicenses(softwareListStr, debugLogs = []) {
  try {
    if (!softwareListStr) return;
    const ss = getSS();
    const sheet = ss.getSheetByName('SW-List');
    if (!sheet) return;

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;
    
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const swIdx = hMap['product']; 
    const inUseIdx = hMap['inuse'];

    if (swIdx === undefined || inUseIdx === undefined) {
      debugLogs.push("SW-List: Kolom Product/InUse tidak ditemukan.");
      return;
    }

    const swItems = softwareListStr.split(',').map(s => s.trim());
    debugLogs.push("Backend swItems: " + JSON.stringify(swItems));
    
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // Re-read data under lock to get up-to-date in-use values
      const currentData = sheet.getDataRange().getValues();
      swItems.forEach(swName => {
        if (!swName) return;
        let matched = false;
        for (let i = 1; i < currentData.length; i++) {
          const swInSheet = currentData[i][swIdx].toString().trim();
          // FIX: case-insensitive match to avoid silent InUse sync failures
          if (swInSheet.toLowerCase() === swName.toLowerCase()) {
            debugLogs.push(`MATCH SUCCESS: '${swName}' found at row ${i+1}`);
            let currentInUse = parseInt(currentData[i][inUseIdx]) || 0;
            
            // Secondary Quota Check
            const quotaIdx = headers.indexOf('quota') !== -1 ? headers.indexOf('quota') : -1;
            if (quotaIdx !== -1) {
              const quotaVal = currentData[i][quotaIdx];
              const quota = (quotaVal === "" || quotaVal === null) ? -1 : parseInt(quotaVal);
              if (quota !== -1 && currentInUse >= quota) {
                debugLogs.push(`Quota reached for ${swName}. Ignoring.`);
                matched = true;
                break; 
              }
            }

            sheet.getRange(i + 1, inUseIdx + 1).setValue(currentInUse + 1);
            matched = true;
            break;
          }
        }
        if (!matched) debugLogs.push(`MATCH FAILED: '${swName}' not found in SW-List`);
      });
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    debugLogs.push("Error claim: " + e.toString());
  }
}

/**
 * Gets list of computers currently in maintenance status
 */
function getMaintenanceList() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { success: false, message: 'Sheet Komputer tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const statusIdx = hMap['status'];
    const nameIdx = hMap['nama_komputer'];
    const userIdx = hMap['nama_pengguna'];
    const expDateIdx = hMap['expiration_date'];
    const notesIdx = hMap['notes'];
    const reqIdIdx = hMap['request_id'];
    const lastMaintIdx = hMap['last_maintenance_date'];
    const anydeskIdx = hMap['anydesk_id'];
    const adPassIdx = hMap['anydesk_password'];

    // --- Parse Maintenance_Log ---
    const logSheet = ss.getSheetByName('Maintenance_Log');
    const latestLogs = {};
    const recentLogs = [];
    if (logSheet) {
      const logData = logSheet.getDataRange().getValues();
      if (logData.length > 1) {
          const lHeaders = logData[0].map(h => h.toString().toLowerCase().trim());
          const lhMap = {};
          lHeaders.forEach((h, i) => lhMap[h] = i);
          
          const lCompIdx = lhMap['computer_name'];
          const lIssueIdx = lhMap['issues_found'];
          const lResIdx = lhMap['resolution'];
          const lTimeIdx = lhMap['timestamp'];
          const lTypeIdx = lhMap['maintenance_type'];
          const lStatusIdx = lhMap['status'];
          const lTaskIdx = lhMap['tasks_completed'];
          
          if (lCompIdx !== undefined && lIssueIdx !== undefined) {
             // 1. Get Latest Logs for Mapping
             for (let i = logData.length - 1; i > 0; i--) {
                const comp = (logData[i][lCompIdx] || "").toString().trim();
                if (comp && !latestLogs[comp]) {
                   latestLogs[comp] = {
                      issues: logData[i][lIssueIdx] || "",
                      notes: lResIdx !== undefined ? logData[i][lResIdx] : ""
                   };
                }
             }

             // 2. Get Last 20 logs for History Table
             const maxLogs = 20;
             const startIdx = Math.max(1, logData.length - maxLogs);
             for (let i = logData.length - 1; i >= startIdx; i--) {
                 recentLogs.push({
                     timestamp: lTimeIdx !== -1 ? logData[i][lTimeIdx] : "-",
                     unit: lCompIdx !== -1 ? logData[i][lCompIdx] : "-",
                     type: lTypeIdx !== -1 ? logData[i][lTypeIdx] : "-",
                     tasks: lTaskIdx !== -1 ? logData[i][lTaskIdx] : "-",
                     issues: lIssueIdx !== -1 ? logData[i][lIssueIdx] : "-",
                     resolution: lResIdx !== -1 ? logData[i][lResIdx] : "-",
                     status: lStatusIdx !== -1 ? logData[i][lStatusIdx] : "Selesai"
                 });
             }
          }
      }
    }

    const now = new Date();
    const results = [];

    // --- 1. Parse SW-List for Vendor Map ---
    const swSheet = ss.getSheetByName('SW-List');
    const vendorMap = {};
    if (swSheet) {
       const swData = swSheet.getDataRange().getValues();
       if (swData.length > 1) {
          const sHeaders = swData[0].map(h => h.toString().toLowerCase().trim());
          const prodIdx = sHeaders.indexOf('product');
          const vendIdx = sHeaders.indexOf('vendor');
          
          if (prodIdx !== -1 && vendIdx !== -1) {
             for (let j = 1; j < swData.length; j++) {
                const prod = (swData[j][prodIdx] || "").toString().trim();
                const vend = (swData[j][vendIdx] || "").toString().trim();
                if (prod) vendorMap[prod] = vend;
             }
          }
       }
    }

    // --- 2. Map Computer Occupancy for Cleanup Warnings ---
    const compOccupancyMap = {};
    for (let i = 1; i < data.length; i++) {
        const cName = (data[i][nameIdx] || "").toString().trim();
        const cStatus = (data[i][statusIdx] || "").toString().trim();
        const cUser = (data[i][userIdx] || "").toString().trim();
        const cReqId = (data[i][reqIdIdx] || "").toString().trim();
        if (cName) {
            compOccupancyMap[cName] = { 
                status: cStatus, 
                user: cUser, 
                requestId: cReqId,
                anydeskId: anydeskIdx !== -1 ? (data[i][anydeskIdx] || "-") : "-",
                anydeskPassword: adPassIdx !== -1 ? (data[i][adPassIdx] || "") : ""
            };
        }
    }

    // --- 3. Map Revoked Licenses & Data Cleanups (Response sheet) ---
    const revokedLicensesMap = {};
    const dataCleanupList = [];
    const respSheet = ss.getSheetByName('Response');
    if (respSheet) {
      const respData = respSheet.getDataRange().getValues();
      const rHeaders = respData[0].map(h => h.toString().toLowerCase().trim());
      const rhMap = {};
      rHeaders.forEach((h, i) => rhMap[h] = i);
      
      const rStatusIdx = rhMap['status'];
      const rNameIdx = rhMap['nama'];
      const rEmailIdx = rhMap['email address'];
      const rSwIdx = rhMap['software'];
      const rReqTypeIdx = rhMap['request_type'];
      const rExpDateIdx = rhMap['expiration_date'];
      const rReqIdIdx = rhMap['request_id'];
      const rCleanupIdx = rhMap['cleanup_date'];
      const rCompIdx = rhMap['assigned_computer'];

      for (let i = 1; i < respData.length; i++) {
         const status = (respData[i][rStatusIdx] || "").toString().trim().toLowerCase();
         const reqType = (respData[i][rReqTypeIdx] || "").toString().trim().toLowerCase();
         const reqId = (respData[i][rReqIdIdx] || "").toString().trim();
         const assignedComp = (respData[i][rCompIdx] || "").toString().trim();
         const cleanupVal = rCleanupIdx !== -1 ? respData[i][rCleanupIdx] : null;
         const cleanupDate = parseDateSheet(cleanupVal);
         
         // --- A. Handle Revoked Licenses ---
         if (status === 'revoked' && (reqType.includes('license') || reqType.includes('lisensi') || reqType.includes('cloud'))) {
            const swNameStr = (respData[i][rSwIdx] || "").toString().trim();
            const swArray = swNameStr.split(',');
            
            const validLicenses = [];
            for (let s = 0; s < swArray.length; s++) {
                const swName = swArray[s].trim();
                const vendor = vendorMap[swName] || "Unknown";
                if (vendor.toUpperCase() !== 'CSI' && vendor.toUpperCase() !== 'PTV') {
                    validLicenses.push({ name: swName, vendor: vendor });
                }
            }

            if (validLicenses.length > 0) {
                const expVal = respData[i][rExpDateIdx];
                const expDate = parseDateSheet(expVal);
                let daysAgo = 0;
                if (expDate) daysAgo = Math.floor((now - expDate) / (1000 * 60 * 60 * 24));

                if (reqId && reqId !== "N/A") {
                    revokedLicensesMap[reqId] = {
                        licenses: validLicenses,
                        userName: respData[i][rNameIdx] || "-",
                        userEmail: rEmailIdx !== undefined ? respData[i][rEmailIdx] || "-" : "-",
                        dateRef: expDate ? formatDateIndo(expDate) : "-",
                        daysAgo: daysAgo,
                        rowIndex: i + 1,
                        requestId: reqId
                    };
                } else {
                    validLicenses.forEach(lic => {
                        results.push({
                            type: 'License',
                            targetName: lic.name,
                            vendor: lic.vendor,
                            status: 'Revoked',
                            userName: respData[i][rNameIdx] || "-",
                            userEmail: rEmailIdx !== undefined ? respData[i][rEmailIdx] || "-" : "-",
                            lastUser: respData[i][rNameIdx] || "-",
                            dateRef: expDate ? formatDateIndo(expDate) : "-",
                            daysAgo: daysAgo,
                            notes: `Hapus user dari Dashboard Vendor (${lic.vendor})`,
                            requestId: "N/A",
                            rowIndex: i + 1
                        });
                    });
                }
            }
         }

         // --- B. Handle Data Cleanup (Milestone 20) ---
         if (cleanupDate && (status === 'revoked' || status === 'expired')) {
             const daysUntilCleanup = Math.ceil((cleanupDate - now) / (1000 * 60 * 60 * 24));
             
             // Show on dashboard if approaching (2 days) or overdue
             if (daysUntilCleanup <= 2) {
                 const occ = compOccupancyMap[assignedComp] || { status: 'Unknown', user: '-', requestId: '-' };
                 const isStillUsedByHim = occ.requestId === reqId;
                 const isUsedBySomeoneElse = occ.requestId && occ.requestId !== '-' && occ.requestId !== '' && occ.requestId !== reqId;
                 const isInMaintenance = (occ.status || "").toLowerCase().includes('maintenance') || (occ.status || "").toLowerCase().includes('repair');

                 let warningMsg = "";
                 if (isUsedBySomeoneElse) {
                     warningMsg = `Unit saat ini sedang digunakan oleh ${occ.currentUser || occ.user || 'User Lain'}`;
                 } else if (isInMaintenance) {
                     warningMsg = `Unit saat ini sedang dalam status ${occ.status}`;
                 }

                 const swName = rSwIdx !== -1 ? (respData[i][rSwIdx] || "").toString().trim() : "";
                 let displayTargetName = assignedComp;
                 if (!displayTargetName || displayTargetName === "-" || displayTargetName.toLowerCase() === "tanpa unit") {
                     displayTargetName = swName || "Tanpa Unit";
                 }

                 dataCleanupList.push({
                     type: 'Cleanup',
                     targetName: displayTargetName,
                     status: daysUntilCleanup < 0 ? 'OVERDUE' : 'DUE SOON',
                     userName: respData[i][rNameIdx] || "-",
                     userEmail: rEmailIdx !== undefined ? respData[i][rEmailIdx] || "-" : "-",
                     dateRef: formatDateIndo(cleanupDate),
                     daysAgo: Math.abs(daysUntilCleanup),
                     isOverdue: daysUntilCleanup < 0,
                     requestId: reqId,
                     rowIndex: i + 1,
                     currentOccupancy: {
                         status: occ.status,
                         currentUser: occ.user,
                         isBlocked: isUsedBySomeoneElse || isInMaintenance,
                         warning: warningMsg
                     },
                     notes: `Pembersihan Profil Windows & Data User (Grace Period Habis)`,
                     anydeskId: occ.anydeskId || '-',
                     anydeskPassword: occ.anydeskPassword || ''
                 });
             }
         }
      }
    }

    // --- 4. PC MAINTENANCE & Unified Merging (Komputer sheet) ---
    for (let i = 1; i < data.length; i++) {
      const status = (data[i][statusIdx] || "").toString().trim().toLowerCase();
      if (status === 'in maintenance' || status === 'pending repair') {
        const expVal = data[i][expDateIdx];
        const expDate = parseDateSheet(expVal);
        const lastMaintVal = lastMaintIdx !== -1 ? data[i][lastMaintIdx] : null;
        
        let daysAgo = 0;
        if (expDate) {
           daysAgo = Math.floor((now - expDate) / (1000 * 60 * 60 * 24));
        }

        const targetName = data[i][nameIdx] || "Unknown";
        let fallBackNotes = data[i][notesIdx] || "Maintenance Required";
        const reqId = reqIdIdx !== -1 ? (data[i][reqIdIdx] || "").toString().trim() : "N/A";

        // NOTE: We no longer pull latestLogs here to avoid "infecting" 
        // new maintenance sessions with old issues.
        // Status escalation is based on CURRENT notes in the Komputer sheet.

        let derivedStatus = (data[i][statusIdx] || "In Maintenance");
        // Escalate to Pending Repair if issues are found in notes/logs
        if (derivedStatus === "In Maintenance" && (fallBackNotes.indexOf("[ISSUE]") !== -1 || fallBackNotes.indexOf("[MANUAL]") !== -1)) {
            derivedStatus = "Pending Repair";
        }

        const pcObject = {
          type: 'PC',
          targetName: targetName,
          status: derivedStatus,
          lastUser: data[i][userIdx] || "-",
          dateRef: expDate ? formatDateIndo(expDate) : "-",
          daysAgo: daysAgo,
          lastMaintenance: lastMaintVal ? formatDateIndo(parseDateSheet(lastMaintVal)) : "-",
          notes: fallBackNotes,
          requestId: reqId || "N/A",
          shouldDeleteUser: daysAgo >= 60,
          anydeskId: anydeskIdx !== -1 ? (data[i][anydeskIdx] || "-") : "-",
          anydeskPassword: adPassIdx !== -1 ? (data[i][adPassIdx] || "") : ""
        };

        // --- UNIFY WITH LICENSE IF FOUND ---
        if (reqId && revokedLicensesMap[reqId]) {
            const licenseData = revokedLicensesMap[reqId];
            pcObject.pendingLicenseCleanup = true;
            pcObject.pendingLicenses = licenseData.licenses;
            pcObject.licenseUserName = licenseData.userName;
            pcObject.licenseUserEmail = licenseData.userEmail;
            
            // Delete from map so we don't render it again as standalone
            delete revokedLicensesMap[reqId];
        }

        results.push(pcObject);
      }
    }

    // --- 5. Push Data Cleanups ---
    dataCleanupList.forEach(task => results.push(task));

    // --- 6. Push Remaining Standalone Licenses ---
    for (const reqId in revokedLicensesMap) {
        const licenseData = revokedLicensesMap[reqId];
        licenseData.licenses.forEach(lic => {
            results.push({
                type: 'License',
                targetName: lic.name,
                vendor: lic.vendor,
                status: 'Revoked',
                userName: licenseData.userName,
                userEmail: licenseData.userEmail,
                lastUser: licenseData.userName,
                dateRef: licenseData.dateRef,
                daysAgo: licenseData.daysAgo,
                notes: `Hapus user dari Dashboard Vendor (${lic.vendor})`,
                requestId: reqId,
                rowIndex: licenseData.rowIndex
            });
        });
    }

    return { success: true, data: results, logs: recentLogs };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Fetches all active users for a specific software and formats them as allow=username@hostname
 */
function getActiveSoftwareUsers(softwareName) {
  try {
    if (!softwareName) return { success: false, message: 'Software name is required' };
    
    // 1. Get Dosen Allowlist from Config
    const dosenRulesRaw = getConfig('DOSEN_ALLOWLIST_RULES', '');
    let allowlistParts = [];
    if (dosenRulesRaw) {
       // Support comma, semicolon, and newline separated rules
       const rules = dosenRulesRaw.split(/[\n,;]+/).map(r => r.trim()).filter(r => r.length > 0);
       allowlistParts.push(...rules);
    }
    
    // 2. Fetch Active Users from Response Sheet
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (sheet) {
        const data = sheet.getDataRange().getValues();
        if (data.length > 1) {
            const headers = data[0].map(h => h.toString().toLowerCase().trim());
            const hMap = {};
            headers.forEach((h, i) => hMap[h] = i);
            
            const statusIdx = hMap['status'];
            const compHostIdx = hMap['computer hostname'] || hMap['computer_hostname'];
            const compUserIdx = hMap['computer username'] || hMap['computer_username'];
            const reqTypeIdx = hMap['request_type'] || hMap['request type'];
            const joinIdx = hMap['join'];
            
            if (statusIdx !== undefined && reqTypeIdx !== undefined) {
                for (let i = 1; i < data.length; i++) {
                    const status = (data[i][statusIdx] || "").toString().trim().toLowerCase();
                    const reqType = (data[i][reqTypeIdx] || "").toString().trim().toLowerCase();
                    
                    // Filter Murni: Hanya 'Granted' dan 'Akses Lisensi Server' (Global)
                    if (status === 'granted' && reqType === 'akses lisensi server') {
                        let allowEntry = "";
                        
                        // PRIORITAS 1: Gunakan kolom JOIN (Kolom S)
                        if (joinIdx !== undefined && data[i][joinIdx]) {
                            let joinVal = data[i][joinIdx].toString().trim();
                            if (joinVal) {
                                allowEntry = joinVal.toLowerCase().startsWith('allow=') ? joinVal : "allow=" + joinVal;
                            }
                        } 
                        
                        // PRIORITAS 2: Build manual jika JOIN kosong
                        if (!allowEntry) {
                            const hostname = (compHostIdx !== undefined && data[i][compHostIdx]) ? data[i][compHostIdx].toString().trim() : "";
                            const username = (compUserIdx !== undefined && data[i][compUserIdx]) ? data[i][compUserIdx].toString().trim() : "";
                            if (username && hostname) {
                                allowEntry = `allow=${username}@${hostname}`;
                            }
                        }

                        if (allowEntry) {
                            allowlistParts.push(allowEntry);
                        }
                    }
                }
            }
            
            allowlistParts = [...new Set(allowlistParts)];
            return { success: true, allowlist: allowlistParts.join('\n') };
        }
    }
    
    // 3. Combine and return (remove duplicates)
    allowlistParts = [...new Set(allowlistParts)];
    return { success: true, allowlist: allowlistParts.join('\n') };
    
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Completes maintenance tasks and makes PC available again
 */
function completeMaintenance(computerName, extraData = {}) {
  var dLogs = [];
  try {
    dLogs.push("--- start completeMaintenance ---");
    dLogs.push("computerName: " + computerName);
    dLogs.push("extraData: " + JSON.stringify(extraData));

    const ss = getSS();
    
    // PERF: Preload both Response and Komputer sheets to minimize I/O overhead
    const respSheet = ss.getSheetByName('Response');
    const rData = respSheet ? respSheet.getDataRange().getValues() : null;
    
    const kompSheet = ss.getSheetByName('Komputer');
    const kData = kompSheet ? kompSheet.getDataRange().getValues() : null;

    const preloadedContext = {
      respSheet: respSheet,
      rData: rData,
      kompSheet: kompSheet,
      kData: kData
    };

    // --- CASE A: Data Cleanup Task (Milestone 20) ---
    if (extraData.taskType === 'Cleanup' && extraData.requestId) {
        dLogs.push("Processing standalone Data Cleanup for: " + extraData.requestId);
        if (respSheet && rData) {
            const rHeaders = rData[0].map(h => h.toString().toLowerCase().trim());
            const ridIdx = rHeaders.indexOf('request_id');
            const clnIdx = rHeaders.indexOf('cleanup_date');
            const rNameIdx = rHeaders.indexOf('nama');
            const rEmailIdx = rHeaders.indexOf('email address');

            if (ridIdx !== -1 && clnIdx !== -1) {
                for (let r = 1; r < rData.length; r++) {
                    if (rData[r][ridIdx].toString().trim() === extraData.requestId.trim()) {
                        const targetRow = r + 1;
                        dLogs.push("Found match in Response sheet at row " + targetRow);
                        
                        // 1. Clear Cleanup_Date
                        respSheet.getRange(targetRow, clnIdx + 1).clearContent();
                        
                        // 2. Build details for logging without re-reading sheet
                        const userEmail = rEmailIdx !== -1 ? rData[r][rEmailIdx].toString().trim() : "";
                        const userName = rNameIdx !== -1 ? rData[r][rNameIdx].toString().trim() : "User";
                        
                        // 3. Log Activity
                        logMaintenanceActivity(computerName, 'Cleanup', extraData.requestId, extraData, preloadedContext, {
                          userName: userName,
                          userEmail: userEmail,
                          requestType: "Cleanup"
                        });
                        
                        // 4. Send Email (Event 2: Data Deleted)
                        if (userEmail && userEmail.includes('@')) {
                            const subject = "[PEMBERITAHUAN] Penghapusan Permanen Profil Windows & Data Komputer Selesai";
                            const quizLink = `https://dtslftugm.github.io/komputasi/quisioner?reqid=${extraData.requestId}`;
                            
                            let body = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">`;
                            body += `<p>Yth. <b>${userName}</b>,</p>`;
                            body += `<p>Menginformasikan bahwa proses penghapusan profil Windows dan data penelitian Anda pada komputer lab (<b>${computerName}</b>) telah selesai dilakukan oleh Admin.</p>`;
                            body += `<p><b>Seluruh profil dan data Anda kini telah dihapus secara permanen</b> sesuai dengan kebijakan retensi data laboratorium.</p>`;
                            body += `<br>`;
                            body += `<p>Mohon kesediaannya untuk memberikan evaluasi atas layanan kami melalui tautan quisioner berikut:</p>`;
                            body += `<h3><a href="${quizLink}" style="color: #0056b3; text-decoration: none;">📋 Isi Quisioner Layanan</a></h3>`;
                            body += `<hr style="border: 1px solid #eee; margin: 20px 0;">`;
                            body += `<p style="font-size: 12px; color: #666;">Pesan otomatis Sistem Layanan Komputasi DTSL.</p>`;
                            body += `</div>`;
                            
                            GmailApp.sendEmail(userEmail, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi DTSL" });
                        }
                        
                        return { success: true, message: `Cleanup data untuk ${extraData.requestId} selesai.`, dLogs: dLogs };
                    }
                }
            }
        }
    }

    if (!kompSheet || !kData) return { success: false, message: 'Sheet Komputer tidak ditemukan' };
    
    const headers = kData[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const nameIdx = hMap['nama_komputer'];
    const statusIdx = hMap['status'];
    const userIdx = hMap['nama_pengguna'];
    const emailIdx = hMap['user_email'];
    const reqIdIdx = hMap['request_id'];
    const expDateIdx = hMap['expiration_date'];
    const notesIdx = hMap['notes'];
    const anydeskPwdIdx = hMap['anydesk_password'];

    for (let i = 1; i < kData.length; i++) {
        if (kData[i][nameIdx].toString().trim() === computerName.trim()) {
            const row = i + 1;
            dLogs.push("MATCH FOUND at row " + row);

            if (statusIdx !== -1) kompSheet.getRange(row, statusIdx + 1).setValue('Available');
            if (notesIdx !== -1) kompSheet.getRange(row, notesIdx + 1).clearContent();
            
            // Record Last Maintenance Date
            const lastMaintIdx = hMap['last_maintenance_date'];
            if (lastMaintIdx !== -1) {
              const nowFormatted = formatDateIndo(new Date());
              dLogs.push("Setting last_maintenance_date to " + nowFormatted);
              kompSheet.getRange(row, lastMaintIdx + 1).setValue(nowFormatted);
            }
            
            // Save Request ID before clearing to allow dual-action atomic processing
            const savedReqId = reqIdIdx !== -1 ? (kData[i][reqIdIdx] || "").toString().trim() : "";
            const savedUserEmail = emailIdx !== -1 ? (kData[i][emailIdx] || "").toString().trim() : "";
            const savedUserName = userIdx !== -1 ? (kData[i][userIdx] || "").toString().trim() : "Pengguna";
            dLogs.push("savedReqId from Komputer sheet: " + savedReqId);

            // Lookup full details from Response to avoid re-reading inside logMaintenanceActivity
            let logCtx = { userName: savedUserName, userEmail: savedUserEmail, userNim: "", userProdi: "", userKeperluan: "", softwareName: "", requestType: "" };
            if (rData && savedReqId && savedReqId !== "N/A") {
              const rHeaders = rData[0].map(h => h.toString().toLowerCase().trim());
              const rRidIdx = rHeaders.indexOf('request_id');
              if (rRidIdx !== -1) {
                const nameIdxR = rHeaders.indexOf('nama');
                const nimIdxR = rHeaders.indexOf('nim');
                const prodiIdxR = rHeaders.indexOf('prodi');
                const swIdxR = rHeaders.indexOf('software');
                const kepIdxR = rHeaders.indexOf('keperluan penggunaan');
                const emailUgmRIdx = rHeaders.indexOf('email ugm');
                const emailAddrRIdx = rHeaders.indexOf('email address');
                const reqTypeRIdx = rHeaders.indexOf('request_type');
                
                for (let r = 1; r < rData.length; r++) {
                  if (rData[r][rRidIdx].toString().trim() === savedReqId) {
                    logCtx.userName = nameIdxR !== -1 ? rData[r][nameIdxR].toString().trim() : savedUserName;
                    logCtx.userNim = nimIdxR !== -1 ? rData[r][nimIdxR].toString().trim() : "";
                    logCtx.userProdi = prodiIdxR !== -1 ? rData[r][prodiIdxR].toString().trim() : "";
                    logCtx.softwareName = swIdxR !== -1 ? rData[r][swIdxR].toString().trim() : "";
                    logCtx.userKeperluan = kepIdxR !== -1 ? rData[r][kepIdxR].toString().trim() : "";
                    logCtx.requestType = reqTypeRIdx !== -1 ? rData[r][reqTypeRIdx].toString().trim() : "";
                    
                    let emails = [];
                    if (emailAddrRIdx !== -1 && rData[r][emailAddrRIdx].toString().includes('@')) emails.push(rData[r][emailAddrRIdx].toString().trim());
                    if (emailUgmRIdx !== -1 && rData[r][emailUgmRIdx].toString().includes('@')) emails.push(rData[r][emailUgmRIdx].toString().trim());
                    logCtx.userEmail = [...new Set(emails)].join(', ') || savedUserEmail;
                    break;
                  }
                }
              }
            }

            // NEW: Log to Maintenance_Log sheet passing the preloaded data and context
            logMaintenanceActivity(computerName, extraData.mType || 'Rutin', savedReqId || 'N/A', extraData, preloadedContext, logCtx);

            // ALUR BARU: Check if this is an H+60 Data Retention task before clearing data
            let isPastRetention = false;
            let daysAgo = 0;
            const expVal = expDateIdx !== -1 ? kData[i][expDateIdx] : null;
            const expDate = parseDateSheet(expVal);
            if (expDate) {
               const gracePeriod = parseInt(getConfig('Grace_Period', '60')) || 60;
               daysAgo = Math.floor((new Date() - expDate) / (1000 * 60 * 60 * 24));
               if (daysAgo >= gracePeriod) isPastRetention = true;
            }
            
            // Send Event 2 Email if it's past retention
            if (isPastRetention && logCtx.userEmail && logCtx.userEmail.includes('@')) {
                try {
                    const subject = "[PEMBERITAHUAN] Penghapusan Permanen Profil Windows & Data Komputer Selesai";
                    const quizLink = `https://dtslftugm.github.io/komputasi/quisioner?reqid=${savedReqId !== "N/A" ? savedReqId : ""}`;
                    
                    let body = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">`;
                    body += `<p>Yth. <b>${logCtx.userName}</b>,</p>`;
                    body += `<p>Menginformasikan bahwa masa retensi data (${daysAgo} hari) paska pencabutan akses pada komputer lab (<b>${computerName}</b>) telah berakhir.</p>`;
                    body += `<p>Sesuai dengan ketentuan layanan, <b>seluruh profil Windows dan data Anda di dalam komputer tersebut kini telah berhasil dihapus secara permanen</b> oleh Admin.</p>`;
                    body += `<br>`;
                    body += `<p><b>Mengingat penggunaan layanan komputasi Anda telah usai sepenuhnya, mohon kesediaannya untuk memberikan evaluasi dan feedback</b> atas layanan kami melalui tautan quisioner berikut:</p>`;
                    body += `<h3><a href="${quizLink}" style="color: #0056b3; text-decoration: none;">📋 Isi Quisioner Layanan</a></h3>`;
                    body += `<br>`;
                    body += `<p>Bila di kemudian hari Anda membutuhkan akses komputasi kembali, silakan ajukan permohonan melalui <a href="https://ugm.id/komputasidtsl" style="color: #0056b3; text-decoration: none;">ugm.id/komputasidtsl</a>.</p>`;
                    body += `<hr style="border: 1px solid #eee; margin: 20px 0;">`;
                    body += `<p style="font-size: 12px; color: #666;">Pesan ini dihasilkan secara otomatis oleh Sistem Layanan Komputasi DTSL. Harap tidak membalas email ini secara langsung.</p>`;
                    body += `</div>`;
                    
                    GmailApp.sendEmail(logCtx.userEmail, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi DTSL" });
                    dLogs.push("Sent H+60 Data Destruction email to " + logCtx.userEmail);
                } catch(e) {
                    dLogs.push("Failed to send H+60 email: " + e.toString());
                    console.error("Failed to send H+60 email: " + e.toString());
                }
            }

            // NOW we clear the user data
            if (userIdx !== -1) kompSheet.getRange(row, userIdx + 1).clearContent();
            if (emailIdx !== -1) kompSheet.getRange(row, emailIdx + 1).clearContent();
            if (reqIdIdx !== -1) kompSheet.getRange(row, reqIdIdx + 1).clearContent();
            if (expDateIdx !== -1) kompSheet.getRange(row, expDateIdx + 1).clearContent();
            if (anydeskPwdIdx !== -1) kompSheet.getRange(row, anydeskPwdIdx + 1).clearContent();
            
            // Atomic License Cleanup if marked by frontend
            if (extraData.hasLicenseCleanup && savedReqId && savedReqId !== "N/A") {
                dLogs.push("Triggering Atomic License Cleanup for " + savedReqId);
                const licenseResult = completeLicenseCleanup(savedReqId, -1, true, preloadedContext);
                if (licenseResult.dLogs) dLogs = dLogs.concat(licenseResult.dLogs);
                if (!licenseResult.success) {
                    dLogs.push("License Cleanup FAILED: " + licenseResult.message);
                } else {
                    dLogs.push("License Cleanup SUCCESS");
                }
            }
            
            return { success: true, message: `Komputer ${computerName} kini Available.`, dLogs: dLogs };
        }
    }
    dLogs.push("FAILURE: Computer " + computerName + " not found.");
    return { success: false, message: 'Komputer tidak ditemukan', dLogs: dLogs };
  } catch (e) {
    dLogs.push("EXCEPTION: " + e.toString());
    return { success: false, message: e.toString(), dLogs: dLogs };
  }
}

function apiGetAllComputerNames() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { success: false, message: 'Sheet Komputer tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const nameIdx = headers.indexOf('nama_komputer');
    const statusIdx = headers.indexOf('status');
    
    const results = [];
    for (let i = 1; i < data.length; i++) {
      results.push({
        name: data[i][nameIdx] || "Unknown",
        status: data[i][statusIdx] || "Unknown"
      });
    }
    return { success: true, data: results };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function apiSetManualMaintenance(params) {
  const computerName = params.computerName;
  const issue = params.issue || "Manual Entry";
  
  if (!computerName) return { success: false, message: 'Pilih dahulu nama komputer' };
  
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    if (!sheet) return { success: false, message: 'Sheet Komputer tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const nameIdx = headers.indexOf('nama_komputer');
    const statusIdx = headers.indexOf('status');
    const notesIdx = headers.indexOf('notes');
    
    for (let i = 1; i < data.length; i++) {
        if (data[i][nameIdx].toString().trim() === computerName.trim()) {
            const row = i + 1;
            // Set status to Pending Repair if there's an issue, otherwise In Maintenance
            const newStatus = issue ? 'Pending Repair' : 'In Maintenance';
            if (statusIdx !== -1) sheet.getRange(row, statusIdx + 1).setValue(newStatus);
            // Add issue to notes
            if (notesIdx !== -1) sheet.getRange(row, notesIdx + 1).setValue("[MANUAL] " + issue);

            // Log the manual entry
            logMaintenanceActivity(computerName, 'Manual Issue', 'N/A', {
              issues: issue,
              status: issue ? 'Pending Repair' : 'In Maintenance',
              notes: `Melaporkan kendala unit secara manual: "${issue}".`
            });
            
            return { success: true, message: `Komputer ${computerName} berhasil masuk antrean maintenance.` };
        }
    }
    return { success: false, message: 'Komputer tidak ditemukan' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Log activity to Maintenance_Log sheet
 * Header: Timestamp, Computer_Name, Maintenance_Type, Tasks_Completed, Storage_Status, Issues_Found, Resolution, Status, Notes
 */
function logMaintenanceActivity(computerName, type, requestId, data = {}, preloadedContext = null, logCtx = null) {
  try {
    const ss = getSS();
    let logSheet = ss.getSheetByName('Maintenance_Log');
    
    // Fallback headers
    const headers = ["Timestamp", "Computer_Name", "Maintenance_Type", "Tasks_Completed", "Storage_Status", "Issues_Found", "Resolution", "Status", "Notes"];
    
    if (!logSheet) {
      logSheet = ss.insertSheet('Maintenance_Log');
      logSheet.appendRow(headers);
      logSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#f3f3f3');
    }

    const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
    
    // 1. Lookup computer occupant details in background if requestId is not available
    let compReqId = "";
    let compUser = "";
    let compEmail = "";
    
    let userName = "";
    let userNim = "";
    let userProdi = "";
    let userKeperluan = "";
    let softwareName = "";
    let userEmail = "";
    let requestType = "";

    if (logCtx) {
      userName = logCtx.userName || "";
      userNim = logCtx.userNim || "";
      userProdi = logCtx.userProdi || "";
      userKeperluan = logCtx.userKeperluan || "";
      softwareName = logCtx.softwareName || "";
      userEmail = logCtx.userEmail || "";
      requestType = logCtx.requestType || "";
      compUser = logCtx.userName || "";
      compEmail = logCtx.userEmail || "";
    } else {
      if (computerName) {
        const compSheet = preloadedContext && preloadedContext.kompSheet ? preloadedContext.kompSheet : ss.getSheetByName('Komputer');
        if (compSheet) {
          const cData = preloadedContext && preloadedContext.kData ? preloadedContext.kData : compSheet.getDataRange().getValues();
          const cHeaders = cData[0].map(h => h.toString().toLowerCase().trim());
          const findCompCol = (nm) => {
            const cleanNm = nm.toLowerCase().trim();
            return cHeaders.indexOf(cleanNm);
          };
          
          const cNameIdx = findCompCol('nama_komputer');
          const cUserIdx = findCompCol('nama_pengguna');
          const cEmailIdx = findCompCol('user_email');
          const cReqIdIdx = findCompCol('request_id');
          if (cNameIdx !== -1) {
            for (let c = 1; c < cData.length; c++) {
              if (cData[c][cNameIdx].toString().trim() === computerName.toString().trim()) {
                compUser = cUserIdx !== -1 ? cData[c][cUserIdx].toString().trim() : "";
                compEmail = cEmailIdx !== -1 ? cData[c][cEmailIdx].toString().trim() : "";
                compReqId = cReqIdIdx !== -1 ? cData[c][cReqIdIdx].toString().trim() : "";
                break;
              }
            }
          }
        }
      }

      // 2. Lookup user details in Response sheet using resolved requestId
      const resolvedReqId = (requestId && requestId !== 'N/A') ? requestId : compReqId;
      if (resolvedReqId && resolvedReqId !== 'N/A') {
        const respSheet = preloadedContext && preloadedContext.respSheet ? preloadedContext.respSheet : ss.getSheetByName('Response');
        if (respSheet) {
          const rData = preloadedContext && preloadedContext.rData ? preloadedContext.rData : respSheet.getDataRange().getValues();
          const rHeaders = rData[0].map(h => h.toString().toLowerCase().trim());
          const findCol = (nm) => {
            const cleanNm = nm.toLowerCase().trim();
            return rHeaders.indexOf(cleanNm);
          };
          
          const ridIdx = findCol('request_id');
          const nameIdx = findCol('nama');
          const nimIdx = findCol('nim');
          const prodiIdx = findCol('prodi');
          const swIdx = findCol('software');
          const kepIdx = findCol('keperluan penggunaan');
          const emailUgmIdx = findCol('email ugm');
          const emailAddrIdx = findCol('email address');
          const reqTypeIdx = findCol('request_type');
          
          if (ridIdx !== -1) {
            const safeReqId = resolvedReqId.toString().trim();
            for (let r = 1; r < rData.length; r++) {
              if (rData[r][ridIdx].toString().trim() === safeReqId) {
                userName = nameIdx !== -1 ? rData[r][nameIdx].toString().trim() : "";
                userNim = nimIdx !== -1 ? rData[r][nimIdx].toString().trim() : "";
                userProdi = prodiIdx !== -1 ? rData[r][prodiIdx].toString().trim() : "";
                userKeperluan = kepIdx !== -1 ? rData[r][kepIdx].toString().trim() : "";
                softwareName = swIdx !== -1 ? rData[r][swIdx].toString().trim() : "";
                requestType = reqTypeIdx !== -1 ? rData[r][reqTypeIdx].toString().trim() : "";
                
                let emails = [];
                if (emailAddrIdx !== -1 && rData[r][emailAddrIdx].toString().includes('@')) emails.push(rData[r][emailAddrIdx].toString().trim());
                if (emailUgmIdx !== -1 && rData[r][emailUgmIdx].toString().includes('@')) emails.push(rData[r][emailUgmIdx].toString().trim());
                userEmail = [...new Set(emails)].join(', ');
                break;
              }
            }
          }
        }
      }
    }

    // 3. Determine vendor name dynamically for licenses
    let vendorName = "Vendor";
    const swLower = (softwareName || computerName || "").toLowerCase();
    if (swLower.indexOf('midas') !== -1) {
      vendorName = "Midas";
    } else if (swLower.indexOf('bentley') !== -1 || swLower.indexOf('plaxis') !== -1) {
      vendorName = "Bentley";
    } else if (swLower.indexOf('geoslope') !== -1 || swLower.indexOf('geostudio') !== -1) {
      vendorName = "Geoslope";
    } else if (swLower.indexOf('rocscience') !== -1) {
      vendorName = "Rocscience";
    } else if (swLower.indexOf('fine') !== -1 || swLower.indexOf('geo5') !== -1) {
      vendorName = "Fine";
    } else {
      const words = (softwareName || computerName || "Software").split(' ');
      vendorName = words[0];
    }

    // --- TRY GEMINI AI OPTIONALLY FIRST ---
    let tasksText = "";
    let notesText = "";
    let geminiSuccess = false;
    const useGemini = data && (data.useGeminiLog === true || data.useGeminiLog === "true");
    const apiKey = useGemini ? getConfig('GEMINI_API_KEY') : null;
    if (apiKey) {
      const prompt = `
        Anda adalah asisten admin Laboratorium Komputasi. Tugas Anda adalah menyusun teks log pemeliharaan yang ramah, informatif, dan sangat humanis (tidak kaku/robotik) dalam bahasa Indonesia untuk dicatat ke database Google Sheets.
        
        KATEGORI PEMELIHARAAN: "${type || "Rutin"}"
        UNIT/SOFTWARE: "${computerName || "-"}"
        NAMA PENGGUNA: "${userName || compUser || "-"}"
        NIM: "${userNim || "-"}"
        PRODI: "${userProdi || "-"}"
        KEPERLUAN: "${userKeperluan || "-"}"
        EMAIL PENGGUNA: "${userEmail || compEmail || "-"}"
        VENDOR SOFTWARE: "${vendorName}"
        
        CHECKLIST TUGAS YANG DILAKUKAN:
        - Periksa Storage: ${data.checkStorage ? "YA" : "TIDAK"}
        - Bersihkan File Sampah: ${data.checkJunk ? "YA" : "TIDAK"}
        - Cek AnyDesk/Email: ${data.checkAnydesk ? "YA" : "TIDAK"}
        
        KETERANGAN TAMBAHAN:
        - Sisa Storage: "${data.storage || "-"}"
        - Kendala Dilaporkan: "${data.issues || "-"}"
        - Tindakan/Resolusi: "${data.resolution || "-"}"
        - Tugas Kustom: "${data.customTask || "-"}"
        
        ATURAN PENULISAN:
        1. "tasks_completed": Tuliskan daftar tugas yang selesai dilakukan dalam satu kalimat mengalir (gabungkan dengan koma, awali dengan huruf kapital).
           - Contoh format Lisensi: "Penghapusan akun dengan email [email] dari dashboard [Vendor], melakukan update jumlah InUse pada sheet SW-List, pengiriman email notifikasi kepada pengguna."
           - Contoh format Cleanup: "Penghapusan profil Windows lama dari unit, pembersihan file sisa & folder data pengguna, pengiriman email notifikasi pembersihan kepada pengguna."
           - Contoh format PC/Rutin/Repair: "Pengecekan sisa kapasitas penyimpanan (storage), pembersihan temporary files & sampah sistem, verifikasi status koneksi AnyDesk."
        2. "notes": Buat catatan naratif yang merangkum keseluruhan kegiatan secara humanis.
           - Contoh format Lisensi: "Pencabutan akses [Software] untuk pengguna [Keperluan] atas nama [Nama], dari prodi [Prodi]."
           - Contoh format Cleanup: "Pembersihan profil Windows lama dan sisa file penelitian untuk pengguna [Keperluan] atas nama [Nama], dari prodi [Prodi] di unit PC [Hostname]."
           - Contoh format PC Rutin: "Pemeliharaan [Kategori] unit komputer PC [Hostname]. Sisa storage tercatat [Storage], tindakan pemeliharaan: [Resolusi]."
        
        Kembalikan output HANYA dalam format JSON valid berikut tanpa markdown/penjelasan tambahan:
        {
          "tasks_completed": "Daftar tugas yang telah selesai",
          "notes": "Catatan naratif aktivitas"
        }
      `;
      
      const geminiResult = callGeminiTextOnly(apiKey, prompt);
      if (geminiResult && geminiResult.tasks_completed && geminiResult.notes) {
        tasksText = geminiResult.tasks_completed;
        notesText = geminiResult.notes;
        geminiSuccess = true;
      }
    }

    // --- FALLBACK TO LOCAL RULE-BASED GENERATOR IF GEMINI FAILS/NOT INSTANTIATED ---
    if (!geminiSuccess) {
      // 4. Format Tasks_Completed (Column 4)
      const tasks = [];
      const cleanType = (type || '').toLowerCase();
      
      if (cleanType === 'cleanup' || cleanType.includes('retensi')) {
        if (data.checkStorage) tasks.push("Penghapusan profil Windows lama dari unit");
        if (data.checkJunk) tasks.push("pembersihan file sisa & folder data pengguna");
        if (data.checkAnydesk) tasks.push("pengiriman email notifikasi pembersihan kepada pengguna");
      } else if (cleanType === 'license' || cleanType.includes('pencabutan') || cleanType.includes('cleanup license') || cleanType.includes('license cleanup')) {
        const emailStr = userEmail || compEmail || "email pengguna";
        tasks.push(`Penghapusan akun dengan email ${emailStr} dari dashboard ${vendorName}`);
        tasks.push("melakukan update jumlah InUse pada sheet SW-List");
        tasks.push("pengiriman email notifikasi kepada pengguna");
      } else {
        if (data.checkStorage) tasks.push("Pengecekan sisa kapasitas penyimpanan (storage)");
        if (data.checkJunk) tasks.push("pembersihan temporary files & sampah sistem");
        if (data.checkAnydesk) tasks.push("verifikasi status koneksi AnyDesk");
      }

      if (data.customTask && !cleanType.includes('license') && !cleanType.includes('pencabutan')) {
        tasks.push(data.customTask);
      }
      tasksText = tasks.length > 0 ? tasks.join(", ") : "-";

      // 5. Format Notes (Column 9)
      let noteText = data.notes || "";
      const isRigidNote = !noteText || noteText === "-" || noteText === "Otomatis via Dashboard Admin" || noteText === "Dilaporkan secara manual";
      
      if (isRigidNote) {
        const actionUser = userName || compUser || "";
        const userStr = actionUser ? `untuk pengguna ${actionUser}` : "";
        
        if (cleanType === 'cleanup' || cleanType.includes('retensi')) {
          const kepStr = userKeperluan || "Penelitian / Tugas Akhir";
          const prodiStr = userProdi ? `, dari prodi ${userProdi}` : "";
          noteText = `Pembersihan profil Windows lama dan sisa file penelitian untuk pengguna ${kepStr} atas nama ${actionUser}${prodiStr} di unit PC ${computerName}.`;
        } else if (cleanType === 'license' || cleanType.includes('cleanup license') || cleanType.includes('license cleanup')) {
          const swStr = softwareName || computerName || "Lisensi";
          const kepStr = userKeperluan || "Penelitian";
          const prodiStr = userProdi ? `, dari prodi ${userProdi}` : "";
          noteText = `Pencabutan akses ${swStr} untuk pengguna ${kepStr} atas nama ${actionUser}${prodiStr}.`;
        } else {
          let details = [];
          if (data.storage) details.push(`Sisa storage tercatat ${data.storage}`);
          if (data.resolution) {
            details.push(`tindakan pemeliharaan: ${data.resolution}`);
          } else {
            details.push(`kondisi unit optimal dan siap digunakan`);
          }
          if (data.issues) {
            details.push(`kendala awal: ${data.issues}`);
          }
          const typeStr = type || "Rutin";
          noteText = `Pemeliharaan ${typeStr.toLowerCase()} unit komputer PC ${computerName}. ${details.join(", ")}.`;
        }
      }
      notesText = noteText;
    }

    const row = [
      timestamp,
      computerName,
      type || 'Rutin',
      tasksText,
      data.storage || "-",
      data.issues || "-",
      data.resolution || "-",
      data.status || "Available",
      notesText
    ];

    logSheet.appendRow(row);
  } catch (e) {
    console.error("Error logging maintenance:", e);
  }
}

/**
 * Call Gemini 1.5 Flash text-only endpoint for log copywriting
 */
function callGeminiTextOnly(apiKey, prompt) {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`;
    const payload = {
      contents: [{
        parts: [
          { text: prompt }
        ]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1024
      }
    };

    const options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
      timeout: 5000
    };

    const response = UrlFetchApp.fetch(url, options);
    const resText = response.getContentText();
    
    if (response.getResponseCode() !== 200) {
      console.warn("Gemini Text-Only Error (" + response.getResponseCode() + "): " + resText);
      return null;
    }

    const resJson = JSON.parse(resText);
    const candidate = resJson.candidates[0];
    let resultText = candidate.content.parts[0].text;
    
    // Parse JSON from text
    const firstBracket = resultText.indexOf('{');
    let lastBracket = resultText.lastIndexOf('}');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      const jsonString = resultText.substring(firstBracket, lastBracket + 1);
      return JSON.parse(jsonString);
    }
    return JSON.parse(resultText);
  } catch (e) {
    console.error("callGeminiTextOnly failed:", e);
    return null;
  }
}

/**
 * Mendapatkan semua agenda mendatang
 */
function getAgendas() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Agenda');
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return [];

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => { if (h) hMap[h] = i; });

    const agendas = [];
    const now = new Date();

    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const endStr = row[hMap['waktu selesai']];
        const endDate = parseDateSheet(endStr);
        if (!endDate) continue;

        // Hanya ambil agenda yang belum selesai (atau selesai hari ini)
        if (endDate >= now || isSameDay(endDate, now)) {
            agendas.push({
                rowIndex: i + 1,
                ruangan: row[hMap['ruangan']],
                kegiatan: row[hMap['nama kegiatan']],
                mulai: formatDateIndo(row[hMap['waktu mulai']]),
                selesai: formatDateIndo(row[hMap['waktu selesai']]),
                mulaiRaw: row[hMap['waktu mulai']] instanceof Date ? row[hMap['waktu mulai']].toISOString() : row[hMap['waktu mulai']],
                selesaiRaw: row[hMap['waktu selesai']] instanceof Date ? row[hMap['waktu selesai']].toISOString() : row[hMap['waktu selesai']],
                deskripsi: row[hMap['deskripsi']] || "",
                kodePeserta: row[hMap['kode peserta']] || ""
            });
        }
    }
    return agendas;
  } catch (e) {
    Logger.log("getAgendas Error: " + e.toString());
    return [];
  }
}


/**
 * Menyimpan agenda baru
 */
function simpanAgenda(reg) {
  try {
    const ss = getSS();
    let sheet = ss.getSheetByName('Agenda');
    if (!sheet) {
        sheet = ss.insertSheet('Agenda');
        sheet.appendRow(['Ruangan', 'Nama Kegiatan', 'Waktu Mulai', 'Waktu Selesai', 'Deskripsi', 'Kode Peserta']);
    }
    
    // Check for conflicts
    const conflict = cekKonflikAgenda(reg.ruangan, reg.mulai, reg.selesai);
    if (conflict.hasConflict) {
        return { success: false, message: `Bentrok dengan agenda: ${conflict.event.kegiatan} (${conflict.event.ruangan})` };
    }

    const rowData = [
      reg.ruangan,
      reg.kegiatan,
      reg.mulai,
      reg.selesai,
      reg.deskripsi || "",
      reg.kodePeserta || ""
    ];

    sheet.appendRow(rowData);
    writeLog(Session.getActiveUser().getEmail(), "Save Agenda", `Agenda added: ${reg.kegiatan} (Code: ${reg.kodePeserta || "N/A"})`);
    return { success: true };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}


/**
 * Hapus agenda
 */
function hapusAgenda(rowIndex) {
    try {
        const ss = getSS();
        const sheet = ss.getSheetByName('Agenda');
        if (sheet) {
            sheet.deleteRow(rowIndex);
            return { success: true };
        }
        return { success: false, message: "Sheet Agenda tidak ditemukan" };
    } catch (e) { return { success: false, message: e.toString() }; }
}

/**
 * Cek apakah ada agenda yang bentrok
 */
function cekKonflikAgenda(ruangan, mulaiStr, selesaiStr) {
    const agendas = getAgendas();
    const newStart = new Date(mulaiStr);
    const newEnd = new Date(selesaiStr);

    for (const event of agendas) {
        // Conflict if same room or one of them is "Semua Ruangan"
        if (event.ruangan === ruangan || ruangan === "Semua Ruangan" || event.ruangan === "Semua Ruangan") {
            // Gunakan nilai RAW (ISO String/Timestamp) agar waktu jam & menit tidak hilang
            const exStart = new Date(event.mulaiRaw || event.mulai);
            const exEnd = new Date(event.selesaiRaw || event.selesai);

            // Overlap logic: (StartA < EndB) dan (EndA > StartB)
            if (newStart < exEnd && newEnd > exStart) {
                return { hasConflict: true, event: event };
            }
        }
    }
    return { hasConflict: false };
}

/**
 * Siarkan pengingat agenda ke pengguna aktif
 */
function siarkanPengingatAgenda(rowIndex) {
    try {
        const ss = getSS();
        const agendaSheet = ss.getSheetByName('Agenda');
        const responseSheet = ss.getSheetByName('Response');
        if (!agendaSheet || !responseSheet) return { success: false, message: "Sheet tidak ditemukan" };

        const agendaData = agendaSheet.getRange(rowIndex, 1, 1, 6).getValues()[0];
        const [ruangan, kegiatan, mulai, selesai, deskripsi, kodePeserta] = agendaData;

        const usersData = responseSheet.getDataRange().getValues();
        const headers = usersData[0].map(h => h.toString().toLowerCase().trim());
        const hMap = {};
        headers.forEach((h, i) => hMap[h] = i);

        const emailUgmIdx = hMap['email ugm'];
        const emailAddrIdx = hMap['email address'];
        const statusIdx = hMap['status'];
        const roomPrefIdx = hMap['computer_room_preference'];

        let sentCount = 0;
        for (let i = 1; i < usersData.length; i++) {
            const row = usersData[i];
            if (row[statusIdx] === 'Granted' && (row[roomPrefIdx] === ruangan || ruangan === "Semua Ruangan")) {
                let emails = [];
                if (emailAddrIdx !== undefined && row[emailAddrIdx] && row[emailAddrIdx].toString().includes('@')) emails.push(row[emailAddrIdx].toString().trim());
                if (emailUgmIdx !== undefined && row[emailUgmIdx] && row[emailUgmIdx].toString().includes('@')) emails.push(row[emailUgmIdx].toString().trim());
                const targetEmail = [...new Set(emails)].join(',');
                if (targetEmail) {
                    sendBroadcastEmail(targetEmail, { ruangan, kegiatan, mulai, selesai, deskripsi });
                    sentCount++;
                }
            }
        }

        writeLog(Session.getEffectiveUser().getEmail(), "Broadcast Agenda", `Sent to ${sentCount} users for ${kegiatan}`);
        return { success: true, count: sentCount };
    } catch (e) {
        return { success: false, message: e.toString() };
    }
}


/**
 * UI: Tambahkan Menu Custom Gemini AI
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🚀 Gemini Auditor')
    .addItem('Audit Baris Terpilih', 'manualAuditSelectedRows')
    .addToUi();
}

/**
 * API: Get metadata for mobile maintenance (Vendors, Products, Locations, Hostnames)
 */
function apiGetMaintenanceMetadata() {
  try {
    const ss = getSS();
    
    // 1. Get Software & Vendors
    const swSheet = ss.getSheetByName('SW-List');
    const software = [];
    const vendors = new Set();
    if (swSheet) {
      const data = swSheet.getDataRange().getValues();
      const headers = data[0].map(h => h.toString().toLowerCase().trim());
      const prodIdx = headers.indexOf('product');
      const vendIdx = headers.indexOf('vendor');
      
      for (let i = 1; i < data.length; i++) {
        const prod = (data[i][prodIdx] || "").toString().trim();
        const vend = (data[i][vendIdx] || "Lainnya").toString().trim();
        if (prod) {
          software.push({ name: prod, vendor: vend });
          vendors.add(vend);
        }
      }
    }
    
    // 2. Get Locations & Hostnames
    const compSheet = ss.getSheetByName('Komputer');
    const locations = new Set();
    const hostnames = [];
    if (compSheet) {
      const data = compSheet.getDataRange().getValues();
      const headers = data[0].map(h => h.toString().toLowerCase().trim());
      const locIdx = headers.indexOf('lokasi');
      const nameIdx = headers.indexOf('nama_komputer');
      
      for (let i = 1; i < data.length; i++) {
        const loc = (data[i][locIdx] || "").toString().trim();
        const name = (data[i][nameIdx] || "").toString().trim();
        if (loc) locations.add(loc);
        if (name) hostnames.push(name);
      }
    }
    
    return {
      success: true,
      vendors: Array.from(vendors).sort(),
      software: software,
      locations: Array.from(locations).sort(),
      hostnames: hostnames.sort()
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * API: Search for a computer by its Asset Code
 */
function apiGetUnitByAssetCode(params) {
  try {
    const assetCode = params.assetCode;
    if (!assetCode) return { success: false, message: 'Kode aset diperlukan' };
    
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    
    // Kode_Aset is at column A (index 0) as confirmed by user
    const nameIdx = headers.indexOf('nama_komputer');
    const locIdx = headers.indexOf('lokasi');
    const swIdx = headers.indexOf('software_installed');
    
    for (let i = 1; i < data.length; i++) {
      const currentAsset = (data[i][0] || "").toString().trim();
      if (currentAsset === assetCode) {
        return {
          success: true,
          found: true,
          data: {
            hostname: data[i][nameIdx] || "",
            location: data[i][locIdx] || "",
            software: data[i][swIdx] || "",
            assetCode: currentAsset,
            anydeskId: headers.indexOf('anydesk_id') !== -1 ? (data[i][headers.indexOf('anydesk_id')] || "-") : "-",
            anydeskPassword: headers.indexOf('anydesk_password') !== -1 ? (data[i][headers.indexOf('anydesk_password')] || "") : ""
          }
        };
      }
    }
    
    return { success: true, found: false, message: 'Unit tidak ditemukan' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * API: Update maintenance data from mobile (Software, Location, Asset Code)
 */
function apiUpdateMobileMaintenance(params) {
  try {
    const hostname = params.hostname;
    const assetCode = params.assetCode;
    const location = params.location;
    const newSoftware = params.newSoftware;
    const tasks = params.tasks || "Update via Mobile";
    
    if (!hostname) return { success: false, message: 'Hostname diperlukan' };
    
    const ss = getSS();
    const sheet = ss.getSheetByName('Komputer');
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    
    const nameIdx = headers.indexOf('nama_komputer');
    const locIdx = headers.indexOf('lokasi');
    const swIdx = headers.indexOf('software_installed');
    const lastMaintIdx = headers.indexOf('last_maintenance_date');
    
    let targetRow = -1;
    for (let i = 1; i < data.length; i++) {
      if ((data[i][nameIdx] || "").toString().trim() === hostname) {
        targetRow = i + 1;
        break;
      }
    }
    
    if (targetRow === -1) return { success: false, message: 'Hostname tidak ditemukan' };
    
    // 1. Update Lokasi
    if (location && locIdx !== -1) {
      sheet.getRange(targetRow, locIdx + 1).setValue(location);
    }
    
    // 2. Update Kode_Aset (Column A)
    if (assetCode) {
      sheet.getRange(targetRow, 1).setValue(assetCode);
    }
    
    // 3. Update Software_Installed (Append safely)
    if (newSoftware && swIdx !== -1) {
      const currentSwRaw = (data[targetRow - 1][swIdx] || "").toString().trim();
      let swList = currentSwRaw ? currentSwRaw.split(',').map(s => s.trim()) : [];
      
      // Case-insensitive check to avoid duplicates like "Aermod" and "AERMOD"
      const lowerList = swList.map(s => s.toLowerCase());
      if (!lowerList.includes(newSoftware.toLowerCase())) {
        swList.push(newSoftware);
        sheet.getRange(targetRow, swIdx + 1).setValue(swList.join(', '));
      }
    }
    
    // 4. Update Last Maintenance Date
    if (lastMaintIdx !== -1) {
      sheet.getRange(targetRow, lastMaintIdx + 1).setValue(new Date());
    }
    
    // 5. Log to Maintenance_Log
    logMaintenanceActivity(hostname, 'Update', 'N/A', {
      customTask: tasks,
      status: 'Selesai',
      notes: `Melakukan pembaruan data unit komputer secara mobile via scan QR code. Software baru ditambahkan: ${newSoftware || '-'}. Lokasi unit diperbarui ke: ${location || '-'}.`
    });
    
    return { success: true, message: 'Data berhasil diperbarui' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}
