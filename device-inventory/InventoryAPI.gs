// --- CONFIGURATION ---
const INVENTORY_SS_ID = "1EPMkVk4feQXMDDZEcl3cnIg9HsoJQS7241xrW8wVRgc"; // ID dari Spreadsheet baru

function doGet(e) {
  try {
    const ss = SpreadsheetApp.openById(INVENTORY_SS_ID);
    const sheet = ss.getSheetByName("Devices");
    if (!sheet) return createJSON({ success: false, message: "Sheet not found" });

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const rows = data.slice(1);

    const result = rows.map(row => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = row[i]);
      return obj;
    });

    return createJSON({ success: true, data: result });
  } catch (err) {
    return createJSON({ success: false, message: err.toString() });
  }
}

function doPost(e) {
  try {
    const contents = e.postData.contents;
//    logToSheet("Incoming Request", contents); // Create a 'DebugLog' sheet to see this
    const data = JSON.parse(contents);
    const path = data.path || "";
    
    let response;
    if (path === "record-activity") {
      response = syncInventory(data);
    } else if (path === "command-feedback") {
      response = handleCommandFeedback(data);
    } else if (path === "record-debug") {
      logToSheet(data.action || "Debug", data.payload || data);
      response = { success: true };
    } else if (path === "update-command") {
      response = updateDeviceCommand(data);
    } else {
      response = { success: false, message: "Endpoint not found: " + path };
    }
    
    return createJSON(response);
  } catch (err) {
    return createJSON({ success: false, message: err.toString() });
  }
}

function syncInventory(data) {
  try {
    const ss = SpreadsheetApp.openById(INVENTORY_SS_ID);
    const hostname = data.name || data.hostname || "Unknown";
    
    // 1. Sync Device Info & Fetch Pending Command
    const pendingCommand = syncDeviceDetails(ss, data, hostname);
    
    // 2. Sync Software List (If provided)
    if (data.softwareList && Array.isArray(data.softwareList)) {
      syncSoftwareDetails(ss, data.softwareList, hostname, data.uuid || "");
    }
    
    return { 
      success: true, 
      timestamp: new Date(),
      pendingCommand: pendingCommand || null 
    };
  } catch (err) {
    console.error("syncInventory error:", err);
    return { success: false, message: err.toString() };
  }
}

