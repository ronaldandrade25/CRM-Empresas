import {
  adicionarConta,
  atualizarConta,
  removerConta,
  escutarContas,
  formatCurrency,
  formatDate
} from "./firebase.js";

const contaForm = document.getElementById("contaForm");

const inputNome = document.getElementById("contaNome");
const inputDescricao = document.getElementById("contaDescricao");
const inputCategoria = document.getElementById("contaCategoria");
const inputValor = document.getElementById("contaValor");
const inputParcelas = document.getElementById("contaParcelas");
const inputVencimento = document.getElementById("contaVencimento");
const inputStatus = document.getElementById("contaStatus");
const inputFormaPagamento = document.getElementById("contaFormaPagamento");

const btnSalvarConta = document.getElementById("btnSalvarConta");
const btnSalvarContaTexto = document.getElementById("btnSalvarContaTexto");
const btnLimpar = document.getElementById("btnLimparContaForm");

const buscarConta = document.getElementById("buscarConta");
const tabelaBody = document.getElementById("contasTabelaBody");

const filtroBtns = document.querySelectorAll("[data-filtro-conta]");

let contasLista = [];
let contaEditandoId = null;
let filtroAtual = "todas";
let termoBusca = "";

/* =========================
   HELPERS
========================= */
function getTodayYmd() {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function addOneMonthYmd(ymd) {
  if (!ymd) return "";

  const [ano, mes, dia] = String(ymd).split("-").map(Number);
  if (!ano || !mes || !dia) return ymd;

  const data = new Date(ano, mes - 1, dia);
  const diaOriginal = data.getDate();

  data.setMonth(data.getMonth() + 1);

  if (data.getDate() < diaOriginal) {
    data.setDate(0);
  }

  const novoAno = data.getFullYear();
  const novoMes = String(data.getMonth() + 1).padStart(2, "0");
  const novoDia = String(data.getDate()).padStart(2, "0");

  return `${novoAno}-${novoMes}-${novoDia}`;
}

function getParcelasTotais(conta) {
  return Number(conta.parcelasTotais ?? conta.parcelas ?? 1);
}

function getParcelasRestantes(conta) {
  return Number(conta.parcelasRestantes ?? conta.parcelas ?? 1);
}

function calcularStatusConta(conta) {
  const parcelasRestantes = getParcelasRestantes(conta);
  const statusSalvo = String(conta.status || "").toLowerCase();
  const vencimento = conta.vencimento || "";
  const hoje = getTodayYmd();

  if (parcelasRestantes <= 0 || statusSalvo === "paga") {
    return "paga";
  }

  if (vencimento && vencimento < hoje) {
    return "atrasada";
  }

  return "pendente";
}

function limparForm() {
  contaForm?.reset();
  contaEditandoId = null;

  if (inputParcelas) inputParcelas.value = 1;
  if (inputStatus) inputStatus.value = "pendente";

  if (btnSalvarConta) {
    btnSalvarConta.innerHTML = `
      <i class='bx bx-save'></i>
      <span id="btnSalvarContaTexto">Salvar conta</span>
    `;
  }

  const btnTexto = document.getElementById("btnSalvarContaTexto");
  if (btnTexto) {
    btnTexto.textContent = "Salvar conta";
  }
}

function preencherForm(conta) {
  contaEditandoId = conta.id;

  inputNome.value = conta.nome || "";
  inputDescricao.value = conta.descricao || "";
  inputCategoria.value = conta.categoria || "";
  inputValor.value = conta.valor || 0;
  inputParcelas.value = getParcelasTotais(conta);
  inputVencimento.value = conta.vencimento || "";
  inputStatus.value = conta.status || "pendente";
  inputFormaPagamento.value = conta.formaPagamento || "";

  btnSalvarConta.innerHTML = `
    <i class='bx bx-edit'></i>
    <span id="btnSalvarContaTexto">Atualizar conta</span>
  `;

  inputNome.focus();
}

function getStatusBadge(status) {
  if (status === "paga") {
    return `<span class="status-badge status-paga">Paga</span>`;
  }

  if (status === "atrasada") {
    return `<span class="status-badge status-atrasada">Atrasada</span>`;
  }

  return `<span class="status-badge status-pendente">Pendente</span>`;
}

function getCategoriaLabel(categoria = "") {
  const mapa = {
    infraestrutura: "Infraestrutura",
    internet: "Internet",
    energia: "Energia",
    aluguel: "Aluguel",
    ferramentas: "Ferramentas",
    marketing: "Marketing",
    outros: "Outros"
  };

  return mapa[categoria] || categoria || "-";
}

function getParcelasLabel(conta) {
  const totais = getParcelasTotais(conta);
  const restantes = getParcelasRestantes(conta);
  const status = calcularStatusConta(conta);

  if (status === "paga" || restantes <= 0) {
    return "Quitada";
  }

  return `${restantes}/${totais}`;
}

function aplicarFiltros(lista) {
  let result = [...lista];

  if (filtroAtual !== "todas") {
    result = result.filter((c) => calcularStatusConta(c) === filtroAtual);
  }

  if (termoBusca) {
    const t = termoBusca.toLowerCase();

    result = result.filter((c) =>
      String(c.nome || "").toLowerCase().includes(t) ||
      String(c.descricao || "").toLowerCase().includes(t) ||
      String(c.categoria || "").toLowerCase().includes(t) ||
      String(c.formaPagamento || "").toLowerCase().includes(t)
    );
  }

  return result;
}

/* =========================
   RENDER
========================= */
function renderTabela(lista = []) {
  if (!lista.length) {
    tabelaBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-table">Nenhuma conta encontrada.</td>
      </tr>
    `;
    return;
  }

  tabelaBody.innerHTML = lista.map((conta) => {
    const statusAtual = calcularStatusConta(conta);
    const quitada = statusAtual === "paga";

    return `
      <tr>
        <td>
          <strong>${conta.nome || "-"}</strong><br/>
          <small>${conta.descricao || "-"}</small>
        </td>

        <td>${getCategoriaLabel(conta.categoria)}</td>

        <td><strong>${formatCurrency(conta.valor)}</strong></td>

        <td>${getParcelasLabel(conta)}</td>

        <td>${formatDate(conta.vencimento)}</td>

        <td>
          <select data-status-change="${conta.id}" class="status-select">
            <option value="pendente" ${statusAtual === "pendente" ? "selected" : ""}>Pendente</option>
            <option value="paga" ${statusAtual === "paga" ? "selected" : ""}>Paga</option>
            <option value="atrasada" ${statusAtual === "atrasada" ? "selected" : ""}>Atrasada</option>
          </select>
        </td>

        <td>
          <div class="table-actions">
            <button class="icon-action-btn" data-edit="${conta.id}" title="Editar conta">
              <i class='bx bx-edit'></i>
            </button>

            <button
              class="icon-action-btn ${quitada ? "undo-paid" : "confirm-paid"}"
              data-pay="${conta.id}"
              title="${quitada ? "Desfazer pagamento" : "Registrar pagamento"}"
            >
              <i class='bx ${quitada ? "bx-undo" : "bx-check-circle"}'></i>
            </button>

            <button class="icon-action-btn delete" data-delete="${conta.id}" title="Excluir conta">
              <i class='bx bx-trash'></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

/* =========================
   CADASTRO / UPDATE
========================= */
contaForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const parcelasInformadas = parseInt(inputParcelas.value || 1, 10);

  const payload = {
    nome: inputNome.value.trim(),
    descricao: inputDescricao.value.trim(),
    categoria: inputCategoria.value,
    valor: parseFloat(inputValor.value || 0),
    parcelas: parcelasInformadas,
    parcelasTotais: parcelasInformadas,
    parcelasRestantes: parcelasInformadas,
    vencimento: inputVencimento.value,
    status: inputStatus.value,
    formaPagamento: inputFormaPagamento.value
  };

  if (!payload.nome || !payload.valor || !payload.vencimento) {
    window.appHelpers.showToast("Preencha os campos obrigatórios.", "error");
    return;
  }

  if (contaEditandoId) {
    const contaAtual = contasLista.find((c) => c.id === contaEditandoId);

    const payloadEdicao = {
      ...payload,
      parcelasTotais: parcelasInformadas,
      parcelasRestantes: getParcelasRestantes(contaAtual) > parcelasInformadas
        ? parcelasInformadas
        : getParcelasRestantes(contaAtual)
    };

    const result = await atualizarConta(contaEditandoId, payloadEdicao);

    if (result.ok) {
      window.appHelpers.showToast("Conta atualizada.", "success");
      limparForm();
    } else {
      window.appHelpers.showToast("Erro ao atualizar conta.", "error");
    }

    return;
  }

  const result = await adicionarConta(payload);

  if (result.ok) {
    window.appHelpers.showToast("Conta cadastrada.", "success");
    limparForm();
  } else {
    window.appHelpers.showToast("Erro ao cadastrar.", "error");
  }
});

/* =========================
   LIMPAR
========================= */
btnLimpar?.addEventListener("click", limparForm);

/* =========================
   BUSCA
========================= */
buscarConta?.addEventListener(
  "input",
  window.appHelpers.debounce((e) => {
    termoBusca = e.target.value.trim();
    renderTabela(aplicarFiltros(contasLista));
  }, 300)
);

/* =========================
   FILTROS
========================= */
filtroBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filtroBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    filtroAtual = btn.dataset.filtroConta || "todas";
    renderTabela(aplicarFiltros(contasLista));
  });
});

