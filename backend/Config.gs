/**
 * ======================================================================
 * PROJECT: Layanan Komputasi DTSL
 * VERSION: STABLE 20.0
 * UPDATED: 2026-03-21
 * ======================================================================
 */


// ==================== CONFIG KEYS ====================
const SPREADSHEET_ID = '1nXsKLnQ2Z4aSnQVLrax-dCM34MEx9EMOD1qwoUjaKQs';
const SHEET_CONFIG = 'Config';

// ==================== GLOBAL CACHE ====================
var _ssCache = null;
var _configCache = null;

/**
 * Mendapatkan instance Spreadsheet (Lazy Loading)
 * @returns {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function getSS() {
  if (!_ssCache) {
    _ssCache = SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return _ssCache;
}


// ==================== HELPER FUNCTIONS ====================

/**
 * Mendapatkan sheet berdasarkan nama
 * @param {string} sheetName - Nama sheet
 * @returns {GoogleAppsScript.Spreadsheet.Sheet}
 */
function getSheet(sheetName) {
  const ss = getSS();
  let sheet = ss.getSheetByName(sheetName);
  
  // Jika sheet belum ada, buat sheet baru
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    Logger.log(`Sheet ${sheetName} dibuat`);
  }
  
  return sheet;
}

function getDropdownOptions(sheetName, columnRange) {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];
    const values = sheet.getRange(columnRange).getDisplayValues();
    return [...new Set(values.flat())].filter(String).sort();
  } catch (e) { return []; }
}

/**
 * Get Dosen list from internal 'Dosen' sheet
 * Returns array of objects {inisial, nama}
 */
function getDropdownDosen() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('Dosen');
    if (!sheet) {
      console.warn("Sheet 'Dosen' tidak ditemukan!");
      return [];
    }
    
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return [];

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const iniIdx = headers.indexOf('inisial');
    const namaIdx = headers.indexOf('nama');
    const statIdx = headers.indexOf('status');

    if (iniIdx === -1 || namaIdx === -1) {
      console.warn("Required headers 'Inisial' or 'Nama' missing in Dosen sheet!");
      return [];
    }

    const result = [];
    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const inisial = row[iniIdx];
        const nama = row[namaIdx];
        const status = statIdx !== -1 ? row[statIdx].toString().toUpperCase().trim() : '';

        if (nama && status === 'AKTIF') {
            result.push({ inisial: inisial, nama: nama });
        }
    }
    
    // Sort by name
    return result.sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (e) { 
    console.error("Error in getDropdownDosen: " + e); 
    return []; 
  }
}

