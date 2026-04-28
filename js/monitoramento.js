import {
  escutarClientes,
  escutarContas,
  escutarLeads,
  escutarConfiguracoes,
  calcularResumoFinanceiro,
  formatCurrency,
  formatDate,
  getClienteStatusPagamento,
  formatPhone,
  buildWhatsappLink,
  confirmarPagamentoCliente,
  desfazerPagamentoCliente
} from "./firebase.js";

const kpiContasReceber = document.getElementById("kpiContasReceber");
const kpiContasPagar = document.getElementById("kpiContasPagar");
const kpiContasAtrasadas = document.getElementById("kpiContasAtrasadas");
const kpiContasPagas = document.getElementById("kpiContasPagas");
const kpiClientesAtraso = document.getElementById("kpiClientesAtraso");
const kpiLucroTotal = document.getElementById("kpiLucroTotal");

const listaPagamentosProximos = document.getElementById("listaPagamentosProximos");
const btnAtualizarPagamentos = document.getElementById("btnAtualizarPagamentos");

const resumoTotalClientes = document.getElementById("resumoTotalClientes");
const resumoTotalLeads = document.getElementById("resumoTotalLeads");
const resumoTotalContas = document.getElementById("resumoTotalContas");
const resumoNomeEmpresa = document.getElementById("resumoNomeEmpresa");

let clientesData = [];
let contasData = [];
let leadsData = [];
let configData = {
  nomeEmpresa: "RA Sistemas",
  pixEmpresa: "",
  mensagemLembrete:
    "Olá {cliente}, tudo bem? 😊 Passando aqui com carinho para te lembrar sobre o pagamento do seu sistema. Quando puder, me chama por aqui 💛"
};

/* =========================
   HELPERS GERAIS
========================= */
function isPagamentoConfirmado(cliente) {
  return (cliente?.statusPagamento || "pendente") === "pago";
}

function getStatusPagamentoBadge(status, confirmado = false) {
  if (confirmado) {
    return `<span class="status-badge status-paga">Pago</span>`;
  }

  if (status === "atrasado") {
    return `<span class="status-badge status-atrasada">Atrasado</span>`;
  }

  if (status === "proximo") {
    return `<span class="status-badge status-proximo">Próximo</span>`;
  }

  return `<span class="status-badge status-paga">Em dia</span>`;
}

function getClientesOrdenadosPorPagamento(lista = []) {
  return [...lista].sort((a, b) => {
    const da = String(a.dataPagamento || "");
    const db = String(b.dataPagamento || "");

    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;

    return da.localeCompare(db);
  });
}

function getClientesPagamentoPrioritarios(lista = []) {
  const ordenados = getClientesOrdenadosPorPagamento(lista);

  const prioritarios = ordenados.filter((cliente) => {
    if (isPagamentoConfirmado(cliente)) return false;

    const status = getClienteStatusPagamento(
      cliente.dataPagamento,
      cliente.statusPagamento
    );

    return status === "proximo" || status === "atrasado";
  });

  if (prioritarios.length) {
    return prioritarios;
  }

  return ordenados
    .filter((cliente) => !isPagamentoConfirmado(cliente))
    .slice(0, 5);
}

function getMensagemTabelaVazia() {
  if (!clientesData.length) {
    return "Nenhum cliente cadastrado ainda.";
  }

  const todosConfirmados =
    clientesData.length > 0 &&
    clientesData.every((cliente) => isPagamentoConfirmado(cliente));

  if (todosConfirmados) {
    return "Todos os pagamentos listados já foram confirmados.";
  }

  return "Nenhum cliente com vencimento próximo ou em atraso no momento.";
}

function montarMensagemWhatsapp(cliente) {
  const nomeEmpresa = configData.nomeEmpresa || "RA Sistemas";
  const pix = configData.pixEmpresa || "";
  const mensagemBase =
    configData.mensagemLembrete ||
    "Olá {cliente}, tudo bem? 😊 Passando aqui com carinho para te lembrar sobre o pagamento do seu sistema. Quando puder, me chama por aqui 💛";

  let mensagem = mensagemBase
    .replaceAll("{cliente}", cliente.nome || "")
    .replaceAll("{empresa}", nomeEmpresa)
    .replaceAll("{pix}", pix);

  if (!mensagem.toLowerCase().includes(String(cliente.nome || "").toLowerCase())) {
    mensagem = `Olá ${cliente.nome || ""}, tudo bem? 😊\n\n${mensagem}`;
  }

  if (pix && !mensagem.includes(pix)) {
    mensagem += `\n\n💰 PIX: ${pix}`;
  }

  mensagem += `\n\n— ${nomeEmpresa}`;

  return mensagem;
}

