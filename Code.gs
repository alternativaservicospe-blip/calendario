/**
 * ═══════════════════════════════════════════════════════════════
 *  CALENDÁRIO CONDOMINIAL — Google Apps Script  v3
 *  Banco de dados na nuvem via Google Sheets + Google Drive
 *
 *  APÓS ATUALIZAR ESTE CÓDIGO:
 *  1. Clique em "Executar" > "setupSheets"
 *  2. Clique em "Implantar" > "Gerenciar implantações" > ✏ Editar
 *     Mude a versão para "Nova versão" e salve.
 *
 *  HISTÓRICO DO CHAT: mantido por 4 dias. Limpeza automática
 *  acontece a cada nova mensagem E diariamente via trigger.
 * ═══════════════════════════════════════════════════════════════
 */

var SHEET_EVENTOS      = 'Eventos';
var SHEET_SOLICITACOES = 'Solicitacoes';
var SHEET_PARCEIROS    = 'Parceiros';
var SHEET_CHAT         = 'Chat';
var SHEET_GALERIA      = 'Galeria';
var HORAS_HISTORICO    = 48; // horas de histórico do chat (48h)

var EV_COLS = [
  'id','title','organizador','category','subcategory','date','time',
  'modalidade','local','cidade','estado','desc','publico','vagas',
  'valor','inscricao','instagram','site','patrocinadores','apoiadoras',
  'contato','banner','status','certificado','recorrente','createdAt'
];

var PART_COLS = ['id','name','type','link','logo'];
var CHAT_COLS = ['id','eventId','name','email','phone','message','createdAt'];
var GAL_COLS  = ['id','title','url','createdAt'];


// ─── SETUP ────────────────────────────────────────────────────
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // Eventos e Solicitações
  [SHEET_EVENTOS, SHEET_SOLICITACOES].forEach(function(name) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(EV_COLS);
      sh.getRange(1,1,1,EV_COLS.length).setBackground('#0B2D6E').setFontColor('#FFF').setFontWeight('bold');
      sh.setFrozenRows(1);
      sh.setColumnWidth(1,100); sh.setColumnWidth(2,250); sh.setColumnWidth(6,110);
    }
  });

  // Parceiros
  var psh = ss.getSheetByName(SHEET_PARCEIROS);
  if (!psh) psh = ss.insertSheet(SHEET_PARCEIROS);
  if (psh.getLastRow() === 0) {
    psh.appendRow(PART_COLS);
    psh.getRange(1,1,1,PART_COLS.length).setBackground('#0B2D6E').setFontColor('#FFF').setFontWeight('bold');
    psh.setFrozenRows(1);
  }

  // Galeria
  var galsh = ss.getSheetByName(SHEET_GALERIA);
  if (!galsh) {
    galsh = ss.insertSheet(SHEET_GALERIA);
    galsh.appendRow(GAL_COLS);
    galsh.getRange(1,1,1,GAL_COLS.length).setBackground('#0B2D6E').setFontColor('#FFF').setFontWeight('bold');
    galsh.setFrozenRows(1);
    galsh.setColumnWidth(3, 400); // coluna url
  }

  // Chat — cria ou atualiza cabeçalho
  var csh = ss.getSheetByName(SHEET_CHAT);
  if (!csh) {
    csh = ss.insertSheet(SHEET_CHAT);
    csh.appendRow(CHAT_COLS);
    csh.getRange(1,1,1,CHAT_COLS.length).setBackground('#0B2D6E').setFontColor('#FFF').setFontWeight('bold');
    csh.setFrozenRows(1);
    csh.setColumnWidth(6,350); // coluna "message"
    csh.setColumnWidth(7,180); // coluna "createdAt"
  } else if (csh.getLastColumn() < CHAT_COLS.length) {
    // Atualiza cabeçalho se tiver menos colunas que o esperado
    csh.getRange(1,1,1,CHAT_COLS.length).setValues([CHAT_COLS]);
    csh.getRange(1,1,1,CHAT_COLS.length).setBackground('#0B2D6E').setFontColor('#FFF').setFontWeight('bold');
  }

  // Pasta no Drive para imagens
  try {
    var folders = DriveApp.getFoldersByName('CalendarioCondominial_Imagens');
    if (!folders.hasNext()) DriveApp.createFolder('CalendarioCondominial_Imagens');
  } catch(e) {}

  // Trigger diário de limpeza do chat (remove anteriores para evitar duplicatas)
  try {
    ScriptApp.getProjectTriggers().forEach(function(t) {
      if (t.getHandlerFunction() === 'cleanupOldMessages') ScriptApp.deleteTrigger(t);
    });
    ScriptApp.newTrigger('cleanupOldMessages').timeBased().everyHours(1).create();
  } catch(e) {}

  SpreadsheetApp.getUi().alert(
    '✅ Configuração concluída! v4\n\n' +
    'Planilhas:\n• Eventos\n• Solicitacoes\n• Parceiros\n• Chat\n\n' +
    'Drive: CalendarioCondominial_Imagens\n' +
    'Galeria: Planilha Galeria\n' +
    'Histórico chat: ' + HORAS_HISTORICO + 'h (limpeza a cada 1 hora)\n\n' +
    'Próximo passo: reimplante o Web App com nova versão.'
  );
}


