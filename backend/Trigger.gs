/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL
 * VERSION: STABLE 20.0
 * UPDATED: 2026-03-21
 * ======================================================================
 */


/**
 * 1. AUTOMATED REMINDERS (Triggered daily at 7 AM)
 * Scans for usage expiring in exactly 2 days.
 */
function sendExpirationReminders() {
    const ss = getSS();
    const sheetsToProcess = [
      { name: 'Response', isMitra: false },
      { name: 'Mitra', isMitra: true }
    ];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + 2); // 2 days from now

    const remindersSent = [];

    for (let s = 0; s < sheetsToProcess.length; s++) {
      const sheetInfo = sheetsToProcess[s];
      const sheet = ss.getSheetByName(sheetInfo.name);
      if (!sheet) continue;

      const data = sheet.getDataRange().getValues();
      if (data.length < 2) continue;

      const headers = data[0].map(h => h.toString().toLowerCase().trim());
      const statusIdx = headers.indexOf('status');
      const expDateIdx = headers.indexOf('expiration_date');
      const emailIdx = headers.indexOf('email address');
      const emailUgmIdx = headers.indexOf('email ugm');
      const nameIdx = headers.indexOf('nama');
      const swIdx = headers.indexOf('software');
      const reqIdIdx = headers.indexOf('request_id');
      const typeIdx = headers.indexOf('request_type');
      const notesIdx = headers.indexOf('admin_notes');

      if (statusIdx === -1 || expDateIdx === -1) continue;
      if (emailIdx === -1 && emailUgmIdx === -1) continue;

      for (let i = 1; i < data.length; i++) {
          const row = data[i];
          const status = (row[statusIdx] || "").toString().toLowerCase();

          // Only check 'Granted' requests
          if (status !== 'granted') continue;

          const expVal = row[expDateIdx];
          const expDate = parseDateSheet(expVal);
          if (!expDate) continue;

          expDate.setHours(0, 0, 0, 0);

          // Check if expiring in the next 1-3 days
          const diffTime = expDate.getTime() - today.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

          const notes = (row[notesIdx] || "").toString();

          if (diffDays >= 0 && diffDays <= 3) {
              let tag = "";
              let shouldSend = false;

              if (diffDays === 3) {
                 tag = "[REMINDER_SENT_H3]";
                 shouldSend = !notes.includes(tag);
              } else if (diffDays === 2) {
                 tag = "[REMINDER_SENT_H2]";
                 shouldSend = !notes.includes(tag);
              } else if (diffDays === 1) {
                 tag = "[REMINDER_SENT_H1]";
                 shouldSend = !notes.includes(tag);
              } else if (diffDays === 0) {
                 tag = "[REMINDER_SENT_H0]";
                 shouldSend = !notes.includes(tag);
              }

               if (shouldSend) {
                   const name = row[nameIdx];
                   const software = row[swIdx];
                   const requestId = row[reqIdIdx];
                   const type = row[typeIdx];

                   // Determine primary (To) and secondary (Cc) email addresses
                   const emailAddr = emailIdx !== -1 ? (row[emailIdx] || "").toString().trim() : "";
                   const emailUgm  = emailUgmIdx !== -1 ? (row[emailUgmIdx] || "").toString().trim() : "";

                   // Primary: prefer Email Address; fallback to Email UGM
                   const toEmail = emailAddr.includes('@') ? emailAddr : (emailUgm.includes('@') ? emailUgm : "");
                   // Cc: the other address, only if different from primary
                   const ccEmail = (toEmail && emailUgm.includes('@') && emailUgm.toLowerCase() !== toEmail.toLowerCase()) ? emailUgm : "";

                   if (toEmail) {
                       sendReminderEmail(toEmail, name, software, type, expVal, requestId, diffDays, sheetInfo.isMitra, ccEmail);
                       remindersSent.push(requestId);

                       // Mark as sent in Admin_Notes to prevent duplicate emails
                       if (notesIdx !== -1) {
                           const newNote = notes ? notes + " " + tag : tag;
                           sheet.getRange(i + 1, notesIdx + 1).setValue(newNote);
                       }
                   } // close if toEmail
               } // close if shouldSend
          } // close if diffDays
      } // close for loop
    }

    if (remindersSent.length > 0) {
        console.log(`Sent ${remindersSent.length} reminders: ${remindersSent.join(', ')}`);
    }
}

