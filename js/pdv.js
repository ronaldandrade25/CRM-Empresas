import { db } from "./firebase.js";

import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ========================= */
/* CONFIG */
/* ========================= */

const ITENS_COLLECTION = "pdv_itens";
const VENDAS_COLLECTION = "pdv_vendas";

/* ========================= */
/* ESTADO */
/* ========================= */

let todosItens = [];
let todasVendas = [];
let carrinho = [];
let tipoFiltroAtual = "produto";

/* ========================= */
/* HELPERS */
/* ========================= */

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

function formatarMoeda(v) {
  return Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function normalizarTexto(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function obterDataVenda(venda) {
  if (venda.criadoEm?.toDate) return venda.criadoEm.toDate();
  if (venda.dataVenda) return new Date(venda.dataVenda);
  return null;
}

function showToast(msg, tipo = "success") {
  const c = $("#toastContainer");
  if (!c) return alert(msg);

  const el = document.createElement("div");
  el.className = `toast ${tipo}`;
  el.innerText = msg;
  c.appendChild(el);

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateX(20px)";
    el.style.transition = "all 0.25s ease";

    setTimeout(() => el.remove(), 250);
  }, 3000);
}

/* ========================= */
/* ELEMENTOS */
/* ========================= */

const grid = $("#pdvProdutosGrid");
const itensEncontrados = $("#pdvItensEncontrados");

const carrinhoBody = $("#pdvCarrinhoBody");
const totalVenda = $("#pdvTotalVenda");

const cliente = $("#pdvClienteVenda");
const vendedor = $("#pdvVendedorVenda");
const pagamento = $("#pdvFormaPagamento");

const filtroMes = $("#pdvFiltroMes");
const filtroTipoVenda = $("#pdvFiltroTipoVenda");
const tabelaVendas = $("#pdvVendasMesBody");

const buscarCodigo = $("#pdvBuscarCodigo");
const buscarNome = $("#pdvBuscarNome");
const selecionarServico = $("#pdvSelecionarServico");

const btnBuscarProduto = $("#btnBuscarProdutoPdv");
const btnLimparBusca = $("#btnLimparBuscaPdv");
const btnFocarBusca = $("#btnFocarBuscaPdv");
const btnNovaVenda = $("#btnNovaVendaPdv");

/* ========================= */
/* INIT */
/* ========================= */

document.addEventListener("DOMContentLoaded", async () => {
  setMesAtual();
  eventos();

  await carregarItens();
  await carregarVendas();

  preencherSelectServicos();
  renderProdutos();
  renderCarrinho();
  renderHistorico();
  atualizarKPIs();
});

/* ========================= */
/* EVENTOS */
/* ========================= */

function eventos() {
  $$(".pdv-mode-tabs .filter-btn").forEach((b) => {
    b.addEventListener("click", () => {
      $$(".pdv-mode-tabs .filter-btn").forEach((x) => x.classList.remove("active"));

      b.classList.add("active");
      tipoFiltroAtual = b.dataset.pdvTipo || "produto";

      renderProdutos();
    });
  });

  buscarNome?.addEventListener("input", renderProdutos);
  buscarCodigo?.addEventListener("input", renderProdutos);

  btnBuscarProduto?.addEventListener("click", renderProdutos);

  btnLimparBusca?.addEventListener("click", limparBusca);

  btnFocarBusca?.addEventListener("click", () => {
    buscarCodigo?.focus();
  });

  selecionarServico?.addEventListener("change", () => {
    const id = selecionarServico.value;
    if (!id) return;

    addCarrinho(id);
    selecionarServico.value = "";
  });

  $("#btnLimparCarrinhoPdv")?.addEventListener("click", limparCarrinho);
  $("#btnFinalizarVendaPdv")?.addEventListener("click", finalizarVenda);

  btnNovaVenda?.addEventListener("click", novaVenda);

  filtroMes?.addEventListener("change", () => {
    renderHistorico();
    atualizarKPIs();
  });

  filtroTipoVenda?.addEventListener("change", renderHistorico);

  document.addEventListener("keydown", (event) => {
    const abaPdvAtiva = $("#tab-pdv")?.classList.contains("active");
    if (!abaPdvAtiva) return;

    if (event.key === "Escape") {
      limparBusca();
    }

    if (event.key === "F2") {
      event.preventDefault();
      novaVenda();
    }

    if (event.key === "Enter") {
      const ativo = document.activeElement;

      if (
        ativo === buscarCodigo ||
        ativo === buscarNome
      ) {
        event.preventDefault();
        renderProdutos();

        const primeiroCard = grid?.querySelector(".pdv-product-card:not(.disabled)");
        if (primeiroCard) addCarrinho(primeiroCard.dataset.id);
      }
    }
  });
}