// ─── GET ──────────────────────────────────────────────────────
function doGet(e) {
  try {
    var params = e.parameter || {};
    var type   = params.type;
    var data;

    if      (type === 'events')   data = getSheetData(SHEET_EVENTOS,      EV_COLS);
    else if (type === 'requests') data = getSheetData(SHEET_SOLICITACOES,  EV_COLS);
    else if (type === 'partners') data = getSheetData(SHEET_PARCEIROS,     PART_COLS);
    else if (type === 'chat')     data = getChatData();
    else if (type === 'gallery')  data = getSheetData(SHEET_GALERIA,       GAL_COLS);
    else                          data = { error: 'Use ?type=events | requests | partners | chat | gallery' };

    return respond(data);
  } catch(err) {
    return respond({ error: err.toString() });
  }
}

// Lê mensagens do chat ordenadas por data (mais antigas primeiro)
function getChatData() {
  var sh = getSheet(SHEET_CHAT);
  if (!sh || sh.getLastRow() < 2) return [];

  var numRows   = sh.getLastRow() - 1;
  // Lê até o número real de colunas disponíveis na planilha
  var numCols   = Math.min(CHAT_COLS.length, sh.getLastColumn());
  var values    = sh.getRange(2, 1, numRows, numCols).getValues();

  var messages = values
    .filter(function(row){ return row[0] !== '' && row[0] !== null; })
    .map(function(row){
      var obj = {};
      CHAT_COLS.forEach(function(col, i){
        var v = (i < numCols) ? row[i] : '';
        // Converte objetos Date do Sheets para ISO string
        if (v instanceof Date) {
          obj[col] = v.toISOString();
        } else {
          obj[col] = (v === '' || v === null || v === undefined) ? null : String(v);
        }
      });
      return obj;
    });

  // Ordena por createdAt (mais antiga → mais nova)
  messages.sort(function(a, b){
    var da = a.createdAt ? new Date(a.createdAt) : 0;
    var db = b.createdAt ? new Date(b.createdAt) : 0;
    return da - db;
  });

  return messages;
}


// ─── POST ─────────────────────────────────────────────────────
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var action  = payload.action;
    var data    = payload.data || {};
    var result  = { ok: false, error: 'Ação desconhecida: ' + action };

    // ── Eventos ────────────────────────────────────
    if (action === 'addEvent') {
      appendRow(SHEET_EVENTOS, data, EV_COLS);
      result = { ok: true };

    } else if (action === 'updateEvent') {
      updateRowById(SHEET_EVENTOS, data.id, data, EV_COLS);
      result = { ok: true };

    } else if (action === 'deleteEvent') {
      deleteRowById(SHEET_EVENTOS, data.id);
      result = { ok: true };

    // ── Solicitações ───────────────────────────────
    } else if (action === 'addRequest') {
      appendRow(SHEET_SOLICITACOES, data, EV_COLS);
      result = { ok: true };

    } else if (action === 'approveRequest') {
      updateRowById(SHEET_SOLICITACOES, data.id, { status: 'approved' }, EV_COLS);
      if (data.eventData) appendRow(SHEET_EVENTOS, data.eventData, EV_COLS);
      result = { ok: true };

    } else if (action === 'rejectRequest') {
      updateRowById(SHEET_SOLICITACOES, data.id, { status: 'rejected' }, EV_COLS);
      result = { ok: true };

    // ── Parceiros ──────────────────────────────────
    } else if (action === 'addPartner') {
      appendRow(SHEET_PARCEIROS, data, PART_COLS);
      result = { ok: true };

    } else if (action === 'updatePartner') {
      updateRowById(SHEET_PARCEIROS, data.id, data, PART_COLS);
      result = { ok: true };

    } else if (action === 'deletePartner') {
      deleteRowById(SHEET_PARCEIROS, data.id);
      result = { ok: true };

    // ── Galeria ────────────────────────────────────
    } else if (action === 'addGallery') {
      appendRow(SHEET_GALERIA, data, GAL_COLS);
      result = { ok: true };

    } else if (action === 'deleteGallery') {
      deleteRowById(SHEET_GALERIA, data.id);
      result = { ok: true };

    // ── Chat ───────────────────────────────────────
    } else if (action === 'addMessage') {
      appendRow(SHEET_CHAT, data, CHAT_COLS);
      cleanupOldMessages(); // Remove mensagens com mais de 4 dias
      result = { ok: true };

    // ── Upload de imagem para o Google Drive ───────
    } else if (action === 'saveImage') {
      var b64raw = (data.base64 || '').replace(/^data:[^;]+;base64,/, '');
      if (!b64raw) {
        result = { ok: false, error: 'base64 vazio' };
      } else {
        var mime  = data.mimeType  || 'image/jpeg';
        var fname = data.fileName  || ('img_' + new Date().getTime() + '.jpg');
        var blob  = Utilities.newBlob(Utilities.base64Decode(b64raw), mime, fname);

        var folders = DriveApp.getFoldersByName('CalendarioCondominial_Imagens');
        var folder  = folders.hasNext() ? folders.next() : DriveApp.createFolder('CalendarioCondominial_Imagens');

        var file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

        var url = 'https://drive.google.com/uc?export=view&id=' + file.getId();
        result = { ok: true, url: url };
      }
    }

    return respond(result);
  } catch(err) {
    return respond({ ok: false, error: err.toString() });
  }
}


