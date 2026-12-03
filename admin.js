// =====================================
// CONFIGURAÇÃO
// =====================================
// Mesma URL do Apps Script usada no site dos clientes. Vazio = modo demonstração.
const SCRIPT_URL = "";
// Senha de acesso ao painel (conferida aqui mesmo, sem servidor).
const SENHA_ADMIN = "13072008";
const PRAZO_ESTOQUE = 2;         // dias para separar e enviar uma vela do estoque
const PRAZO_PERSONALIZADA = 10;  // dias para criar e produzir uma vela sob encomenda
const STATUS = ["Novo", "A combinar", "Em produção", "Pronto", "Entregue", "Cancelado"];

const $ = id => document.getElementById(id);
const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const encerrado = p => p.status === "Entregue" || p.status === "Cancelado";

let senha = "";
let pedidos = [];

function demo() {
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    return [
        { id: 1, status: "Novo", tipo: "personalizada", cheiro: "Café passado na casa da vó", lembranca: "Manhãs de domingo na cozinha dela.", qtd: 2, prazo: d(8), nome: "Ana Souza", contato: "11999990001", cartao: "Para a mamãe", valor: "", obs: "" },
        { id: 2, status: "Em produção", tipo: "estoque", fragrancia: "Doce Infância", qtd: 3, prazo: d(3), nome: "Bruno Lima", contato: "bruno@email.com", valor: 606.18, obs: "" },
        { id: 3, status: "Pronto", tipo: "estoque", fragrancia: "Minha Paz", qtd: 1, prazo: d(-1), nome: "Carla Dias", contato: "11999990003", valor: 202.06, obs: "" },
        { id: 4, status: "Novo", tipo: "estoque", fragrancia: "Verão Inesquecível", qtd: 2, prazo: d(20), nome: "Diego Reis", contato: "11999990004", valor: 404.12, obs: "" }
    ];
}

function dataBR(iso) { return iso ? new Date(iso + "T00:00:00").toLocaleDateString("pt-BR") : "sem data"; }

// Urgência = dias até a entrega menos os dias que a produção leva
function urgencia(p) {
    if (encerrado(p)) return { n: 9, c: "concluido", t: "Concluído", d: "" };
    if (!p.prazo) return { n: 5, c: "semdata", t: "Sem data", d: "Pedir a data de entrega ao cliente" };
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const falta = Math.round((new Date(p.prazo + "T00:00:00") - hoje) / 864e5);
    if (p.status === "Pronto") {
        return falta < 0
            ? { n: 0, c: "critico", t: "Atrasado", d: "Pronto, mas a entrega passou há " + (-falta) + " dia(s)", f: falta }
            : { n: 6, c: "pronto", t: "Pronto", d: "Entregar em " + falta + " dia(s)", f: falta };
    }
    const prod = p.tipo === "estoque" ? PRAZO_ESTOQUE : PRAZO_PERSONALIZADA;
    const m = falta - prod;
    const base = "Faltam " + falta + " dia(s) · produção ~" + prod + " dia(s)";
    if (falta < 0) return { n: 0, c: "critico", t: "Atrasado", d: "Entrega prevista há " + (-falta) + " dia(s)", f: falta };
    if (m < 0) return { n: 1, c: "critico", t: "Crítico", d: base + " · já não cabe no prazo", f: falta };
    if (m <= 2) return { n: 2, c: "urgente", t: "Urgente", d: base + " · começar agora", f: falta };
    if (m <= 5) return { n: 3, c: "atencao", t: "Atenção", d: base, f: falta };
    return { n: 4, c: "ok", t: "Tranquilo", d: base, f: falta };
}

function contatoHTML(c) {
    const dig = String(c || "").replace(/\D/g, "");
    if (String(c).includes("@")) return '<a href="mailto:' + esc(c) + '">' + esc(c) + "</a>";
    if (dig.length >= 10) return '<a href="https://wa.me/' + (dig.startsWith("55") ? dig : "55" + dig) + '" target="_blank" rel="noopener">' + esc(c) + "</a>";
    return esc(c);
}

