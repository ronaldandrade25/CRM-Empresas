import {
  adicionarCliente,
  atualizarCliente,
  removerCliente,
  escutarClientes,
  formatCurrency,
  calculateLucro,
  getClienteStatusPagamento,
  buildWhatsappLink,
  formatPhone,
  confirmarPagamentoCliente,
  desfazerPagamentoCliente
} from "./firebase.js";

const clienteForm = document.getElementById("clienteForm");

const inputClienteId = document.getElementById("clienteId");
const inputNome = document.getElementById("clienteNome");
const inputTelefone = document.getElementById("clienteTelefone");
const inputEndereco = document.getElementById("clienteEndereco");
const inputTipo = document.getElementById("clienteTipoSistema");
const inputData = document.getElementById("clienteDataPagamento");
const inputCusto = document.getElementById("clienteCusto");
const inputValor = document.getElementById("clienteValor");
const inputLucro = document.getElementById("clienteLucro");
const inputLinkAgendamento = document.getElementById("clienteLinkAgendamento");
const inputLinkAdm = document.getElementById("clienteLinkAdm");
const inputEmail = document.getElementById("clienteEmail");
const inputSenha = document.getElementById("clienteSenha");

const tabelaBody = document.getElementById("clientesTabelaBody");
const inputBusca = document.getElementById("buscarCliente");

const btnLimpar = document.getElementById("btnLimparClienteForm");
const btnSalvarCliente = document.getElementById("btnSalvarCliente");

const modalClienteDetalhesBackdrop = document.getElementById("modalClienteDetalhesBackdrop");
const btnFecharModalClienteDetalhes = document.getElementById("btnFecharModalClienteDetalhes");

const detClienteNome = document.getElementById("detClienteNome");
const detClienteTelefone = document.getElementById("detClienteTelefone");
const detClienteEndereco = document.getElementById("detClienteEndereco");
const detClienteTipoSistema = document.getElementById("detClienteTipoSistema");
const detClienteDataPagamento = document.getElementById("detClienteDataPagamento");
const detClienteCusto = document.getElementById("detClienteCusto");
const detClienteValor = document.getElementById("detClienteValor");
const detClienteLucro = document.getElementById("detClienteLucro");
const detClienteLinkAgendamento = document.getElementById("detClienteLinkAgendamento");
const detClienteLinkAdm = document.getElementById("detClienteLinkAdm");
const detClienteEmail = document.getElementById("detClienteEmail");
const detClienteSenha = document.getElementById("detClienteSenha");

const btnAbrirLinkAgendamento = document.getElementById("btnAbrirLinkAgendamento");
const btnCopiarLinkAgendamento = document.getElementById("btnCopiarLinkAgendamento");
const btnAbrirLinkAdm = document.getElementById("btnAbrirLinkAdm");
const btnCopiarLinkAdm = document.getElementById("btnCopiarLinkAdm");
const btnCopiarEmailCliente = document.getElementById("btnCopiarEmailCliente");
const btnCopiarSenhaCliente = document.getElementById("btnCopiarSenhaCliente");

let clientesLista = [];
let clienteEditandoId = null;
let clienteDetalhesAtual = null;

/* =========================
   HELPERS
========================= */
function atualizarLucro() {
  const valor = parseFloat(inputValor?.value || 0);
  const custo = parseFloat(inputCusto?.value || 0);
  const lucro = calculateLucro(valor, custo);

  if (inputLucro) inputLucro.value = formatCurrency(lucro);
}

