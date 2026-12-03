// =====================================
// CONFIGURAÇÃO (opcional)
// =====================================
// Cole aqui a URL do SEU Google Apps Script para receber os pedidos numa planilha.
const SCRIPT_URL = "";
// Número do WhatsApp da loja com DDI e DDD, só números (ex.: 5511999999999).
// Se preencher, o pedido também abre uma mensagem pronta no WhatsApp.
const WHATSAPP = "5511989047453";
// Preço de cada vela das fragrâncias em estoque (sub-encomendas têm valor a combinar).
const PRECO = 202.06;

const form = document.getElementById("formPedido");

if (form) {
    const campoFrag = document.getElementById("campoFrag");
    const campoCheiro = document.getElementById("campoCheiro");
    const aviso = document.getElementById("aviso");
    const lista = document.getElementById("listaPedidos");

    function lerPedidos() {
        try { return JSON.parse(localStorage.getItem("pedidos")) || []; }
        catch (e) { return []; }
    }

    function guardarPedidos(pedidos) {
        try { localStorage.setItem("pedidos", JSON.stringify(pedidos)); }
        catch (e) { console.error(e); }
    }

    function tipoAtual() {
        return form.elements["tipo"].value;
    }

    function alternarTipo() {
        const personalizada = tipoAtual() === "personalizada";
        campoFrag.classList.toggle("oculto", personalizada);
        campoCheiro.classList.toggle("oculto", !personalizada);
        document.getElementById("cheiro").required = personalizada;
        atualizarPreco();
    }

    function atualizarPreco() {
        const caixa = document.getElementById("preco");
        if (tipoAtual() === "personalizada") {
            caixa.textContent = "Valor a combinar: entramos em contato depois de entender o cheiro que você quer.";
            return;
        }
        const qtd = Number(document.getElementById("qtd").value) || 1;
        const brl = function (n) { return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
        caixa.textContent = brl(PRECO) + " por vela · total " + brl(PRECO * qtd);
    }

    function mostrarPedidos() {
        const pedidos = lerPedidos();
        lista.textContent = "";
        if (pedidos.length === 0) {
            const p = document.createElement("p");
            p.textContent = "Você ainda não fez nenhuma encomenda neste aparelho.";
            lista.appendChild(p);
            return;
        }
        pedidos.slice().reverse().forEach(function (pd) {
            const card = document.createElement("div");
            card.className = "pedido";
            const titulo = document.createElement("strong");
            titulo.textContent = pd.tipo === "estoque"
                ? pd.fragrancia
                : "Cheiro sob encomenda: " + pd.cheiro;
            const info = document.createElement("p");
            info.textContent = pd.qtd + " vela(s) · enviado em " + pd.data
                + (pd.prazo ? " · para " + pd.prazo : "");
            card.append(titulo, info);
            lista.appendChild(card);
        });
    }

    function montarTextoZap(pd) {
        let t = "Olá, Lumi Memórias! Quero encomendar " + pd.qtd + " vela(s).\n";
        t += pd.tipo === "estoque"
            ? "Fragrância: " + pd.fragrancia + "\n"
            : "Cheiro: " + pd.cheiro + "\nLembrança: " + pd.lembranca + "\n";
        if (pd.prazo) t += "Para: " + pd.prazo + "\n";
        if (pd.cartao) t += "Cartão: " + pd.cartao + "\n";
        return t + "Nome: " + pd.nome + "\nContato: " + pd.contato;
    }

    form.addEventListener("change", alternarTipo);

    // Pré-seleciona a fragrância vinda da página inicial (?frag=Minha+Paz)
    const frag = new URLSearchParams(window.location.search).get("frag");
    if (frag) document.getElementById("fragrancia").value = frag;

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const qtdPedido = Number(document.getElementById("qtd").value) || 1;
        const pd = {
            id: Date.now(),
            criado: new Date().toISOString().slice(0, 10),
            valor: tipoAtual() === "estoque" ? Math.round(PRECO * qtdPedido * 100) / 100 : "",
            tipo: tipoAtual(),
            fragrancia: document.getElementById("fragrancia").value,
            cheiro: document.getElementById("cheiro").value.trim(),
            lembranca: document.getElementById("lembranca").value.trim(),
            qtd: document.getElementById("qtd").value,
            prazo: document.getElementById("prazo").value,
            nome: document.getElementById("nome").value.trim(),
            contato: document.getElementById("contato").value.trim(),
            cartao: document.getElementById("cartao").value.trim(),
            data: new Date().toLocaleDateString("pt-BR")
        };

        const pedidos = lerPedidos();
        pedidos.push(pd);
        guardarPedidos(pedidos);

        if (SCRIPT_URL) {
            fetch(SCRIPT_URL, {
                method: "POST",
                mode: "no-cors",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ acao: "novo", pedido: pd })
            }).catch(function (erro) { console.error(erro); });
        }

        if (WHATSAPP) {
            window.open("https://wa.me/" + WHATSAPP + "?text="
                + encodeURIComponent(montarTextoZap(pd)), "_blank");
        }

        aviso.textContent = "Encomenda enviada, " + pd.nome.split(" ")[0]
            + "! Entraremos em contato pelo " + pd.contato + ".";
        aviso.classList.remove("oculto");
        form.reset();
        alternarTipo();
        mostrarPedidos();
    });

    alternarTipo();
    mostrarPedidos();
}