function render() {
    const abertos = pedidos.filter(p => !encerrado(p));
    const urg = abertos.filter(p => urgencia(p).n <= 2).length;
    const aCombinar = abertos.filter(p => p.tipo === "personalizada" && !Number(p.valor)).length;
    const previsto = abertos.reduce((s, p) => s + (Number(p.valor) || 0), 0);
    const prox = abertos.filter(p => p.prazo).map(p => p.prazo).sort()[0];
    $("resumo").innerHTML =
        '<div class="num">Pedidos em aberto<strong>' + abertos.length + "</strong></div>" +
        '<div class="num alerta">Urgentes ou atrasados<strong>' + urg + "</strong></div>" +
        '<div class="num">Valor a combinar<strong>' + aCombinar + "</strong></div>" +
        '<div class="num">A receber (em aberto)<strong>' + brl(previsto) + "</strong></div>" +
        '<div class="num">Próxima entrega<strong>' + (prox ? dataBR(prox) : "-") + "</strong></div>";

    const fs = $("fStatus").value, ft = $("fTipo").value, q = $("busca").value.toLowerCase();
    const vis = pedidos
        .filter(p => (!fs || p.status === fs) && (!ft || p.tipo === ft))
        .filter(p => !q || (p.nome + " " + (p.cheiro || "") + " " + (p.fragrancia || "")).toLowerCase().includes(q))
        .sort((a, b) => { const x = urgencia(a), y = urgencia(b); return x.n - y.n || (x.f ?? 999) - (y.f ?? 999); });

    $("lista").innerHTML = vis.length ? vis.map(cardHTML).join("") : '<p class="vazio">Nenhum pedido encontrado.</p>';
}

function cardHTML(p) {
    const u = urgencia(p);
    const item = p.tipo === "estoque" ? esc(p.fragrancia) : "Sob encomenda: " + esc(p.cheiro);
    const valor = p.valor === "" || p.valor == null ? "" : Number(p.valor);
    return '<article class="card ' + u.c + '" data-id="' + esc(p.id) + '">' +
        '<div><span class="sel">' + u.t + '</span><span class="mut">' + esc(u.d) + "</span></div>" +
        "<h3>" + esc(p.nome) + " · " + item + " × " + esc(p.qtd) + "</h3>" +
        (p.lembranca ? "<p>Lembrança: " + esc(p.lembranca) + "</p>" : "") +
        (p.cartao ? "<p>Cartão: " + esc(p.cartao) + "</p>" : "") +
        '<p class="mut">Entrega prevista: ' + dataBR(p.prazo) + " · Contato: " + contatoHTML(p.contato) + "</p>" +
        '<div class="acoes">' +
        '<div><label>Status</label><select class="st">' + STATUS.map(s => "<option" + (s === p.status ? " selected" : "") + ">" + s + "</option>").join("") + "</select></div>" +
        '<div><label>Valor (R$)</label><input class="vl" type="number" step="0.01" min="0" value="' + valor + '" placeholder="a combinar"></div>' +
        '<div><label>Observações</label><textarea class="ob">' + esc(p.obs) + "</textarea></div>" +
        '<button class="b salvar" type="button">Salvar</button></div></article>';
}

function salvar(card) {
    const p = pedidos.find(x => String(x.id) === card.dataset.id);
    p.status = card.querySelector(".st").value;
    p.valor = card.querySelector(".vl").value;
    p.obs = card.querySelector(".ob").value;
    if (SCRIPT_URL) {
        fetch(SCRIPT_URL, {
            method: "POST", mode: "no-cors", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acao: "atualizar", senha, id: p.id, status: p.status, valor: p.valor, obs: p.obs })
        }).catch(e => alert("Não foi possível salvar: " + e));
    }
    render();
}

async function carregar() {
    if (!SCRIPT_URL) { pedidos = demo(); $("modo").textContent = "Modo demonstração"; render(); return true; }
    try {
        const r = await fetch(SCRIPT_URL + "?senha=" + encodeURIComponent(senha));
        const d = await r.json();
        if (d.erro) return false;
        pedidos = d.map(p => ({ ...p, prazo: String(p.prazo || "").slice(0, 10) }));
        $("modo").textContent = "";
        render();
        return true;
    } catch (e) { alert("Não foi possível carregar os pedidos."); return true; }
}

function mostrar(logado) {
    $("login").classList.toggle("oculto", logado);
    $("painel").classList.toggle("oculto", !logado);
}

$("fStatus").innerHTML = '<option value="">Todos os status</option>' + STATUS.map(s => "<option>" + s + "</option>").join("");
["fStatus", "fTipo"].forEach(i => $(i).addEventListener("change", render));
$("busca").addEventListener("input", render);
$("lista").addEventListener("click", e => { if (e.target.classList.contains("salvar")) salvar(e.target.closest(".card")); });
$("btnAtualizar").addEventListener("click", carregar);
$("btnSair").addEventListener("click", () => { senha = ""; $("senha").value = ""; mostrar(false); });
$("formLogin").addEventListener("submit", async e => {
    e.preventDefault();
    senha = $("senha").value.trim();
    const ok = senha === SENHA_ADMIN && await carregar();
    $("erroLogin").classList.toggle("oculto", ok);
    if (ok) mostrar(true);
});