function getLeadsEmProspeccao(lista = []) {
  return lista.filter((lead) => {
    const status = String(lead.status || "").trim();
    return status !== "fechado" && status !== "nao-fechado";
  });
}

/* =========================
   KPIs
========================= */
function renderKpis() {
  const resumo = calcularResumoFinanceiro(clientesData, contasData);

  const clientesAtrasadosNaoConfirmados = clientesData.filter((cliente) => {
    if (isPagamentoConfirmado(cliente)) return false;

    return (
      getClienteStatusPagamento(
        cliente.dataPagamento,
        cliente.statusPagamento
      ) === "atrasado"
    );
  }).length;

  if (kpiContasReceber) {
    kpiContasReceber.textContent = formatCurrency(resumo.contasReceber);
  }

  if (kpiContasPagar) {
    kpiContasPagar.textContent = formatCurrency(resumo.contasPagar);
  }

  if (kpiContasAtrasadas) {
    kpiContasAtrasadas.textContent = formatCurrency(resumo.contasAtrasadas);
  }

  if (kpiContasPagas) {
    kpiContasPagas.textContent = formatCurrency(resumo.contasPagas);
  }

  if (kpiClientesAtraso) {
    kpiClientesAtraso.textContent = String(clientesAtrasadosNaoConfirmados);
  }

  if (kpiLucroTotal) {
    kpiLucroTotal.textContent = formatCurrency(resumo.lucroTotal);
  }
}

/* =========================
   RESUMO RÁPIDO
========================= */
function renderResumoRapido() {
  const leadsEmProspecao = getLeadsEmProspeccao(leadsData);

  if (resumoTotalClientes) {
    resumoTotalClientes.textContent = String(clientesData.length);
  }

  if (resumoTotalLeads) {
    resumoTotalLeads.textContent = String(leadsEmProspecao.length);
  }

  if (resumoTotalContas) {
    resumoTotalContas.textContent = String(contasData.length);
  }

  if (resumoNomeEmpresa) {
    resumoNomeEmpresa.textContent = configData.nomeEmpresa || "RA Sistemas";
  }
}

