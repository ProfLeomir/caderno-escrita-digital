/**
 * BACKEND DO CADERNO DE ESCRITA DIGITAL (ESTILO XOURNAL++) — PROF. LEOMIR
 * Salva TUDO (índice de cadernos/tópicos e dados vetoriais das folhas de escrita)
 * DENTRO DA PRÓPRIA PLANILHA GOOGLE, dividindo automaticamente em blocos de 45.000 caracteres.
 *
 * COMO CONFIGURAR NO GOOGLE APPS SCRIPT:
 * 1. Crie uma nova Planilha Google no seu Drive (ex: "Backend Escrita Caderno").
 * 2. Vá em Extensões > Apps Script.
 * 3. Apague o código existente, cole todo este código e salve (Ctrl+S).
 * 4. Clique em "Implantar" > "Nova implantação".
 * 5. Tipo: "App da Web".
 *    - Executar como: "Eu" (seu e-mail)
 *    - Quem pode acessar: "Qualquer pessoa"
 * 6. Clique em "Implantar", autorize as permissões e copie a URL do App da Web (/exec).
 * 7. Cole essa URL nas configurações do site leomir.com.br/escrita (ou no código APPS_SCRIPT_URL).
 */

const SHEET_INDEX = "Indice";
const SHEET_PAGES = "Paginas";
const CHUNK_SIZE = 45000;

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

function splitChunks_(str) {
  const chunks = [];
  for (let i = 0; i < str.length; i += CHUNK_SIZE) {
    chunks.push(str.slice(i, i + CHUNK_SIZE));
  }
  return chunks.length ? chunks : [""];
}

function findRowById_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function writeChunkedRow_(sheet, id, metaCols, jsonObj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const payload = JSON.stringify(jsonObj);
    const chunks = splitChunks_(payload);
    const rowValues = [id].concat(metaCols).concat(chunks);
    const neededCols = rowValues.length;

    let rowIdx = findRowById_(sheet, id);
    if (rowIdx === -1) {
      rowIdx = sheet.getLastRow() + 1;
    } else {
      const maxCols = sheet.getMaxColumns();
      if (maxCols > neededCols) {
        sheet.getRange(rowIdx, neededCols + 1, 1, maxCols - neededCols).clearContent();
      }
    }
    sheet.getRange(rowIdx, 1, 1, neededCols).setValues([rowValues]);
    return chunks.length;
  } finally {
    lock.releaseLock();
  }
}

function readChunkedRow_(sheet, id, metaCount) {
  const rowIdx = findRowById_(sheet, id);
  if (rowIdx === -1) return null;
  const lastCol = sheet.getLastColumn();
  const startCol = 1 + 1 + metaCount; // ID + metaCols
  if (lastCol < startCol) return null;
  const vals = sheet.getRange(rowIdx, startCol, 1, lastCol - startCol + 1).getValues()[0];
  const joined = vals.map(v => (v === null || v === undefined) ? "" : String(v)).join("");
  if (!joined) return null;
  try {
    return JSON.parse(joined);
  } catch (e) {
    return null;
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || "ping";

    if (action === "ping") {
      const ssName = SpreadsheetApp.getActiveSpreadsheet().getName();
      return jsonOut_({ ok: true, service: "EscritaCadernoSheets", spreadsheet: ssName });
    }

    if (action === "get_index") {
      const sheet = getOrCreateSheet_(SHEET_INDEX, ["Chave", "AtualizadoEm", "Bloco_1"]);
      const indexObj = readChunkedRow_(sheet, "escrita_index", 1);
      return jsonOut_({ ok: true, index: indexObj });
    }

    if (action === "get_page") {
      const id = String(params.id || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (!id) return jsonOut_({ ok: false, error: "ID ausente" });
      const sheet = getOrCreateSheet_(SHEET_PAGES, ["ID", "Titulo", "AtualizadoEm", "Bloco_1"]);
      const pageObj = readChunkedRow_(sheet, id, 2);
      return jsonOut_({ ok: true, id: id, page: pageObj });
    }

    return jsonOut_({ ok: false, error: "Ação GET desconhecida: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);
    const action = body.action || "";
    const nowIso = new Date().toISOString();

    if (action === "save_index") {
      if (!body.index) return jsonOut_({ ok: false, error: "Campo 'index' ausente" });
      const sheet = getOrCreateSheet_(SHEET_INDEX, ["Chave", "AtualizadoEm", "Bloco_1"]);
      const chunks = writeChunkedRow_(sheet, "escrita_index", [nowIso], body.index);
      return jsonOut_({ ok: true, saved: "index", chunks: chunks });
    }

    if (action === "save_page") {
      const id = String(body.id || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (!id || !body.page) return jsonOut_({ ok: false, error: "Campos 'id' ou 'page' ausentes" });
      const sheet = getOrCreateSheet_(SHEET_PAGES, ["ID", "Titulo", "AtualizadoEm", "Bloco_1"]);
      const title = String(body.page.title || id);
      const chunks = writeChunkedRow_(sheet, id, [title, nowIso], body.page);
      return jsonOut_({ ok: true, saved: id, chunks: chunks });
    }

    if (action === "delete_page") {
      const id = String(body.id || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (!id) return jsonOut_({ ok: false, error: "Campo 'id' ausente" });
      const sheet = getOrCreateSheet_(SHEET_PAGES, ["ID", "Titulo", "AtualizadoEm", "Bloco_1"]);
      const rowIdx = findRowById_(sheet, id);
      if (rowIdx !== -1) sheet.deleteRow(rowIdx);
      return jsonOut_({ ok: true, deleted: id, removed: rowIdx !== -1 ? 1 : 0 });
    }

    return jsonOut_({ ok: false, error: "Ação POST desconhecida: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
