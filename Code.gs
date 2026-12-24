var CONFIG = {
  SPREADSHEET_ID: "1zpK7Np88gSnynwTlyspA_rssavglgJ1hTXssgEdpZRI",
  ALLOWED_SHEETS: ["25th", "26th", "27th"]
};

function doGet() {
  return jsonOutput_({
    success: false,
    error: "Use the staff lookup form to search."
  });
}

function doPost(e) {
  try {
    var parameters = e && e.parameter ? e.parameter : {};
    var configuredPin = PropertiesService.getScriptProperties().getProperty("STAFF_PIN");
    var suppliedPin = String(parameters.pin || "");

    if (!configuredPin || configuredPin.length < 16) {
      return jsonOutput_({
        success: false,
        error: "The staff access code is not configured securely. Set STAFF_PIN to a random code of at least 16 characters."
      });
    }

    if (suppliedPin !== configuredPin) {
      return jsonOutput_({
        success: false,
        error: "Incorrect staff access code."
      });
    }

    var sheetName = String(parameters.sheet || "").trim();
    var searchNumber = normalizeTelephone_(parameters.telephone);

    if (CONFIG.ALLOWED_SHEETS.indexOf(sheetName) === -1) {
      return jsonOutput_({
        success: false,
        error: "Choose a valid guest list."
      });
    }

    if (!searchNumber) {
      return jsonOutput_({
        success: false,
        error: "Enter a telephone number."
      });
    }

    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error("Configured sheet tab was not found: " + sheetName);
    }

    var lastRow = sheet.getLastRow();
    var lastColumn = sheet.getLastColumn();

    if (lastRow < 1 || lastColumn < 1) {
      throw new Error("The selected sheet is empty.");
    }

    var values = sheet.getRange(1, 1, lastRow, lastColumn).getDisplayValues();
    var headers = values[0].map(normalizeHeader_);
    var telephoneIndex = headers.indexOf("telno");
    var nameIndex = headers.indexOf("name");
    var tableIndex = headers.indexOf("tableno");
    var remarksIndex = headers.indexOf("remarks");

    if (telephoneIndex === -1 || nameIndex === -1 || tableIndex === -1) {
      throw new Error('Required headers are "Tel no", "Name", and "Table no".');
    }

    var guest = null;

    values.slice(1).forEach(function (row) {
      var rowTelephone = row[telephoneIndex];

      if (normalizeTelephone_(rowTelephone) !== searchNumber) {
        return;
      }

      if (!guest) {
        guest = {
          name: row[nameIndex].trim(),
          telephone: rowTelephone.trim(),
          seatingNumbers: [],
          remarks: []
        };
      }

      if (!guest.name && row[nameIndex].trim()) {
        guest.name = row[nameIndex].trim();
      }

      addUnique_(guest.seatingNumbers, row[tableIndex]);

      if (remarksIndex !== -1) {
        addUnique_(guest.remarks, row[remarksIndex]);
      }
    });

    if (guest) {
      guest.paxCount = guest.remarks.join(", ");
    }

    return jsonOutput_({
      success: true,
      guests: guest ? [guest] : []
    });
  } catch (error) {
    console.error(error);
    return jsonOutput_({
      success: false,
      error: "The lookup could not be completed. Contact your event administrator."
    });
  }
}

function normalizeTelephone_(value) {
  return String(value == null ? "" : value).replace(/\D/g, "");
}

function normalizeHeader_(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function addUnique_(list, value) {
  var item = String(value == null ? "" : value).trim();

  if (item && list.indexOf(item) === -1) {
    list.push(item);
  }
}

function jsonOutput_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
