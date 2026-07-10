/**
 * WALKER — Ranking en Google Sheets
 * Hoja: https://docs.google.com/spreadsheets/d/1zA_ymqecadeFZR2sFIfWfJjEI4Qij96oWZ6HaQey3QM/edit
 *
 * 1. Abre esa hoja > Extensiones > Apps Script
 * 2. Pega este código, guarda
 * 3. Implementar > Nueva implementación > Aplicación web
 *    - Ejecutar como: Yo
 *    - Acceso: Cualquiera
 * 4. Copia la URL /exec en js/scores-config.js
 */

const SPREADSHEET_ID = '1zA_ymqecadeFZR2sFIfWfJjEI4Qij96oWZ6HaQey3QM';
const SHEET_NAME = 'Hoja 1';
const MAX_ENTRIES = 10;

function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.getSheets()[0];
  ensureHeaders_(sheet);
  return sheet;
}

function ensureHeaders_(sheet) {
  const a1 = String(sheet.getRange(1, 1).getValue() || '').toLowerCase();
  const b1 = String(sheet.getRange(1, 2).getValue() || '').toLowerCase();
  if (a1 !== 'nombre' || b1 !== 'puntuacion') {
    sheet.getRange(1, 1, 1, 2).setValues([['nombre', 'puntuacion']]);
  }
}

function readAll_() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const rows = sheet.getRange(2, 1, lastRow, 2).getValues();
  return rows
    .map(function (row) {
      return {
        name: String(row[0] || '').trim().substring(0, 8),
        score: parseInt(row[1], 10) || 0,
      };
    })
    .filter(function (e) { return e.name && e.score >= 0; })
    .sort(function (a, b) { return b.score - a.score; });
}

function writeTop10_(entries) {
  const sheet = getSheet_();
  const top = entries.slice(0, MAX_ENTRIES);

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow(), 2).clearContent();
  }

  if (top.length > 0) {
    const values = top.map(function (e) { return [e.name, e.score]; });
    sheet.getRange(2, 1, 1 + top.length, 2).setValues(values);
  }

  return top;
}

function getTop10_() {
  return readAll_().slice(0, MAX_ENTRIES);
}

function addScore_(name, score) {
  const cleanName = String(name || '').trim().substring(0, 8).toUpperCase();
  const cleanScore = parseInt(score, 10);
  if (!cleanName || isNaN(cleanScore) || cleanScore < 0) {
    throw new Error('Datos inválidos');
  }

  const entries = readAll_();
  entries.push({ name: cleanName, score: cleanScore });
  entries.sort(function (a, b) { return b.score - a.score; });
  return writeTop10_(entries);
}

function jsonResponse_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'list';
    if (action === 'list') {
      return jsonResponse_(getTop10_());
    }
    if (action === 'add') {
      var leaderboard = addScore_(e.parameter.name, e.parameter.score);
      return jsonResponse_({ ok: true, leaderboard: leaderboard });
    }
    return jsonResponse_({ error: 'Acción desconocida' });
  } catch (err) {
    return jsonResponse_({ error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents
      ? JSON.parse(e.postData.contents)
      : {};

    if (body.action === 'add') {
      const leaderboard = addScore_(body.name, body.score);
      return jsonResponse_({ ok: true, leaderboard: leaderboard });
    }

    return jsonResponse_({ error: 'Acción desconocida' });
  } catch (err) {
    return jsonResponse_({ error: String(err) });
  }
}