function sendReminderEmail(email, name, software, type, expDate, requestId, daysLeft, isMitra = false, cc = "") {
    const formattedDate = formatDateFullIndo(expDate);
    const renewalLink = getWebAppUrl() + "?renewal_id=" + requestId;

    let timeText = daysLeft === 0 ? "HARI INI (Kurang dari 24 Jam)" : (daysLeft === 1 ? "BESOK" : `dalam ${daysLeft} hari`);
    let subject = `[KOMPUTASI DTSL] Peringatan Masa Berlaku Habis (${timeText})`;
    
    // Customize subject for H-0
    if (daysLeft === 0) {
        subject = `[URGENT] Masa Berlaku Layanan Komputasi Habis HARI INI`;
    }

    const body = `
    <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
        <h2 style="color: #fd7e14; border-bottom: 2px solid #fd7e14; padding-bottom: 10px;">&#8987; Masa Berlaku Segera Habis</h2>
        <p>Halo <strong>${name}</strong>,</p>
        <p>Masa berlaku Layanan Komputasi Anda akan berakhir <strong>${timeText}</strong>.</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 8px; margin: 15px 0;">
            <p style="margin: 5px 0;"><strong>ID Permohonan:</strong> ${requestId}</p>
            <p style="margin: 5px 0;"><strong>Software/Layanan:</strong> ${software}</p>
            <p style="margin: 5px 0;"><strong>Tipe Akses:</strong> ${type}</p>
            <p style="margin: 5px 0;"><strong>Berakhir Pada:</strong> <span style="color: #dc3545; font-weight: bold;">${formattedDate}</span></p>
        </div>

        ${!isMitra ? `
        <p>Jika masih membutuhkan layanan ini, silakan ajukan perpanjangan melalui tombol di bawah ini (Form akan terisi secara otomatis).</p>

        <div style="text-align: center; margin: 25px 0;">
            <a href="${renewalLink}" style="background-color: #0d6efd; color: white; padding: 12px 24px; text-decoration: none; border-radius: 50px; font-weight: bold; display: inline-block;">&#128257; Perpanjang Layanan</a>
        </div>
        ` : ''}

        <p style="font-size: 13px; color: #6c757d;">Abaikan pesan ini apabila sudah tidak membutuhkan akses layanan tersebut. Data-data akan dihapus 60 hari setelah tanggal berakhir. Segera lakukan backup data secara mandiri.</p>
        
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 11px; color: #999; text-align: center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
    </div>
  `;

    try {
        const mailOptions = { 
            htmlBody: body, 
            name: "Admin Layanan Komputasi DTSL",
            replyTo: getConfig('ADMIN_EMAIL')
        };
        if (cc) mailOptions.cc = cc;
        GmailApp.sendEmail(email, subject, "", mailOptions);
    } catch (e) {
        console.error(`Gagal mengirimkan reminder kepada ${email}: ${e.toString()}`);
    }
}

/**
 * 2. EXPIRED USAGE REPORT (Trigger daily at 5 AM)
 * Returns list of usage expired > 24 hours for Admin Dashboard
 */