function normalizarTexto(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizarUrl(url = "") {
  const texto = String(url || "").trim();
  if (!texto) return "";
  if (/^https?:\/\//i.test(texto)) return texto;
  return `https://${texto}`;
}

function getStatusLabel(status) {
  if (status === "pago") return `<span class="status-badge status-paga">Pago</span>`;
  if (status === "atrasado") return `<span class="status-badge status-atrasada">Atrasado</span>`;
  if (status === "proximo") return `<span class="status-badge status-proximo">Próximo</span>`;
  return `<span class="status-badge status-paga">Em dia</span>`;
}

function montarMensagemWhatsapp(cliente) {
  const nome = cliente?.nome || "cliente";
  return `Olá ${nome}, tudo bem? 😊\n\nPassando para lembrar do pagamento 💛`;
}

function atualizarTextoBotaoSalvar(modo = "salvar") {
  if (!btnSalvarCliente) return;

  if (modo === "editar") {
    btnSalvarCliente.innerHTML = `
      <i class='bx bx-edit'></i>
      <span id="btnSalvarClienteTexto">Atualizar cliente</span>
    `;
    return;
  }

  btnSalvarCliente.innerHTML = `
    <i class='bx bx-save'></i>
    <span id="btnSalvarClienteTexto">Salvar cliente</span>
  `;
}

function limparFormularioCliente() {
  clienteForm?.reset();
  clienteEditandoId = null;

  if (inputClienteId) inputClienteId.value = "";
  if (inputLucro) inputLucro.value = "R$ 0,00";

  atualizarTextoBotaoSalvar("salvar");
}

function preencherFormularioCliente(cliente) {
  clienteEditandoId = cliente.id;

  if (inputClienteId) inputClienteId.value = cliente.id || "";
  if (inputNome) inputNome.value = cliente.nome || "";
  if (inputTelefone) inputTelefone.value = formatPhone(cliente.telefone || "");
  if (inputEndereco) inputEndereco.value = cliente.endereco || "";
  if (inputTipo) inputTipo.value = cliente.tipoSistema || "";
  if (inputData) inputData.value = cliente.dataPagamento || "";
  if (inputCusto) inputCusto.value = cliente.custo || 0;
  if (inputValor) inputValor.value = cliente.valor || 0;
  if (inputLinkAgendamento) inputLinkAgendamento.value = cliente.linkAgendamento || "";
  if (inputLinkAdm) inputLinkAdm.value = cliente.linkAdm || "";
  if (inputEmail) inputEmail.value = cliente.email || "";
  if (inputSenha) inputSenha.value = cliente.senha || "";

  atualizarLucro();
  atualizarTextoBotaoSalvar("editar");
  inputNome?.focus();
}

async function copiarTexto(texto, mensagemSucesso) {
  const valor = String(texto || "").trim();

  if (!valor) {
    window.appHelpers?.showToast("Não há informação para copiar.", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(valor);
    window.appHelpers?.showToast(mensagemSucesso, "success");
  } catch (error) {
    console.error("Erro ao copiar texto:", error);
    window.appHelpers?.showToast("Erro ao copiar informação.", "error");
  }
}

function abrirModalClienteDetalhes(cliente) {
  if (!cliente || !modalClienteDetalhesBackdrop) return;

  clienteDetalhesAtual = cliente;

  if (detClienteNome) detClienteNome.value = cliente.nome || "";
  if (detClienteTelefone) detClienteTelefone.value = formatPhone(cliente.telefone || "");
  if (detClienteEndereco) detClienteEndereco.value = cliente.endereco || "";
  if (detClienteTipoSistema) detClienteTipoSistema.value = cliente.tipoSistema || "";
  if (detClienteDataPagamento) detClienteDataPagamento.value = cliente.dataPagamento || "";
  if (detClienteCusto) detClienteCusto.value = formatCurrency(cliente.custo || 0);
  if (detClienteValor) detClienteValor.value = formatCurrency(cliente.valor || 0);
  if (detClienteLucro) detClienteLucro.value = formatCurrency(cliente.lucro || 0);
  if (detClienteLinkAgendamento) detClienteLinkAgendamento.value = cliente.linkAgendamento || "";
  if (detClienteLinkAdm) detClienteLinkAdm.value = cliente.linkAdm || "";
  if (detClienteEmail) detClienteEmail.value = cliente.email || "";
  if (detClienteSenha) detClienteSenha.value = cliente.senha || "";

  modalClienteDetalhesBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function fecharModalClienteDetalhes() {
  if (!modalClienteDetalhesBackdrop) return;

  modalClienteDetalhesBackdrop.classList.add("hidden");
  document.body.style.overflow = "";
  clienteDetalhesAtual = null;
}

/* =========================
   FORM
========================= */
inputValor?.addEventListener("input", atualizarLucro);
inputCusto?.addEventListener("input", atualizarLucro);

btnLimpar?.addEventListener("click", limparFormularioCliente);

clienteForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const clienteAtual = clientesLista.find((c) => c.id === clienteEditandoId);

  const payload = {
    nome: inputNome?.value?.trim() || "",
    telefone: inputTelefone?.value?.trim() || "",
    endereco: inputEndereco?.value?.trim() || "",
    tipoSistema: inputTipo?.value?.trim() || "",
    dataPagamento: inputData?.value || "",
    custo: parseFloat(inputCusto?.value || 0),
    valor: parseFloat(inputValor?.value || 0),
    linkAgendamento: inputLinkAgendamento?.value?.trim() || "",
    linkAdm: inputLinkAdm?.value?.trim() || "",
    email: inputEmail?.value?.trim() || "",
    senha: inputSenha?.value?.trim() || "",
    statusPagamento: clienteAtual?.statusPagamento || "pendente"
  };

  if (!payload.nome || !payload.telefone || !payload.tipoSistema || !payload.dataPagamento) {
    window.appHelpers?.showToast("Preencha os campos obrigatórios.", "error");
    return;
  }

  if (clienteEditandoId) {
    const result = await atualizarCliente(clienteEditandoId, payload);

    if (result?.ok === false) {
      window.appHelpers?.showToast("Erro ao atualizar cliente.", "error");
      return;
    }

    window.appHelpers?.showToast("Cliente atualizado com sucesso.", "success");
    limparFormularioCliente();
    return;
  }

  const result = await adicionarCliente(payload);

  if (result?.ok === false) {
    window.appHelpers?.showToast("Erro ao cadastrar cliente.", "error");
    return;
  }

  window.appHelpers?.showToast("Cliente cadastrado com sucesso.", "success");
  limparFormularioCliente();
});

/* =========================
   TABELA
========================= */
function renderTabela(lista = []) {
  if (!tabelaBody) return;

  if (!lista.length) {
    tabelaBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-table">Nenhum cliente encontrado.</td>
      </tr>
    `;
    return;
  }

  tabelaBody.innerHTML = lista.map((cliente) => {
    const status = getClienteStatusPagamento(cliente.dataPagamento, cliente.statusPagamento);
    const pago = cliente.statusPagamento === "pago";

    return `
      <tr data-open-cliente="${cliente.id}" class="cliente-row-clickable">
        <td>
          <strong>${cliente.nome || "-"}</strong><br/>
          <small>${formatPhone(cliente.telefone || "")}</small>
        </td>

        <td>${cliente.tipoSistema || "-"}</td>

        <td>
          ${cliente.dataPagamento || "-"}<br/>
          ${getStatusLabel(status)}
        </td>

        <td>
          <strong>${formatCurrency(cliente.lucro || 0)}</strong>
        </td>

        <td>
          <div class="table-actions">
            <button class="icon-action-btn" data-edit="${cliente.id}" title="Editar cliente">
              <i class='bx bx-edit'></i>
            </button>

            <button class="icon-action-btn whatsapp" data-whatsapp="${cliente.id}" title="Chamar no WhatsApp">
              <i class='bx bxl-whatsapp'></i>
            </button>

            <button
              class="icon-action-btn ${pago ? "undo-paid" : "confirm-paid"}"
              data-pagamento="${cliente.id}"
              title="${pago ? "Desfazer pagamento" : "Confirmar pagamento"}"
            >
              <i class='bx ${pago ? "bx-undo" : "bx-check-circle"}'></i>
            </button>

            <button class="icon-action-btn delete" data-delete="${cliente.id}" title="Excluir cliente">
              <i class='bx bx-trash'></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

/* =========================
   BUSCA
========================= */
inputBusca?.addEventListener(
  "input",
  window.appHelpers?.debounce((e) => {
    const termo = normalizarTexto(e.target.value);

    const filtrados = clientesLista.filter((cliente) => {
      return (
        normalizarTexto(cliente.nome).includes(termo) ||
        normalizarTexto(cliente.telefone).includes(termo) ||
        normalizarTexto(cliente.tipoSistema).includes(termo) ||
        normalizarTexto(cliente.endereco).includes(termo) ||
        normalizarTexto(cliente.email).includes(termo) ||
        normalizarTexto(cliente.linkAgendamento).includes(termo) ||
        normalizarTexto(cliente.linkAdm).includes(termo)
      );
    });

    renderTabela(filtrados);
  }, 300)
);

/* =========================
   AÇÕES
========================= */
tabelaBody?.addEventListener("click", async (e) => {
  const btnEdit = e.target.closest("[data-edit]");
  const btnDelete = e.target.closest("[data-delete]");
  const btnWhatsapp = e.target.closest("[data-whatsapp]");
  const btnPagamento = e.target.closest("[data-pagamento]");
  const linhaCliente = e.target.closest("[data-open-cliente]");

  if (btnEdit) {
    const cliente = clientesLista.find((c) => c.id === btnEdit.dataset.edit);
    if (!cliente) return;

    preencherFormularioCliente(cliente);
    return;
  }

  if (btnDelete) {
    const id = btnDelete.dataset.delete;
    const confirmar = window.appHelpers?.confirmAction("Deseja remover este cliente?");
    if (!confirmar) return;

    const result = await removerCliente(id);

    if (result?.ok === false) {
      window.appHelpers?.showToast("Erro ao remover cliente.", "error");
      return;
    }

    window.appHelpers?.showToast("Cliente removido.", "success");

    if (clienteEditandoId === id) {
      limparFormularioCliente();
    }
    return;
  }

  if (btnWhatsapp) {
    const cliente = clientesLista.find((c) => c.id === btnWhatsapp.dataset.whatsapp);
    if (!cliente) return;

    const link = buildWhatsappLink(cliente.telefone, montarMensagemWhatsapp(cliente));
    window.open(link, "_blank");
    return;
  }

  if (btnPagamento) {
    const cliente = clientesLista.find((c) => c.id === btnPagamento.dataset.pagamento);
    if (!cliente) return;

    if (cliente.statusPagamento === "pago") {
      const result = await desfazerPagamentoCliente(cliente.id);

      if (result?.ok === false) {
        window.appHelpers?.showToast("Erro ao desfazer pagamento.", "error");
        return;
      }

      window.appHelpers?.showToast("Confirmação de pagamento desfeita.", "info");
      return;
    }

    const result = await confirmarPagamentoCliente(cliente.id);

    if (result?.ok === false) {
      window.appHelpers?.showToast("Erro ao confirmar pagamento.", "error");
      return;
    }

    window.appHelpers?.showToast("Pagamento confirmado com sucesso.", "success");
    return;
  }

  if (linhaCliente) {
    const cliente = clientesLista.find((c) => c.id === linhaCliente.dataset.openCliente);
    if (!cliente) return;

    abrirModalClienteDetalhes(cliente);
  }
});

/* =========================
   MODAL DETALHES CLIENTE
========================= */
btnFecharModalClienteDetalhes?.addEventListener("click", fecharModalClienteDetalhes);

modalClienteDetalhesBackdrop?.addEventListener("click", (e) => {
  if (e.target === modalClienteDetalhesBackdrop) {
    fecharModalClienteDetalhes();
  }
});

btnAbrirLinkAgendamento?.addEventListener("click", () => {
  const url = normalizarUrl(clienteDetalhesAtual?.linkAgendamento);
  if (!url) {
    window.appHelpers?.showToast("Link de agendamento não informado.", "error");
    return;
  }
  window.open(url, "_blank");
});

btnCopiarLinkAgendamento?.addEventListener("click", () => {
  copiarTexto(clienteDetalhesAtual?.linkAgendamento, "Link de agendamento copiado.");
});

btnAbrirLinkAdm?.addEventListener("click", () => {
  const url = normalizarUrl(clienteDetalhesAtual?.linkAdm);
  if (!url) {
    window.appHelpers?.showToast("Link do ADM não informado.", "error");
    return;
  }
  window.open(url, "_blank");
});

btnCopiarLinkAdm?.addEventListener("click", () => {
  copiarTexto(clienteDetalhesAtual?.linkAdm, "Link do ADM copiado.");
});

btnCopiarEmailCliente?.addEventListener("click", () => {
  copiarTexto(clienteDetalhesAtual?.email, "E-mail copiado.");
});

btnCopiarSenhaCliente?.addEventListener("click", () => {
  copiarTexto(clienteDetalhesAtual?.senha, "Senha copiada.");
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalClienteDetalhesBackdrop && !modalClienteDetalhesBackdrop.classList.contains("hidden")) {
    fecharModalClienteDetalhes();
  }
});

/* =========================
   REALTIME
========================= */
escutarClientes((clientes) => {
  clientesLista = [...clientes];
  renderTabela(clientesLista);

  window.dispatchEvent(
    new CustomEvent("clientesUpdated", {
      detail: { clientes: [...clientesLista] }
    })
  );
});