/* =========================
   AÇÕES
========================= */
tabelaBody?.addEventListener("click", async (e) => {
  const btnEdit = e.target.closest("[data-edit]");
  const btnDelete = e.target.closest("[data-delete]");
  const btnPay = e.target.closest("[data-pay]");

  if (btnEdit) {
    const conta = contasLista.find((c) => c.id === btnEdit.dataset.edit);
    if (!conta) return;
    preencherForm(conta);
    return;
  }

  if (btnDelete) {
    const id = btnDelete.dataset.delete;

    const confirm = window.appHelpers.confirmAction("Excluir conta?");
    if (!confirm) return;

    const result = await removerConta(id);

    if (result.ok) {
      window.appHelpers.showToast("Conta removida.", "success");
    } else {
      window.appHelpers.showToast("Erro ao remover.", "error");
    }

    return;
  }

  if (btnPay) {
    const id = btnPay.dataset.pay;
    const conta = contasLista.find((c) => c.id === id);
    if (!conta) return;

    const statusAtual = calcularStatusConta(conta);
    const parcelasTotais = getParcelasTotais(conta);
    const parcelasRestantesAtuais = getParcelasRestantes(conta);

    if (statusAtual === "paga") {
      const parcelasRestauradas = Math.min(parcelasRestantesAtuais + 1, parcelasTotais || 1);

      const novoPayload = {
        parcelas: parcelasRestauradas,
        parcelasRestantes: parcelasRestauradas,
        parcelasTotais: parcelasTotais || 1,
        status: "pendente",
        vencimento: conta.vencimento || getTodayYmd(),
        ultimoPagamentoEm: null
      };

      const result = await atualizarConta(id, novoPayload);

      if (result.ok) {
        window.appHelpers.showToast("Pagamento desfeito.", "info");
      } else {
        window.appHelpers.showToast("Erro ao desfazer pagamento.", "error");
      }

      return;
    }

    const confirmar = window.appHelpers.confirmAction("Confirmar pagamento desta parcela?");
    if (!confirmar) return;

    const parcelasRestantes = Math.max(parcelasRestantesAtuais - 1, 0);

    const novoPayload = {
      parcelas: parcelasRestantes,
      parcelasRestantes,
      parcelasTotais,
      ultimoPagamentoEm: new Date().toISOString()
    };

    if (parcelasRestantes <= 0) {
      novoPayload.status = "paga";
    } else {
      novoPayload.status = "pendente";
      novoPayload.vencimento = addOneMonthYmd(conta.vencimento || getTodayYmd());
    }

    const result = await atualizarConta(id, novoPayload);

    if (result.ok) {
      if (parcelasRestantes <= 0) {
        window.appHelpers.showToast("Conta quitada com sucesso.", "success");
      } else {
        window.appHelpers.showToast("Pagamento registrado e próxima parcela atualizada.", "success");
      }
    } else {
      window.appHelpers.showToast("Erro ao registrar pagamento.", "error");
    }
  }
});

