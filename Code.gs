// Google Apps Script: cole em Extensões > Apps Script de uma planilha do Google.
// Depois: Implantar > Nova implantação > App da Web > Acesso: "Qualquer pessoa".
// Copie a URL gerada e cole em SCRIPT_URL (script.js e admin.js).

const SENHA_ADMIN = "troque-esta-senha";

function aba() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let s = planilha.getSheetByName("Pedidos");
  if (!s) {
    s = planilha.insertSheet("Pedidos");
    s.appendRow(["id", "criado", "status", "tipo", "fragrancia", "cheiro", "lembranca", "qtd", "prazo", "nome", "contato", "cartao", "valor", "obs"]);
    s.getRange("B:B").setNumberFormat("@");
    s.getRange("I:I").setNumberFormat("@");
    s.getRange("K:K").setNumberFormat("@");
  }
  return s;
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const s = aba();
  if (d.acao === "novo") {
    const p = d.pedido;
    s.appendRow([p.id, p.criado, "Novo", p.tipo, p.fragrancia, p.cheiro, p.lembranca, p.qtd, p.prazo, p.nome, p.contato, p.cartao, p.valor || "", ""]);
  } else if (d.acao === "atualizar" && d.senha === SENHA_ADMIN) {
    const ids = s.getRange(1, 1, s.getLastRow(), 1).getValues();
    for (let i = 1; i < ids.length; i++) {
      if (String(ids[i][0]) === String(d.id)) {
        s.getRange(i + 1, 3).setValue(d.status);
        s.getRange(i + 1, 13).setValue(d.valor);
        s.getRange(i + 1, 14).setValue(d.obs);
      }
    }
  }
  return ContentService.createTextOutput("ok");
}

function doGet(e) {
  if (e.parameter.senha !== SENHA_ADMIN) return saida({ erro: "senha" });
  const v = aba().getDataRange().getValues();
  const cab = v.shift();
  return saida(v.map(r => Object.fromEntries(cab.map((k, i) => [k, r[i] instanceof Date ? r[i].toISOString() : r[i]]))));
}

function saida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
