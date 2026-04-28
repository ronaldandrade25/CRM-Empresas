import { db } from "./firebase.js";

import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ========================= */
/* CADASTRO DE PRODUTOS */
/* ========================= */

const ITENS_COLLECTION = "pdv_itens";

let produtosServicos = [];

/* ========================= */
/* HELPERS */
/* ========================= */

const $ = (selector) => document.querySelector(selector);

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function normalizarTexto(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function gerarCodigoAutomatico() {
  return String(Date.now()).slice(-6);
}

function showToast(mensagem, tipo = "success") {
  const container = $("#toastContainer");

  if (!container) {
    alert(mensagem);
    return;
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${tipo}`;
  toast.innerHTML = `
    <i class='bx ${tipo === "error" ? "bx-error-circle" : "bx-check-circle"}'></i>
    <span>${mensagem}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("show");
  }, 50);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/* ========================= */
/* ELEMENTOS */
/* ========================= */

const form = $("#pdvCadastroItemForm");
const itemId = $("#pdvItemId");
const itemTipo = $("#pdvItemTipo");
const itemCodigo = $("#pdvItemCodigo");
const itemNome = $("#pdvItemNome");
const itemCategoria = $("#pdvItemCategoria");
const itemPreco = $("#pdvItemPreco");
const itemCusto = $("#pdvItemCusto");
const itemEstoque = $("#pdvItemEstoque");
const itemDescricao = $("#pdvItemDescricao");
const btnSalvarTexto = $("#btnSalvarItemPdvTexto");
const btnLimpar = $("#btnLimparItemPdv");
const buscarCadastro = $("#pdvBuscarCadastro");
const tabelaBody = $("#pdvItensCadastroBody");

/* ========================= */
/* INIT */
/* ========================= */

document.addEventListener("DOMContentLoaded", async () => {
  configurarEventosProdutos();
  await carregarProdutosServicos();
  renderizarProdutosServicos();
});

/* ========================= */
/* EVENTOS */
/* ========================= */

function configurarEventosProdutos() {
  form?.addEventListener("submit", salvarProdutoServico);

  btnLimpar?.addEventListener("click", limparFormulario);

  buscarCadastro?.addEventListener("input", renderizarProdutosServicos);

  itemTipo?.addEventListener("change", ajustarCampoEstoquePorTipo);
}

/* ========================= */
/* FIREBASE */
/* ========================= */

async function carregarProdutosServicos() {
  try {
    const q = query(collection(db, ITENS_COLLECTION), orderBy("criadoEm", "desc"));
    const snapshot = await getDocs(q);

    produtosServicos = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (error) {
    console.error("Erro ao carregar produtos e serviços:", error);
    showToast("Erro ao carregar produtos e serviços.", "error");
  }
}

async function salvarProdutoServico(event) {
  event.preventDefault();

  const id = itemId?.value || "";
  const tipo = itemTipo?.value || "produto";
  const codigo = itemCodigo?.value?.trim() || gerarCodigoAutomatico();
  const nome = itemNome?.value?.trim();
  const categoria = itemCategoria?.value?.trim();
  const preco = Number(itemPreco?.value || 0);
  const custo = Number(itemCusto?.value || 0);
  const estoque = tipo === "servico" ? 0 : Number(itemEstoque?.value || 0);
  const descricao = itemDescricao?.value?.trim();

  if (!nome) {
    showToast("Informe o nome do produto ou serviço.", "error");
    return;
  }

  if (preco <= 0) {
    showToast("Informe um preço de venda válido.", "error");
    return;
  }

  if (tipo === "produto" && estoque < 0) {
    showToast("Informe um estoque válido.", "error");
    return;
  }

  const dados = {
    tipo,
    codigo,
    nome,
    categoria,
    preco,
    custo,
    estoque,
    descricao,
    ativo: true,
    atualizadoEm: serverTimestamp()
  };

  try {
    if (id) {
      await updateDoc(doc(db, ITENS_COLLECTION, id), dados);
      showToast("Produto/serviço atualizado com sucesso!");
    } else {
      await addDoc(collection(db, ITENS_COLLECTION), {
        ...dados,
        criadoEm: serverTimestamp()
      });

      showToast("Produto/serviço cadastrado com sucesso!");
    }

    limparFormulario();
    await carregarProdutosServicos();
    renderizarProdutosServicos();
  } catch (error) {
    console.error("Erro ao salvar produto/serviço:", error);
    showToast("Erro ao salvar produto ou serviço.", "error");
  }
}

async function excluirProdutoServico(id) {
  const confirmar = confirm("Tem certeza que deseja excluir este produto ou serviço?");

  if (!confirmar) return;

  try {
    await deleteDoc(doc(db, ITENS_COLLECTION, id));

    showToast("Produto/serviço excluído com sucesso!");

    await carregarProdutosServicos();
    renderizarProdutosServicos();
  } catch (error) {
    console.error("Erro ao excluir produto/serviço:", error);
    showToast("Erro ao excluir produto ou serviço.", "error");
  }
}

/* ========================= */
/* RENDERIZAÇÃO */
/* ========================= */

function renderizarProdutosServicos() {
  if (!tabelaBody) return;

  const busca = normalizarTexto(buscarCadastro?.value);

  let lista = [...produtosServicos];

  if (busca) {
    lista = lista.filter((item) => {
      return (
        normalizarTexto(item.nome).includes(busca) ||
        normalizarTexto(item.codigo).includes(busca) ||
        normalizarTexto(item.categoria).includes(busca) ||
        normalizarTexto(item.tipo).includes(busca)
      );
    });
  }

  if (!lista.length) {
    tabelaBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-table">Nenhum produto ou serviço cadastrado.</td>
      </tr>
    `;
    return;
  }

  tabelaBody.innerHTML = lista
    .map((item) => {
      const estoqueTexto = item.tipo === "servico" ? "-" : Number(item.estoque || 0);

      return `
        <tr>
          <td>${item.codigo || "-"}</td>

          <td>
            <strong>${item.nome || "-"}</strong>
            <small style="display:block;color:#999;">
              ${item.categoria || "Sem categoria"}
            </small>
          </td>

          <td>
            <span class="status-pill ${item.tipo === "servico" ? "status-info" : "status-success"}">
              ${item.tipo === "servico" ? "Serviço" : "Produto"}
            </span>
          </td>

          <td>${formatarMoeda(item.preco)}</td>

          <td>${estoqueTexto}</td>

          <td>
            <div class="table-actions">
              <button 
                type="button" 
                class="icon-action-btn" 
                data-editar-produto="${item.id}" 
                title="Editar"
              >
                <i class='bx bx-edit'></i>
              </button>

              <button 
                type="button" 
                class="icon-action-btn danger" 
                data-excluir-produto="${item.id}" 
                title="Excluir"
              >
                <i class='bx bx-trash'></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tabelaBody.querySelectorAll("[data-editar-produto]").forEach((btn) => {
    btn.addEventListener("click", () => preencherFormulario(btn.dataset.editarProduto));
  });

  tabelaBody.querySelectorAll("[data-excluir-produto]").forEach((btn) => {
    btn.addEventListener("click", () => excluirProdutoServico(btn.dataset.excluirProduto));
  });
}

/* ========================= */
/* FORMULÁRIO */
/* ========================= */

function preencherFormulario(id) {
  const item = produtosServicos.find((produto) => produto.id === id);

  if (!item) {
    showToast("Produto ou serviço não encontrado.", "error");
    return;
  }

  if (itemId) itemId.value = item.id;
  if (itemTipo) itemTipo.value = item.tipo || "produto";
  if (itemCodigo) itemCodigo.value = item.codigo || "";
  if (itemNome) itemNome.value = item.nome || "";
  if (itemCategoria) itemCategoria.value = item.categoria || "";
  if (itemPreco) itemPreco.value = item.preco || "";
  if (itemCusto) itemCusto.value = item.custo || "";
  if (itemEstoque) itemEstoque.value = item.estoque || "";
  if (itemDescricao) itemDescricao.value = item.descricao || "";

  if (btnSalvarTexto) {
    btnSalvarTexto.textContent = "Atualizar item";
  }

  ajustarCampoEstoquePorTipo();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function limparFormulario() {
  form?.reset();

  if (itemId) itemId.value = "";
  if (itemTipo) itemTipo.value = "produto";
  if (btnSalvarTexto) btnSalvarTexto.textContent = "Salvar item";

  ajustarCampoEstoquePorTipo();
}

function ajustarCampoEstoquePorTipo() {
  if (!itemTipo || !itemEstoque) return;

  const tipo = itemTipo.value;

  if (tipo === "servico") {
    itemEstoque.value = "";
    itemEstoque.disabled = true;
    itemEstoque.placeholder = "Serviço não controla estoque";
  } else {
    itemEstoque.disabled = false;
    itemEstoque.placeholder = "0";
  }
}

/* ========================= */
/* ACESSO GLOBAL OPCIONAL */
/* ========================= */

window.ProdutosPDV = {
  carregarProdutosServicos,
  renderizarProdutosServicos,
  limparFormulario
};