/* =========================
   MUDAR STATUS DIRETO
========================= */
tabelaBody?.addEventListener("change", async (e) => {
  const select = e.target.closest("[data-status-change]");
  if (!select) return;

  const id = select.dataset.statusChange;
  const novoStatus = select.value;

  const conta = contasLista.find((c) => c.id === id);
  if (!conta) return;

  const parcelasTotais = getParcelasTotais(conta);
  const parcelasRestantes = getParcelasRestantes(conta);

  const payload = {
    status: novoStatus,
    parcelasTotais
  };

  if (novoStatus === "paga") {
    payload.parcelas = 0;
    payload.parcelasRestantes = 0;
  }

  if (novoStatus === "pendente" && parcelasRestantes <= 0) {
    payload.parcelas = 1;
    payload.parcelasRestantes = 1;
  }

  if (novoStatus === "atrasada" && parcelasRestantes <= 0) {
    payload.parcelas = 1;
    payload.parcelasRestantes = 1;
  }

  const result = await atualizarConta(id, payload);

  if (result.ok) {
    window.appHelpers.showToast("Status atualizado.", "info");
  } else {
    window.appHelpers.showToast("Erro ao atualizar status.", "error");
  }
});

/* =========================
   REALTIME
========================= */
escutarContas((contas) => {
  contasLista = [...contas].map((conta) => ({
    ...conta,
    parcelasTotais: getParcelasTotais(conta),
    parcelasRestantes: getParcelasRestantes(conta),
    parcelas: getParcelasRestantes(conta),
    statusCalculado: calcularStatusConta(conta)
  }));

  renderTabela(aplicarFiltros(contasLista));

  window.dispatchEvent(
    new CustomEvent("contasUpdated", {
      detail: { contas: [...contasLista] }
    })
  );
});