function getExpiredUsage() {
  try {
    const ss = getSS();
    const expiredList = [];
    const sheetsToProcess = ['Response', 'Mitra'];
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    sheetsToProcess.forEach(sheetName => {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) return;

        const data = sheet.getDataRange().getValues();
        if (data.length < 2) return;

        const headers = data[0].map(h => h.toString().toLowerCase().trim());
        const hMap = {};
        headers.forEach((h, i) => { hMap[h] = i; });

        const getIdx = (name) => {
            const idx = hMap[name.toLowerCase().trim()];
            return idx !== undefined ? idx : -1;
        };

        const statusIdx = getIdx('Status');
        const expDateIdx = getIdx('Expiration_Date');
        const seatExpIdx = getIdx('Seat_Expiration_Date');
        const nameIdx = getIdx('Nama');
        const emailIdx = getIdx('Email Address');
        const emailUgmIdx = getIdx('Email UGM');
        const swIdx = getIdx('Software');
        const reqIdIdx = getIdx('Request_ID');
        const roomIdx = getIdx('Computer_Room_Preference');
        const compIdx = getIdx('Assigned_Computer');
        const typeIdx = getIdx('Request_Type');

        for (let i = 1; i < data.length; i++) {
            const row = data[i];
            const status = (row[statusIdx] || "").toString().toLowerCase();

            // Hanya proses yang statusnya 'granted'
            if (status !== 'granted') continue;

            const expVal = row[expDateIdx];
            const expDate = parseDateSheet(expVal);
            
            const seatVal = seatExpIdx !== -1 ? row[seatExpIdx] : null;
            const seatExpDate = parseDateSheet(seatVal);

            if (!expDate && !seatExpDate) continue;

            let isLicenseExpired = false;
            let isSeatExpired = false;

            if (expDate) {
                const expCompare = new Date(expDate);
                expCompare.setHours(0, 0, 0, 0);
                if (expCompare < now) isLicenseExpired = true;
            }

            if (seatExpDate) {
                const seatCompare = new Date(seatExpDate);
                seatCompare.setHours(0, 0, 0, 0);
                if (seatCompare < now) isSeatExpired = true;
            }

            if (isLicenseExpired || isSeatExpired) {
                let alertType = isLicenseExpired ? "LICENSE EXPIRED" : "SEAT ROTATION";
                if (isLicenseExpired && isSeatExpired) alertType = "TOTAL EXPIRED";

                expiredList.push({
                    rowIndex: i + 1,
                    nama: nameIdx !== -1 ? row[nameIdx] : "Unknown",
                    email: emailIdx !== -1 ? row[emailIdx] : "-",
                    emailUgm: emailUgmIdx !== -1 ? row[emailUgmIdx] : "-",
                    software: swIdx !== -1 ? row[swIdx] : "-",
                    requestId: reqIdIdx !== -1 ? row[reqIdIdx] : "N/A",
                    type: typeIdx !== -1 ? row[typeIdx] : "Service",
                    expirationDate: formatDateIndo(expDate),
                    seatExpirationDate: seatExpDate ? formatDateIndo(seatExpDate) : "-",
                    alertType: alertType,
                    room: roomIdx !== -1 ? row[roomIdx] : "-",
                    computer: compIdx !== -1 ? row[compIdx] : "-",
                    sheetName: sheetName
                });
            }
        }
    });

    return { success: true, data: expiredList };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * 4. SOFTWARE LICENSE MONITORING (Triggered daily)
 * Checks for vendor licenses expiring in 30 days.
 */
function autoCheckSoftwareLicenses() {
  // Ambil batas hari dari Config, default 30 hari jika belum diset
  const configDays = getConfig('LICENSE_REMINDER_DAYS');
  const reminderDays = configDays ? parseInt(configDays) : 30;

  // Use centralized logic from getExpiringLicenses (Milestone 10 Refactor)
  const expiringList = getExpiringLicenses(reminderDays); 
  
  // User requested email ONLY if exactly N days away to avoid daily spam for the same license
  const exactlyN = expiringList.filter(function(item) {
    return item.daysLeft === reminderDays;
  });

  if (exactlyN.length > 0) {
    sendAdminSoftwareAlertToAll(exactlyN, reminderDays);
  }
}

/**
 * Get list of licenses expiring within N days for dashboard banner
 */
function getExpiringLicenses(daysThreshold) {
  const ss = getSS();
  const sheet = ss.getSheetByName('SW-List');
  if (!sheet) return [];

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const headers = data[0].map(h => h.toString().toLowerCase().trim());
  const swIdx = headers.indexOf('product');
  const expDateIdx = headers.indexOf('expired_date');
  const vendorIdx = headers.indexOf('vendor');

  if (swIdx === -1 || expDateIdx === -1) return [];

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const threshold = new Date(now);
  threshold.setDate(now.getDate() + daysThreshold);

  const results = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const expVal = row[expDateIdx];
    const expDate = parseDateSheet(expVal);

    if (expDate) {
      const expCompare = new Date(expDate);
      expCompare.setHours(0, 0, 0, 0);

      if (expCompare <= threshold) {
        let vendorName = "-";
        if (vendorIdx !== -1 && row[vendorIdx]) {
            vendorName = row[vendorIdx];
        } else if (row[swIdx] && row[swIdx].toString().includes('-')) {
            vendorName = row[swIdx].toString().split('-')[0].trim();
        }

        results.push({
          name: row[swIdx],
          vendor: vendorName,
          expiry: formatDateIndo(expDate),
          daysLeft: Math.ceil((expCompare.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        });
      }
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

function sendAdminSoftwareAlertToAll(list, reminderDays = 30) {
  const subject = `[URGENT] ${list.length} Lisensi Software Akan Berakhir dalam ${reminderDays} Hari`;
  
  // Group by vendor and expiry to simplify long lists
  const grouped = {};
  list.forEach(item => {
    const key = item.vendor !== "-" ? `${item.vendor}_${item.expiry}` : `${item.name}_${item.expiry}`;
    if (!grouped[key]) {
      grouped[key] = { vendor: item.vendor, expiry: item.expiry, count: 0, names: [] };
    }
    grouped[key].count++;
    grouped[key].names.push(item.name);
  });

  let listHtml = "";
  Object.values(grouped).forEach(g => {
    const displaySoftware = g.count > 1 ? `${g.vendor} Bundle (${g.count} lisensi)` : g.names[0];
    listHtml += `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;"><strong>${displaySoftware}</strong></td>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${g.vendor}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; color: #dc3545; font-weight: bold;">${g.expiry}</td>
      </tr>
    `;
  });

  const body = `
    <div style="font-family: sans-serif; max-width: 600px; border: 2px solid #dc3545; padding: 25px; border-radius: 12px;">
      <h2 style="color: #dc3545; margin-top: 0;">&#9888; Peringatan Lisensi Akan Berakhir </h2>
      <p>Halo Admin,</p>
      <p>Software berikut akan habis masa berlakunya dalam <strong>${reminderDays} hari mendatang</strong>:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <thead style="background: #fdf2f2;">
          <tr>
            <th style="padding: 10px; text-align: left; border-bottom: 2px solid #dc3545;">Software</th>
            <th style="padding: 10px; text-align: left; border-bottom: 2px solid #dc3545;">Vendor</th>
            <th style="padding: 10px; text-align: left; border-bottom: 2px solid #dc3545;">Masa Berlaku</th>
          </tr>
        </thead>
        <tbody>
          ${listHtml}
        </tbody>
      </table>
      <p>Mohon segera lakukan koordinasi untuk perpanjangan lisensi agar tidak mengganggu layanan.</p>
      <div style="margin-top: 30px; padding-top: 15px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
        Sistem Otomatis Layanan Komputasi DTSL FT UGM
      </div>
    </div>
  `;

  try {
    // Fetch all active admins
    const ss = getSS();
    const userSheet = ss.getSheetByName('Users');
    const adminEmails = [];
    if (userSheet) {
      const userData = userSheet.getDataRange().getValues();
      const uHeaders = userData[0].map(h => h.toString().toLowerCase().trim());
      const emailIdx = uHeaders.indexOf('email');
      const roleIdx = uHeaders.indexOf('role');
      const statusIdx = uHeaders.indexOf('status');

      for (let i = 1; i < userData.length; i++) {
        const row = userData[i];
        const email = row[emailIdx];
        const role = (row[roleIdx] || "").toString().toLowerCase();
        const status = (row[statusIdx] || "").toString().toLowerCase();
        
        if (email && (role === 'admin' || role === 'keuangan' || role === 'pengadaan') && (status === 'aktif')) {
          adminEmails.push(email);
        }
      }
    }

    if (adminEmails.length > 0) {
      GmailApp.sendEmail("", subject, "", {
        bcc: adminEmails.join(','),
        htmlBody: body,
        name: "Sistem Monitoring Layanan Komputasi"
      });
      writeLog("System", "Bulk License Alert", `Sent alert to ${adminEmails.length} admins`);

      // Fallback to config admin if no active admins found in spreadsheet
      const fallback = getConfig('ADMIN_EMAIL');
      if (fallback) GmailApp.sendEmail(fallback, subject, "", { htmlBody: body });
    }
  } catch (e) {
    console.error("Bulk Software Alert Error: " + e);
  }
}

/**
 * 5. DELAYED CLEANUP MONITORING
 * Checks for Revoked/Expired requests approaching or passing their delayed Windows username deletion target.
 */
function checkDelayedCleanupTasks() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Response');
    if (!sheet) return;
    
    // Get dynamic grace period from Config
    const gracePeriod = parseInt(getConfig('Grace_Period', '60')) || 60;

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const findCol = (nm) => hMap[nm.toLowerCase().trim()] !== undefined ? hMap[nm.toLowerCase().trim()] : -1;

    const statusIdx = findCol('Status');
    const cleanupDateIdx = findCol('Cleanup_Date');
    const compIdx = findCol('Assigned_Computer');
    const emailIdx = findCol('Email Address');
    const nameIdx = findCol('Nama');
    const notesIdx = findCol('Admin_Notes'); // Used to prevent duplicate emails
    const roomIdx = findCol('Computer_Room_Preference'); 

    if (statusIdx === -1 || cleanupDateIdx === -1 || compIdx === -1) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const status = (row[statusIdx] || "").toString().toLowerCase();
        
        // Only target Revoked or Expired entries
        if (status !== 'revoked' && status !== 'expired') continue;

        const cleanupVal = row[cleanupDateIdx];
        const cleanupDate = parseDateSheet(cleanupVal);
        if (!cleanupDate) continue;

        cleanupDate.setHours(0, 0, 0, 0);
        const compName = (row[compIdx] || "").toString().trim();
        const roomName = roomIdx !== -1 ? (row[roomIdx] || "").toString().trim() : "-";
        const userName = (row[nameIdx] || "").toString().trim();
        const userEmail = (row[emailIdx] || "").toString().trim();
        const notes = (row[notesIdx] || "").toString();

        if (!compName || compName === 'Auto Assign' || compName === '-') continue;

        const diffTime = cleanupDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        // H+60 (Target approaches in 0 or 1 days) -> Send Warning to User
        if (diffDays === 0 || diffDays === 1) {
            const warningTag = "[CLEANUP_WARNING_SENT]";
            if (!notes.includes(warningTag) && userEmail.includes('@')) {
               const subject = "[PENTING] Peringatan Penghapusan Data Komputer (H-1)";
               let body = `
               <div style="font-family: sans-serif; font-size: 14px; color: #333; line-height: 1.6; max-width: 600px; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                   <h2 style="color: #dc3545; border-bottom: 2px solid #dc3545; padding-bottom: 10px;">&#9888; Penghapusan Data Komputer</h2>
                   <p>Halo <strong>${userName}</strong>,</p>
                   <p>Masa tenggang retensi data (${gracePeriod} hari) untuk komputer <strong>${compName}</strong> di ruangan <strong>${roomName}</strong> akan segera berakhir.</p>
                   <p>Sesuai dengan kebijakan Layanan Komputasi DTSL, seluruh profil Windows dan data Anda di dalam komputer tersebut akan dihapus secara permanen BESOK.</p>
                   <p>Jika Anda masih memiliki data krusial yang perlu diselamatkan, segera hubungi Admin Komputasi HARI INI.</p>
                   <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                   <p style="font-size: 11px; color: #999; text-align: center;">Email otomatis Sistem Layanan Komputasi DTSL FT UGM.</p>
               </div>`;
               
               GmailApp.sendEmail(userEmail, subject, "", { htmlBody: body, name: "Admin Layanan Komputasi" });
               
               // Mark string to avoid sending again tomorrow if diffDays drops from 1 to 0
               if (notesIdx !== -1) {
                  sheet.getRange(i + 1, notesIdx + 1).setValue(notes ? notes + " " + warningTag : warningTag);
               }
            }
        }
        
        // H+End (Target has passed, diffDays is negative) -> Notify Admin & Log Maintenance
        else if (diffDays < 0) {
            // Log issue manual into Maintenance_Log targeting this computer
            logMaintenanceActivity(compName, `Cleanup Retensi Data ${gracePeriod} Hari`, 'N/A', {
               issues: `Hapus Data & User Accounts Atas Nama: ${userName} (Ruang: ${roomName})`,
               status: 'In Maintenance', 
               notes: `Pengecekan retensi data user ${gracePeriod} hari .`
            });

            // Email Admin
            const adminEmail = getConfig('ADMIN_EMAIL');
            if (adminEmail) {
                const adminSubject = `[TUGAS MAINTENANCE] Hapus Windows User: ${userName} dari PC: ${compName} (${roomName})`;
                const adminBody = `<p>Sistem mendeteksi masa tenggang ${gracePeriod} hari untuk profil pengguna <strong>${userName}</strong> di komputer <strong>${compName}</strong> (Ruangan: <strong>${roomName}</strong>) telah habis.</p><p>Tugas penghapusan data telah di-inject ke dalam antrean Maintenance di Dashboard. Silakan segera eksekusi pembersihan data ketika unit sedang tidak digunakan.</p>`;
                GmailApp.sendEmail(adminEmail, adminSubject, "", { htmlBody: adminBody, name: "System Log" });
            }

            // Finally, clear the Cleanup_Date so this script stops flagging it every day
            sheet.getRange(i + 1, cleanupDateIdx + 1).clearContent();
        }
    }
  } catch(e) {
    console.error("Delayed Cleanup Check Error: " + e);
  }
}

/**
 * AUTO-REVOKE EXPIRED LICENSES (Triggered daily at 4 AM)
 * Scans Response & Mitra sheets for Granted requests where Expiration_Date has passed (H+0).
 * Calls revokeRequest() for each match — all sub-steps (release computer, release license,
 * email notification, maintenance log) are handled by revokeRequest() itself.
 */
function autoRevokeExpired() {
  try {
    const ss = getSS();
    const sheetsToProcess = ['Response', 'Mitra'];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let totalRevoked = 0;
    const revokedIds = [];

    sheetsToProcess.forEach(sheetName => {
      const sheet = ss.getSheetByName(sheetName);
      if (!sheet) return;

      const data = sheet.getDataRange().getValues();
      if (data.length < 2) return;

      const headers = data[0].map(h => h.toString().toLowerCase().trim());
      const hMap = {};
      headers.forEach((h, i) => { hMap[h] = i; });

      const statusIdx = hMap['status'];
      const expDateIdx = hMap['expiration_date'];
      const reqIdIdx = hMap['request_id'];

      if (statusIdx === undefined || expDateIdx === undefined || reqIdIdx === undefined) return;

      // Collect all expired rows first (bottom-up to avoid index shifting issues)
      const expiredRows = [];
      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const status = (row[statusIdx] || "").toString().toLowerCase().trim();

        // Only process 'granted' requests
        if (status !== 'granted') continue;

        const expDate = parseDateSheet(row[expDateIdx]);
        if (!expDate) continue;

        const expCompare = new Date(expDate);
        expCompare.setHours(0, 0, 0, 0);

        // H+0: revoke on the first day after expiration
        if (expCompare < today) {
          const requestId = (row[reqIdIdx] || "").toString().trim();
          if (requestId) {
            expiredRows.push({
              requestId: requestId,
              rowIndex: i + 1
            });
          }
        }
      }

      // Execute revoke for each expired row
      expiredRows.forEach(item => {
        try {
          const result = revokeRequest(
            item.requestId,
            '[AUTO-REVOKE] Pencabutan otomatis oleh sistem. Masa berlaku lisensi telah habis.',
            item.rowIndex,
            sheetName
          );
          if (result && result.success) {
            totalRevoked++;
            revokedIds.push(item.requestId);
          } else {
            console.warn(`Auto-revoke gagal untuk ${item.requestId}: ${result ? result.message : 'unknown'}`);
          }
        } catch (err) {
          console.error(`Error auto-revoking ${item.requestId}: ${err}`);
        }
      });
    });

    if (totalRevoked > 0) {
      const summary = `Auto-revoke: ${totalRevoked} permohonan dicabut otomatis [${revokedIds.join(', ')}]`;
      console.log(summary);
      writeLog('System', 'Auto-Revoke', summary);
    }

    return { success: true, totalRevoked: totalRevoked, ids: revokedIds };
  } catch (e) {
    console.error('autoRevokeExpired error: ' + e);
    return { success: false, message: e.toString() };
  }
}

/**
 * TRIGGER MANAGEMENT
 * Setup daily schedulers for reminders, license checks, auto-revoke, and cleanup
 */
function createDailyTriggers() {
  // Clear existing to avoid duplicates
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    const fn = t.getHandlerFunction();
    if (fn === 'sendExpirationReminders' || fn === 'autoCheckSoftwareLicenses' || fn === 'checkDelayedCleanupTasks' || fn === 'checkInactivityRevocation' || fn === 'autoRevokeExpired') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // 0. Auto-Revoke Expired at 4 AM (before reminders — no point reminding already-revoked)
  ScriptApp.newTrigger('autoRevokeExpired')
    .timeBased()
    .atHour(4)
    .everyDays(1)
    .create();

  // 1. Student Reminders at 5 AM
  ScriptApp.newTrigger('sendExpirationReminders')
    .timeBased()
    .atHour(5)
    .everyDays(1)
    .create();

  // 2. Admin Software Alert at 6 AM (Updated in Milestone 10)
  ScriptApp.newTrigger('autoCheckSoftwareLicenses')
    .timeBased()
    .atHour(6)
    .everyDays(1)
    .create();
    
  // 3. Delayed Data Cleanup Maintenance Trigger at 7 AM
  ScriptApp.newTrigger('checkDelayedCleanupTasks')
    .timeBased()
    .atHour(7)
    .everyDays(1)
    .create();

  writeLog("Admin", "Trigger Setup", "Daily triggers successfully registered (Auto-Revoke, Reminders, Licenses, Cleanup)");
  return { success: true, message: "Triggers have been successfully registered (Daily @ 4:00, 5:00, 6:00, 7:00 AM)" };
}


/**
 * 6. GEMINI BACKGROUND AUDIT SCHEDULER
 * Mendaftarkan trigger untuk menjalankan audit otomatis setiap jam.
 * Pemicu: Status "Pending" & Kolom Gemini Kosong.
 */
function setupHourlyGeminiTrigger() {
  const handler = 'auditAllPending';
  
  // 1. Hapus trigger lama (baik yang form submit maupun hourly lama) untuk menghindari penumpukan
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    const fn = t.getHandlerFunction();
    if (fn === 'onFormSubmitGemini' || fn === 'auditAllPending' || fn === 'setupGeminiTrigger') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // 2. Buat trigger baru berbasis Waktu (Per Jam)
  ScriptApp.newTrigger(handler)
    .timeBased()
    .everyHours(1)
    .create();
    
  writeLog("Admin", "Trigger Setup", "Hourly Gemini Background Audit registered.");
  console.log("Trigger Background Audit (Hourly) berhasil didaftarkan.");
  return "Sukses! Gemini akan memindai baris 'Pending' di sheet Response setiap 1 jam.";
}