/* ========================= */
/* FIREBASE */
/* ========================= */

async function carregarItens() {
  try {
    const snap = await getDocs(collection(db, ITENS_COLLECTION));

    todosItens = snap.docs.map((d) => ({
      id: d.id,
      ...d.data()
    }));
  } catch (error) {
    console.error("Erro ao carregar itens do PDV:", error);
    showToast("Erro ao carregar produtos e serviços.", "error");
  }
}

async function carregarVendas() {
  try {
    const snap = await getDocs(collection(db, VENDAS_COLLECTION));

    todasVendas = snap.docs.map((d) => ({
      id: d.id,
      ...d.data()
    }));
  } catch (error) {
    console.error("Erro ao carregar vendas:", error);
    showToast("Erro ao carregar vendas.", "error");
  }
}

/* ========================= */
/* BUSCA / PRODUTOS */
/* ========================= */

function preencherSelectServicos() {
  if (!selecionarServico) return;

  const servicos = todosItens.filter((item) => item.tipo === "servico");

  selecionarServico.innerHTML = `
    <option value="">Selecione um serviço</option>
    ${servicos
      .map((item) => {
        return `
          <option value="${item.id}">
            ${item.nome || "Serviço"} - ${formatarMoeda(item.preco)}
          </option>
        `;
      })
      .join("")}
  `;
}

function limparBusca() {
  if (buscarCodigo) buscarCodigo.value = "";
  if (buscarNome) buscarNome.value = "";
  if (selecionarServico) selecionarServico.value = "";

  renderProdutos();

  setTimeout(() => {
    buscarCodigo?.focus();
  }, 50);
}

function renderProdutos() {
  if (!grid) return;

  const nome = normalizarTexto(buscarNome?.value);
  const codigo = normalizarTexto(buscarCodigo?.value);

  let lista = todosItens.filter((i) => i.tipo === tipoFiltroAtual);

  if (nome) {
    lista = lista.filter((i) => {
      return (
        normalizarTexto(i.nome).includes(nome) ||
        normalizarTexto(i.categoria).includes(nome) ||
        normalizarTexto(i.descricao).includes(nome)
      );
    });
  }

  if (codigo) {
    lista = lista.filter((i) => normalizarTexto(i.codigo).includes(codigo));
  }

  if (!nome && !codigo) {
    lista = lista.slice(0, 12);
  }

  if (itensEncontrados) {
    itensEncontrados.textContent = `${lista.length} itens`;
  }

  if (!lista.length) {
    grid.innerHTML = `
     
    `;
    return;
  }

  grid.innerHTML = lista
    .map((i) => {
      const estoque = Number(i.estoque || 0);
      const semEstoque = i.tipo === "produto" && estoque <= 0;

      return `
        <div class="pdv-product-card ${semEstoque ? "disabled" : ""}" data-id="${i.id}">
          <div class="pdv-product-top">
            <small>${i.codigo || "Sem código"}</small>
            <small>${i.tipo === "servico" ? "Serviço" : "Produto"}</small>
          </div>

          <h5>${i.nome || "Item sem nome"}</h5>

          <span>${i.categoria || "Sem categoria"}</span>

          <strong>${formatarMoeda(i.preco)}</strong>

          ${
            i.tipo === "produto"
              ? `<span class="pdv-stock">Estoque: ${estoque}</span>`
              : `<span class="pdv-stock">Venda por serviço</span>`
          }
        </div>
      `;
    })
    .join("");

  grid.querySelectorAll(".pdv-product-card").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.classList.contains("disabled")) {
        showToast("Produto sem estoque.", "error");
        return;
      }

      addCarrinho(el.dataset.id);
    });
  });
}

/* ========================= */
/* CARRINHO */
/* ========================= */

function addCarrinho(id) {
  const item = todosItens.find((i) => i.id === id);

  if (!item) {
    showToast("Item não encontrado.", "error");
    return;
  }

  const existente = carrinho.find((i) => i.id === id);
  const estoque = Number(item.estoque || 0);

  if (item.tipo === "produto") {
    const qtdAtual = existente ? Number(existente.qtd || 0) : 0;

    if (qtdAtual + 1 > estoque) {
      showToast("Quantidade maior que o estoque disponível.", "error");
      return;
    }
  }

  if (existente) {
    existente.qtd += 1;
    existente.total = existente.qtd * existente.preco;
  } else {
    carrinho.push({
      id: item.id,
      codigo: item.codigo || "",
      nome: item.nome || "Item",
      preco: Number(item.preco || 0),
      custo: Number(item.custo || 0),
      qtd: 1,
      total: Number(item.preco || 0),
      tipo: item.tipo || "produto"
    });
  }

  renderCarrinho();
  showToast("Item adicionado ao carrinho.");
}