/* =========================
   TABELA PAGAMENTOS PRÓXIMOS
========================= */
function renderPagamentosProximos() {
  if (!listaPagamentosProximos) return;

  const lista = getClientesPagamentoPrioritarios(clientesData);

  if (!lista.length) {
    listaPagamentosProximos.innerHTML = `
      <tr>
        <td colspan="5" class="empty-table">${getMensagemTabelaVazia()}</td>
      </tr>
    `;
    return;
  }

  listaPagamentosProximos.innerHTML = lista
    .map((cliente) => {
      const confirmado = isPagamentoConfirmado(cliente);
      const status = getClienteStatusPagamento(
        cliente.dataPagamento,
        cliente.statusPagamento
      );

      return `
        <tr>
          <td>
            <strong>${cliente.nome || "-"}</strong>
          </td>

          <td>${formatPhone(cliente.telefone || "-")}</td>

          <td>${formatDate(cliente.dataPagamento)}</td>

          <td><strong>${formatCurrency(cliente.valor || 0)}</strong></td>

          <td>
            <div style="display:flex; flex-direction:column; gap:8px; align-items:flex-start;">
              ${getStatusPagamentoBadge(status, confirmado)}

              <div class="table-actions">
                <button
                  class="icon-action-btn whatsapp"
                  data-whatsapp-monitoramento="${cliente.id}"
                  title="Cobrar no WhatsApp"
                  style="width:auto; min-width:40px; padding:8px 10px;"
                >
                  <i class='bx bxl-whatsapp'></i>
                </button>

                <button
                  class="icon-action-btn ${confirmado ? "undo-paid" : "confirm-paid"}"
                  data-confirmar-pagamento="${cliente.id}"
                  title="${confirmado ? "Desfazer confirmação" : "Confirmar pagamento"}"
                  style="width:auto; min-width:40px; padding:8px 10px;"
                >
                  <i class='bx ${confirmado ? "bx-undo" : "bx-check-circle"}'></i>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* =========================
   RENDER GERAL
========================= */
function renderDashboard() {
  renderKpis();
  renderResumoRapido();
  renderPagamentosProximos();

  window.dashboardData = {
    clientes: [...clientesData],
    contas: [...contasData],
    leads: [...leadsData],
    config: { ...configData }
  };
}

/* =========================
   BOTÃO ATUALIZAR
========================= */
btnAtualizarPagamentos?.addEventListener("click", () => {
  renderPagamentosProximos();
  window.appHelpers?.showToast("Monitoramento atualizado.", "info");
});

/* =========================
   AÇÕES TABELA
========================= */
listaPagamentosProximos?.addEventListener("click", async (e) => {
  const btnWhatsapp = e.target.closest("[data-whatsapp-monitoramento]");
  const btnConfirmar = e.target.closest("[data-confirmar-pagamento]");

  if (btnWhatsapp) {
    const clienteId = btnWhatsapp.dataset.whatsappMonitoramento;
    const cliente = clientesData.find((item) => item.id === clienteId);

    if (!cliente) {
      window.appHelpers?.showToast("Cliente não encontrado.", "error");
      return;
    }

    if (!cliente.telefone) {
      window.appHelpers?.showToast("Cliente sem telefone cadastrado.", "error");
      return;
    }

    const mensagem = montarMensagemWhatsapp(cliente);
    const link = buildWhatsappLink(cliente.telefone, mensagem);

    window.open(link, "_blank");
    return;
  }

  if (btnConfirmar) {
    const clienteId = btnConfirmar.dataset.confirmarPagamento;
    const cliente = clientesData.find((item) => item.id === clienteId);

    if (!cliente) {
      window.appHelpers?.showToast("Cliente não encontrado.", "error");
      return;
    }

    const jaConfirmado = isPagamentoConfirmado(cliente);

    let result;
    if (jaConfirmado) {
      result = await desfazerPagamentoCliente(clienteId);

      if (result.ok) {
        window.appHelpers?.showToast("Confirmação de pagamento desfeita.", "info");
      } else {
        window.appHelpers?.showToast("Erro ao desfazer pagamento.", "error");
      }
    } else {
      result = await confirmarPagamentoCliente(clienteId);

      if (result.ok) {
        window.appHelpers?.showToast("Pagamento confirmado com sucesso.", "success");
      } else {
        window.appHelpers?.showToast("Erro ao confirmar pagamento.", "error");
      }
    }
  }
});

/* =========================
   LISTENERS FIREBASE
========================= */
escutarClientes((clientes) => {
  clientesData = [...clientes];
  renderDashboard();
});

escutarContas((contas) => {
  contasData = [...contas];
  renderDashboard();
});

escutarLeads((leads) => {
  leadsData = [...leads];
  renderDashboard();
});

escutarConfiguracoes((config) => {
  configData = {
    nomeEmpresa: "RA Sistemas",
    pixEmpresa: "",
    mensagemLembrete:
      "Olá {cliente}, tudo bem? 😊 Passando aqui com carinho para te lembrar sobre o pagamento do seu sistema. Quando puder, me chama por aqui 💛",
    ...config
  };

  renderDashboard();
});

/* =========================
   OUVIR EVENTOS GLOBAIS
========================= */
window.addEventListener("configUpdated", (e) => {
  configData = {
    nomeEmpresa: "RA Sistemas",
    pixEmpresa: "",
    mensagemLembrete:
      "Olá {cliente}, tudo bem? 😊 Passando aqui com carinho para te lembrar sobre o pagamento do seu sistema. Quando puder, me chama por aqui 💛",
    ...(e.detail || {})
  };

  renderDashboard();
});

window.addEventListener("clientesUpdated", (e) => {
  clientesData = e.detail?.clientes || clientesData;
  renderDashboard();
});

window.addEventListener("contasUpdated", (e) => {
  contasData = e.detail?.contas || contasData;
  renderDashboard();
});

window.addEventListener("leadsUpdated", (e) => {
  leadsData = e.detail?.leads || leadsData;
  renderDashboard();
});