function getSoftwareRules() {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('SW-List');
    if (!sheet) return {};
    
    // Dynamic Header Access
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return {}; // No data
    
    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);
    
    const getIdx = (name) => {
      const idx = hMap[name.toLowerCase().trim()];
      if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di SW-List!`);
      return idx !== undefined ? idx : -1;
    };

    const swIdx = getIdx('Product'); 
    const rulesIdx = getIdx('Rules');
    
    if (swIdx === -1 || rulesIdx === -1) {
      return {};
    }
    
    const rules = {};
    
    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const softwareName = (row[swIdx] || '').toString(); 
        const rulesString = (row[rulesIdx] || '').toString();
        
        if (softwareName && rulesString) {
           // Normalize keys to lowercase for easier partial matching later if needed
           rules[softwareName] = rulesString.split(',').map(item => item.trim()).filter(Boolean);
        }
    }
    
    return rules;
  } catch (e) { 
    Logger.log('Error loading software rules: ' + e);
    return {}; 
  }
}

/**
 * Get detailed software list including quota information
 * Returns: [{ name, isAvailable, quotaInfo, installedOn? }]
 * @param {string} exemptSoftwareStr - Comma-separated list of software to exempt from quota calculation (used during renewals)
 */
function getDetailedSoftwareList(exemptSoftwareStr = "") {
  try {
    const ss = getSS();
    const sheet = ss.getSheetByName('SW-List');
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return [];

    const headers = data[0].map(h => h.toString().toLowerCase().trim());
    const hMap = {};
    headers.forEach((h, i) => hMap[h] = i);

    const swIdx = hMap['product'];
    const inUseIdx = hMap['inuse'];
    const quotaIdx = hMap['quota'];
    const expDateIdx = hMap['expired_date'];
    const installedOnIdx = hMap['installed_on'];

    if (swIdx === undefined) return [];

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const exemptList = exemptSoftwareStr ? exemptSoftwareStr.split(',').map(s => s.trim().toLowerCase()) : [];

    let availableComputersList = [];
    try {
        if (typeof getAvailableComputers === 'function') {
            availableComputersList = getAvailableComputers()
                .filter(c => c.isAvailable === true)
                .map(c => c.name.toLowerCase());
        }
    } catch (e) {
        console.warn("Could not load available computers", e);
    }

    const result = [];
    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        const name = (row[swIdx] || "").toString().trim();
        if (!name) continue;

        // Milestone 10: Filter out expired software
        if (expDateIdx !== undefined) {
            const expVal = row[expDateIdx];
            const expDate = parseDateSheet(expVal);
            if (expDate) {
                const expCompare = new Date(expDate);
                expCompare.setHours(0, 0, 0, 0);
                if (expCompare < now) {
                    continue; // Skip expired software
                }
            }
        }

        let isAvailable = true;
        let quotaInfo = "";

        if (inUseIdx !== undefined && quotaIdx !== undefined && quotaIdx !== -1) {
            let currentInUse = parseInt(row[inUseIdx]) || 0;
            const maxQuota = parseInt(row[quotaIdx]) || 0;
            
            // abaikan quota untuk user auto renewal saat ini
            if (exemptList.includes(name.toLowerCase())) {
                 currentInUse = Math.max(0, currentInUse - 1);
            }

            isAvailable = (maxQuota > currentInUse);
            quotaInfo = `(${currentInUse}/${maxQuota})`;
        }

        const entry = {
            name: name,
            isAvailable: isAvailable,
            quotaInfo: quotaInfo
        };

        // Hardware-locked: daftar komputer tempat software ini eksklusif ter-install
        if (installedOnIdx !== undefined) {
            const installedOnRaw = (row[installedOnIdx] || '').toString().trim();
            if (installedOnRaw) {
                entry.installedOn = installedOnRaw.split(',').map(s => s.trim()).filter(Boolean);
                
                if (entry.installedOn.length > 0) {
                    let hasAvailableUnit = false;
                    for (const pc of entry.installedOn) {
                        if (availableComputersList.includes(pc.toLowerCase())) {
                            hasAvailableUnit = true;
                            break;
                        }
                    }
                    
                    if (!hasAvailableUnit) {
                        entry.hardwareOccupied = true;
                        entry.isAvailable = true; // Force true agar bisa lanjut ke ANTREAN
                        entry.quotaInfo = "(Unit PC Sedang Dipakai)";
                    }
                }
            }
        }

        result.push(entry);
    }
    return result;
  } catch (e) {
    console.error("Error in getDetailedSoftwareList:", e);
    return [];
  }
}

/**
 * Helper to get software links and rules from SW-List
 * Robust version with fuzzy header matching
 */
function getSoftwareLinkMap() {
  const ss = getSS();
  const sheet = ss.getSheetByName('SW-List');
  if (!sheet) return {};
  
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return {};
  
  const headers = data[0].map(h => h.toString().toLowerCase().trim());
  const hMap = {};
  headers.forEach((h, i) => { hMap[h] = i; });
  
  const getIdx = (name) => {
    const idx = hMap[name.toLowerCase().trim()];
    if (idx === undefined) console.warn(`Warning: Kolom '${name}' tidak ditemukan di SW-List (Link Map)!`);
    return idx !== undefined ? idx : -1;
  };

  const swIdx = getIdx('Product'); 
  const guideIdx = getIdx('Manual_Guide_Link');
  const vendorIdx = getIdx('Vendor_Download_Link');
  const rulesIdx = getIdx('Rules');
  
  const map = {};
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const softwareName = swIdx !== -1 ? row[swIdx] : row[0];
    if (softwareName) {
      const nameKey = softwareName.toString().trim();
      const rulesStr = rulesIdx !== -1 ? row[rulesIdx].toString() : "";
      
      // Normalize rules: lowercase and trimmed for safer comparison
      const normalizedRules = rulesStr.split(',').map(r => r.trim().toLowerCase());
      
      map[nameKey] = {
        guide: guideIdx !== -1 ? row[guideIdx] : "",
        vendor: vendorIdx !== -1 ? row[vendorIdx] : "",
        rules: normalizedRules
      };
    }
  }
  return map;
}

/**
 * Mendapatkan konfigurasi dari sheet Config
 * @param {string} key - Config key
 * @param {string} defaultValue - Default value jika tidak ditemukan
 * @returns {string}
 */
function getConfig(key, defaultValue = '') {
  try {
    const targetKey = key.toString().trim();
    if (!_configCache) {
      _configCache = {};
      const sheet = getSheet(SHEET_CONFIG);
      const data = sheet.getDataRange().getValues();
      // Skip header row
      for (let i = 1; i < data.length; i++) {
        const currentKey = (data[i][0] || "").toString().trim();
        if (currentKey) {
          _configCache[currentKey] = (data[i][1] !== undefined && data[i][1] !== null) ? data[i][1].toString().trim() : '';
        }
      }
    }
    return (_configCache[targetKey] !== undefined) ? _configCache[targetKey] : defaultValue;
  } catch (e) {
    Logger.log(`Error getConfig(${key}): ${e.message}`);
    return defaultValue;
  }
}

/**
 * Mendapatkan URL Web App yang stabil dari Config
 * Jika tidak ditemukan di Config, baru menggunakan ScriptApp.getService().getUrl()
 */
function getWebAppUrl() {
  const frontendUrl = getConfig('FRONTEND_URL').toString().trim();
  if (frontendUrl && frontendUrl !== '') {
    return frontendUrl.replace(/\/+$/, '');
  }
  
  const configUrl = getConfig('WEB_APP_URL').toString().trim();
  if (configUrl && configUrl !== '') {
    // Pastikan tidak ada slash di akhir agar tidak double saat digunakan dengan ?renewal_id
    return configUrl.replace(/\/+$/, '');
  }
  return ScriptApp.getService().getUrl();
}

/**
 * Mendapatkan durasi sesi dalam detik (dari Config dalam menit)
 */
function getSessionDuration() {
  const mins = Number(getConfig('SESSION_DURATION'));
  return mins * 60;
}