function renderCarrinho() {
  if (!carrinhoBody || !totalVenda) return;

  if (!carrinho.length) {
    carrinhoBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-table">Nenhum item adicionado.</td>
      </tr>
    `;

    totalVenda.textContent = formatarMoeda(0);
    return;
  }

  carrinhoBody.innerHTML = carrinho
    .map((i) => {
      return `
        <tr>
          <td>
            <strong>${i.nome}</strong>
            <small style="display:block;color:#999;">${i.codigo || ""}</small>
          </td>

          <td>${i.tipo === "servico" ? "Serviço" : "Produto"}</td>

          <td>
            <div class="pdv-cart-qtd">
              <button type="button" class="icon-action-btn" data-qtd-minus="${i.id}">
                <i class='bx bx-minus'></i>
              </button>

              <input 
                type="number" 
                class="pdv-qtd-input" 
                min="1" 
                value="${i.qtd}" 
                data-qtd-input="${i.id}"
              />

              <button type="button" class="icon-action-btn" data-qtd-plus="${i.id}">
                <i class='bx bx-plus'></i>
              </button>
            </div>
          </td>

          <td>${formatarMoeda(i.preco)}</td>
          <td><strong>${formatarMoeda(i.total)}</strong></td>

          <td>
            <button type="button" class="icon-action-btn delete" data-remover-item="${i.id}">
              <i class='bx bx-trash'></i>
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  carrinhoBody.querySelectorAll("[data-qtd-minus]").forEach((btn) => {
    btn.addEventListener("click", () => alterarQtd(btn.dataset.qtdMinus, -1));
  });

  carrinhoBody.querySelectorAll("[data-qtd-plus]").forEach((btn) => {
    btn.addEventListener("click", () => alterarQtd(btn.dataset.qtdPlus, 1));
  });

  carrinhoBody.querySelectorAll("[data-qtd-input]").forEach((input) => {
    input.addEventListener("change", () => {
      alterarQtdDireta(input.dataset.qtdInput, input.value);
    });
  });

  carrinhoBody.querySelectorAll("[data-remover-item]").forEach((btn) => {
    btn.addEventListener("click", () => removerItem(btn.dataset.removerItem));
  });

  totalVenda.textContent = formatarMoeda(calcularTotalCarrinho());
}

function calcularTotalCarrinho() {
  return carrinho.reduce((t, i) => t + Number(i.total || 0), 0);
}

function removerItem(id) {
  carrinho = carrinho.filter((i) => i.id !== id);
  renderCarrinho();
}

function alterarQtd(id, delta) {
  const item = carrinho.find((i) => i.id === id);
  if (!item) return;

  alterarQtdDireta(id, Number(item.qtd || 1) + delta);
}

function alterarQtdDireta(id, qtdNova) {
  const item = carrinho.find((i) => i.id === id);
  const original = todosItens.find((i) => i.id === id);

  if (!item || !original) return;

  const qtd = Number(qtdNova || 0);

  if (qtd <= 0) {
    removerItem(id);
    return;
  }

  if (original.tipo === "produto" && qtd > Number(original.estoque || 0)) {
    showToast("Quantidade maior que o estoque disponível.", "error");
    renderCarrinho();
    return;
  }

  item.qtd = qtd;
  item.total = item.qtd * item.preco;

  renderCarrinho();
}

function limparCarrinho() {
  carrinho = [];
  renderCarrinho();
}

function novaVenda() {
  limparCarrinho();
  limparBusca();

  if (cliente) cliente.value = "";
  if (vendedor) vendedor.value = "";
  if (pagamento) pagamento.value = "";

  showToast("Nova venda iniciada.");
}

/* ========================= */
/* FINALIZAR VENDA */
/* ========================= */

async function finalizarVenda() {
  if (!carrinho.length) {
    showToast("Carrinho vazio.", "error");
    return;
  }

  if (!pagamento?.value) {
    showToast("Escolha uma forma de pagamento.", "error");
    return;
  }

  const total = calcularTotalCarrinho();

  const venda = {
    cliente: cliente?.value?.trim() || "Cliente não informado",
    vendedor: vendedor?.value?.trim() || "Não informado",
    pagamento: pagamento.value,
    formaPagamento: pagamento.value,
    itens: carrinho.map((i) => ({ ...i })),
    tipos: [...new Set(carrinho.map((i) => i.tipo))],
    quantidadeProdutos: carrinho
      .filter((i) => i.tipo === "produto")
      .reduce((t, i) => t + Number(i.qtd || 0), 0),
    quantidadeServicos: carrinho
      .filter((i) => i.tipo === "servico")
      .reduce((t, i) => t + Number(i.qtd || 0), 0),
    total,
    dataVenda: new Date().toISOString(),
    criadoEm: serverTimestamp()
  };

  try {
    await addDoc(collection(db, VENDAS_COLLECTION), venda);

    await baixarEstoque();

    showToast("Venda finalizada com sucesso.");

    limparCarrinho();

    await carregarItens();
    await carregarVendas();

    preencherSelectServicos();
    renderProdutos();
    renderHistorico();
    atualizarKPIs();
  } catch (error) {
    console.error("Erro ao finalizar venda:", error);
    showToast("Erro ao finalizar venda.", "error");
  }
}

/* ========================= */
/* ESTOQUE */
/* ========================= */

async function baixarEstoque() {
  for (const item of carrinho) {
    if (item.tipo !== "produto") continue;

    const ref = doc(db, ITENS_COLLECTION, item.id);
    const snap = await getDoc(ref);

    if (!snap.exists()) continue;

    const atual = Number(snap.data().estoque || 0);
    const novoEstoque = Math.max(0, atual - Number(item.qtd || 0));

    await updateDoc(ref, {
      estoque: novoEstoque,
      atualizadoEm: serverTimestamp()
    });
  }
}

/* ========================= */
/* HISTÓRICO */
/* ========================= */

function setMesAtual() {
  if (!filtroMes) return;

  const d = new Date();

  filtroMes.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function vendaNoMes(venda, mes) {
  const data = obterDataVenda(venda);
  if (!data || !mes) return false;

  const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;

  return chave === mes;
}

function renderHistorico() {
  if (!tabelaVendas) return;

  const mes = filtroMes?.value || "";
  const tipo = filtroTipoVenda?.value || "todas";

  let lista = todasVendas.filter((v) => vendaNoMes(v, mes));

  if (tipo !== "todas") {
    lista = lista.filter((v) => {
      const tipos = v.tipos || [];
      return tipos.includes(tipo);
    });
  }

  if (!lista.length) {
    tabelaVendas.innerHTML = `
      <tr>
        <td colspan="7" class="empty-table">Nenhuma venda registrada neste mês.</td>
      </tr>
    `;
    return;
  }

  tabelaVendas.innerHTML = lista
    .map((v) => {
      const data = obterDataVenda(v);

      const itensTexto = (v.itens || [])
        .map((i) => `${i.qtd || 1}x ${i.nome}`)
        .join("<br>");

      return `
        <tr>
          <td>${data ? data.toLocaleDateString("pt-BR") : "-"}</td>
          <td>${v.cliente || "-"}</td>
          <td>${v.vendedor || "-"}</td>
          <td>${itensTexto || "-"}</td>
          <td>${v.pagamento || v.formaPagamento || "-"}</td>
          <td><strong>${formatarMoeda(v.total)}</strong></td>
          <td>-</td>
        </tr>
      `;
    })
    .join("");
}

/* ========================= */
/* KPIs */
/* ========================= */

function atualizarKPIs() {
  const mes = filtroMes?.value || "";

  const lista = todasVendas.filter((v) => vendaNoMes(v, mes));

  const total = lista.reduce((t, v) => t + Number(v.total || 0), 0);

  const produtos = lista.reduce((t, v) => {
    return t + Number(v.quantidadeProdutos || 0);
  }, 0);

  const servicos = lista.reduce((t, v) => {
    return t + Number(v.quantidadeServicos || 0);
  }, 0);

  const ticket = lista.length ? total / lista.length : 0;

  if ($("#pdvTotalMes")) $("#pdvTotalMes").textContent = formatarMoeda(total);
  if ($("#pdvQtdProdutos")) $("#pdvQtdProdutos").textContent = produtos;
  if ($("#pdvQtdServicos")) $("#pdvQtdServicos").textContent = servicos;
  if ($("#pdvTicketMedio")) $("#pdvTicketMedio").textContent = formatarMoeda(ticket);
}

/* ========================= */
/* DEBUG GLOBAL */
/* ========================= */

window.PDV = {
  carregarItens,
  carregarVendas,
  renderProdutos,
  renderCarrinho,
  renderHistorico,
  atualizarKPIs,
  limparBusca,
  novaVenda
};