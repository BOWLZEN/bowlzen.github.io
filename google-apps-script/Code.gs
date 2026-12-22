const SPREADSHEET_ID = "1IL-ijcVbbEHMBBchm27QdG8aRhIbssKUXUHKPJvPYb8";
const TARGET_SHEET_GID = 1222756752;

const COLUMNS = [
  { key: "createdAt", label: "Date", aliases: ["date", "date commande", "horodatage", "timestamp"] },
  { key: "orderId", label: "N° commande", aliases: ["numero commande", "n commande", "id commande", "order id"] },
  { key: "customer", label: "Client", aliases: ["nom", "nom client", "nom et prenom", "customer", "client"] },
  { key: "phone", label: "Téléphone", aliases: ["telephone", "tel", "phone", "numero telephone"] },
  { key: "address", label: "Adresse", aliases: ["adresse", "address", "adresse livraison"] },
  { key: "items", label: "Articles", aliases: ["articles", "produits", "plats", "details commande", "items", "commande"] },
  { key: "deliveryMode", label: "Mode livraison", aliases: ["mode livraison", "type livraison", "delivery method"] },
  { key: "subtotal", label: "Sous-total (DA)", aliases: ["sous total", "subtotal", "sous-total (da)"] },
  { key: "deliveryFee", label: "Livraison (DA)", aliases: ["frais livraison", "frais de livraison", "delivery fee", "livraison (da)"] },
  { key: "total", label: "Total (DA)", aliases: ["total", "montant total", "total da", "total (da)"] },
  { key: "notes", label: "Instructions", aliases: ["instructions", "note", "notes", "remarques"] },
  { key: "status", label: "Statut", aliases: ["statut", "status", "etat"] }
];

function doGet() {
  return HtmlService.createHtmlOutput("BOWLZEN order receiver is ready.");
}

function doPost(e) {
  var nonce = "";
  try {
    if (!e || !e.parameter || !e.parameter.payload) throw new Error("Requête vide.");
    var data = JSON.parse(e.parameter.payload);
    nonce = safeText_(data.nonce, 100);
    if (safeText_(data.website, 200)) throw new Error("Validation anti-spam.");

    var customer = safeText_(data.customer, 120);
    var phone = safeText_(data.phone, 40);
    var address = safeText_(data.address, 300);
    var notes = safeText_(data.notes, 500);
    var deliveryMode = safeText_(data.deliveryMode, 100);
    if (!customer || !phone || !address) throw new Error("Nom, téléphone et adresse obligatoires.");
    if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 30) {
      throw new Error("La commande ne contient pas d'articles valides.");
    }

    var items = data.items.map(function(item) {
      var name = safeText_(item.name, 100);
      var quantity = Number(item.quantity);
      var unitPrice = Number(item.unitPrice);
      if (!name || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 ||
          !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1000000) {
        throw new Error("Un article contient des données invalides.");
      }
      return { name: name, quantity: quantity, unitPrice: unitPrice };
    });

    var subtotal = items.reduce(function(sum, item) {
      return sum + item.quantity * item.unitPrice;
    }, 0);
    var deliveryFee = Number(data.deliveryFee);
    if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 10000) {
      throw new Error("Frais de livraison invalides.");
    }
    var total = subtotal + deliveryFee;

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
      var sheet = spreadsheet.getSheets().filter(function(s) {
        return s.getSheetId() === TARGET_SHEET_GID;
      })[0];
      if (!sheet) throw new Error("L'onglet cible correspondant au gid fourni est introuvable.");

      var headers = ensureHeaders_(sheet);
      var orderId = "BZ-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd-HHmmss") +
                    "-" + Math.floor(1000 + Math.random() * 9000);
      var itemsText = items.map(function(item) {
        return item.name + " x" + item.quantity + " (" + item.unitPrice + " DA)";
      }).join(" | ");

      var values = {
        createdAt: new Date(),
        orderId: orderId,
        customer: safeCell_(customer),
        phone: safeCell_(phone),
        address: safeCell_(address),
        items: safeCell_(itemsText),
        deliveryMode: safeCell_(deliveryMode),
        subtotal: subtotal,
        deliveryFee: deliveryFee,
        total: total,
        notes: safeCell_(notes),
        status: "Nouvelle"
      };
      var mappedRow = new Array(headers.length).fill("");
      COLUMNS.forEach(function(column) {
        mappedRow[findColumn_(headers, column)] = values[column.key];
      });
      sheet.appendRow(mappedRow);
      sheet.getRange(sheet.getLastRow(), 1, 1, headers.length).setVerticalAlignment("middle");
      return reply_(nonce, true, "Commande enregistrée.", orderId);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return reply_(nonce, false, err && err.message ? err.message : "Erreur inconnue.", "");
  }
}

function ensureHeaders_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var hasHeader = headers.some(function(value) { return String(value).trim() !== ""; });
  if (!hasHeader) {
    headers = COLUMNS.map(function(column) { return column.label; });
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#183a32").setFontColor("#ffffff");
    return headers;
  }
  COLUMNS.forEach(function(column) {
    if (findColumnOrMinusOne_(headers, column) === -1) {
      headers.push(column.label);
      sheet.getRange(1, headers.length).setValue(column.label).setFontWeight("bold").setBackground("#183a32").setFontColor("#ffffff");
    }
  });
  sheet.setFrozenRows(1);
  return headers;
}

function findColumn_(headers, column) {
  var index = findColumnOrMinusOne_(headers, column);
  if (index < 0) throw new Error("Colonne manquante : " + column.label);
  return index;
}
function findColumnOrMinusOne_(headers, column) {
  var aliases = [column.label].concat(column.aliases).map(normalize_);
  for (var i = 0; i < headers.length; i++) {
    if (aliases.indexOf(normalize_(headers[i])) !== -1) return i;
  }
  return -1;
}
function normalize_(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function safeText_(value, maxLength) {
  return String(value == null ? "" : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, maxLength);
}
function safeCell_(value) {
  var text = String(value == null ? "" : value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
function reply_(nonce, ok, message, orderId) {
  var payload = JSON.stringify({source:"bowlzen-sheets", nonce:nonce, ok:ok, message:message, orderId:orderId || ""}).replace(/</g, "\\u003c");
  var html = "<!doctype html><html><body><script>parent.postMessage(" + payload + ", '*');</script></body></html>";
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}