// ─── LIMPEZA DO CHAT ──────────────────────────────────────────
// Apaga mensagens mais antigas que DIAS_HISTORICO dias.
// Chamada a cada nova mensagem E diariamente via trigger.
function cleanupOldMessages() {
  var sh = getSheet(SHEET_CHAT);
  if (!sh || sh.getLastRow() < 2) return;

  // Remove mensagens com mais de HORAS_HISTORICO horas (individualmente)
  var cutoff = new Date();
  cutoff.setTime(cutoff.getTime() - HORAS_HISTORICO * 60 * 60 * 1000);

  var createdAtCol = CHAT_COLS.indexOf('createdAt') + 1; // índice 1-based
  var numRows      = sh.getLastRow() - 1;
  if (numRows < 1) return;

  var dates = sh.getRange(2, createdAtCol, numRows, 1).getValues();

  // Percorre de baixo para cima (evita deslocamento de linha)
  for (var i = dates.length - 1; i >= 0; i--) {
    var val     = dates[i][0];
    var msgDate = (val instanceof Date) ? val : new Date(val);
    if (!isNaN(msgDate.getTime()) && msgDate < cutoff) {
      sh.deleteRow(i + 2);
    }
  }
}


// ─── HELPERS ──────────────────────────────────────────────────
function respond(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function getSheetData(sheetName, cols) {
  var sh = getSheet(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  var numRows = sh.getLastRow() - 1;
  var numCols = Math.min(cols.length, sh.getLastColumn());
  var values  = sh.getRange(2, 1, numRows, numCols).getValues();
  return values
    .filter(function(row){ return row[0] !== '' && row[0] !== null; })
    .map(function(row){
      var obj = {};
      cols.forEach(function(col, i){
        var v = (i < numCols) ? row[i] : '';
        if (v instanceof Date) {
          obj[col] = v.toISOString();
        } else {
          obj[col] = (v === '' || v === null || v === undefined) ? null : v;
        }
      });
      return obj;
    });
}

function appendRow(sheetName, data, cols) {
  var sh = getSheet(sheetName);
  if (!sh) return;
  var row = cols.map(function(col){
    var v = data[col];
    return (v === undefined || v === null) ? '' : v;
  });
  sh.appendRow(row);
}

function updateRowById(sheetName, id, updates, cols) {
  var sh = getSheet(sheetName);
  if (!sh || sh.getLastRow() < 2) return;
  var idCol = sh.getRange(2, 1, sh.getLastRow()-1, 1).getValues();
  for (var i = 0; i < idCol.length; i++) {
    if (String(idCol[i][0]) === String(id)) {
      var rowNum = i + 2;
      cols.forEach(function(col, ci){
        if (updates[col] !== undefined)
          sh.getRange(rowNum, ci+1).setValue(updates[col] === null ? '' : updates[col]);
      });
      return;
    }
  }
}

function deleteRowById(sheetName, id) {
  var sh = getSheet(sheetName);
  if (!sh || sh.getLastRow() < 2) return;
  var idCol = sh.getRange(2, 1, sh.getLastRow()-1, 1).getValues();
  for (var i = idCol.length-1; i >= 0; i--) {
    if (String(idCol[i][0]) === String(id)) { sh.deleteRow(i+2); return; }
  }
}