function syncDeviceDetails(ss, data, hostname) {
  let sheet = ss.getSheetByName("Devices");
  const headers = [
    "name", "status", "operating_system_name", "processor_type", "number_of_processors", 
    "memory_total_size", "memory_slot_count", "manufacturer", "model", "serial_number", 
    "uuid", "bios_version", "bios_date", "type", "ip_addresses", "mac_addresses", 
    "last_user", "anydesk_id", "teamviewer_id", "rustdesk_id", "pending_command", "inserted_at", "updated_at", "last_command_result"
  ];
  
  if (!sheet) {
    sheet = ss.insertSheet("Devices");
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#f3f3f3");
    sheet.setFrozenRows(1);
  }
  
  const existingData = sheet.getDataRange().getValues();
  let rowIndex = -1;
  const uuidIdx = headers.indexOf("uuid");
  const incomingUuid = String(data.uuid || "").trim().toLowerCase();
  
  if (incomingUuid && uuidIdx !== -1) {
    for (let i = 1; i < existingData.length; i++) {
      if (String(existingData[i][uuidIdx]).trim().toLowerCase() === incomingUuid) {
        rowIndex = i + 1;
        break;
      }
    }
  }
  
  const now = new Date();
  const rowValues = headers.map(h => {
    if (h === "inserted_at" && rowIndex !== -1) return existingData[rowIndex-1][headers.indexOf("inserted_at")];
    if (h === "inserted_at") return now;
    if (h === "updated_at") return now;
    
    // Preserve last_command_result if not provided in heartbeat
    if (h === "last_command_result" && rowIndex !== -1 && !data[h]) {
      const colIdx = headers.indexOf("last_command_result");
      return existingData[rowIndex - 1][colIdx] || "";
    }
    
    return data[h] || "";
  });
  
  // Handle Pending Command (Fetch and Clear)
  let pendingCommand = "";
  const cmdIdx = headers.indexOf("pending_command");
  if (rowIndex !== -1 && cmdIdx !== -1) {
    pendingCommand = existingData[rowIndex - 1][cmdIdx];
    // If there's a command, clear it from the sheet after fetching
    if (pendingCommand && pendingCommand.toString().trim() !== "") {
      sheet.getRange(rowIndex, cmdIdx + 1).setValue(""); 
    }
  }

  if (rowIndex !== -1) {
    sheet.getRange(rowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
  
  return pendingCommand;
}

function syncSoftwareDetails(ss, swList, hostname, uuid) {
  // --- A. Master Software Table ---
  let sheetSW = ss.getSheetByName("Software");
  if (!sheetSW) {
    sheetSW = ss.insertSheet("Software");
    sheetSW.appendRow(["software_id", "name", "vendor"]);
    sheetSW.getRange(1, 1, 1, 3).setFontWeight("bold").setBackground("#f3f3f3");
  }
  
  const swMaster = sheetSW.getDataRange().getValues();
  const swMap = {}; // name -> id
  swMaster.forEach(row => swMap[row[1]] = row[0]);
  
  // Update Master if new software found
  swList.forEach(sw => {
    if (!swMap[sw.name]) {
      const newId = "SW-" + Utilities.getUuid().split("-")[0].toUpperCase();
      sheetSW.appendRow([newId, sw.name, sw.vendor || "Unknown"]);
      swMap[sw.name] = newId;
    }
  });
  
  // --- B. InstalledSW Table ---
  let sheetInst = ss.getSheetByName("InstalledSW");
  if (!sheetInst) {
    sheetInst = ss.insertSheet("InstalledSW");
    sheetInst.appendRow(["uuid", "hostname", "software_id", "name_found", "version", "install_date", "updated_at"]);
    sheetInst.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#f3f3f3");
  }
  
  // Clear old records for this hostname
  const instData = sheetInst.getDataRange().getValues();
  const rowsToKeep = [instData[0]]; // Header
  const incomingUuidStr = String(uuid).toLowerCase();

  for (let i = 1; i < instData.length; i++) {
    const rowUuid = String(instData[i][0]).toLowerCase();
    if (rowUuid !== incomingUuidStr && rowUuid !== "") {
      rowsToKeep.push(instData[i]);
    }
  }
  
  // Add new records
  const now = new Date();
  swList.forEach(sw => {
    rowsToKeep.push([
      uuid,
      hostname,
      swMap[sw.name],
      sw.name,
      sw.version || "N/A",
      sw.installDate || "N/A",
      now
    ]);
  });
  
  // Refill sheet
  sheetInst.clearContents();
  sheetInst.getRange(1, 1, rowsToKeep.length, rowsToKeep[0].length).setValues(rowsToKeep);
}

function updateDeviceCommand(data) {
  try {
    const ss = SpreadsheetApp.openById(INVENTORY_SS_ID);
    const sheet = ss.getSheetByName("Devices");
    if (!sheet) return { success: false, message: "Sheet not found" };

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const uuidIdx = headers.indexOf("uuid");
    const cmdIdx = headers.indexOf("pending_command");
    const updateIdx = headers.indexOf("updated_at");

    if (uuidIdx === -1 || cmdIdx === -1) return { success: false, message: "Required columns missing" };

    const uuids = Array.isArray(data.uuids) ? data.uuids : [data.uuid];
    const incomingUuids = uuids.map(u => String(u || "").trim().toLowerCase());
    const existingData = sheet.getDataRange().getValues();
    
    let updatedCount = 0;
    for (let i = 1; i < existingData.length; i++) {
      const rowUuid = String(existingData[i][uuidIdx]).trim().toLowerCase();
      if (incomingUuids.indexOf(rowUuid) !== -1) {
        sheet.getRange(i + 1, cmdIdx + 1).setValue(data.command || "");
        updatedCount++;
      }
    }

    if (updatedCount > 0) return { success: true, updatedCount: updatedCount };
    return { success: false, message: "No matching devices found" };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function handleCommandFeedback(data) {
  try {
    const ss = SpreadsheetApp.openById(INVENTORY_SS_ID);
    const sheet = ss.getSheetByName("Devices");
    if (!sheet) return { success: false, message: "Sheet not found" };

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const uuidIdx = headers.indexOf("uuid");
    const resultIdx = headers.indexOf("last_command_result");
    const updateIdx = headers.indexOf("updated_at");
    
    const incomingUuid = String(data.uuid || "").trim().toLowerCase();
    const existingData = sheet.getDataRange().getValues();
    let rowIndex = -1;

    for (let i = 1; i < existingData.length; i++) {
      if (String(existingData[i][uuidIdx]).trim().toLowerCase() === incomingUuid) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex !== -1) {
      if (resultIdx !== -1) sheet.getRange(rowIndex, resultIdx + 1).setValue(data.result || "");
      if (updateIdx !== -1) sheet.getRange(rowIndex, updateIdx + 1).setValue(new Date());
      return { success: true };
    }
    return { success: false, message: "Device not found" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function createJSON(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function logToSheet(action, data) {
  try {
    const ss = SpreadsheetApp.openById(INVENTORY_SS_ID);
    let logSheet = ss.getSheetByName("DebugLog");
    if (!logSheet) {
      logSheet = ss.insertSheet("DebugLog");
      logSheet.appendRow(["Timestamp", "Action", "Data"]);
    }
    logSheet.appendRow([new Date(), action, typeof data === 'object' ? JSON.stringify(data) : data]);
  } catch (e) {}
}
