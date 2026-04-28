import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ========================= */
/* COLLECTIONS */
/* ========================= */

const CLIENTES_COLLECTION = "clientes";
const VENDAS_COLLECTION = "pdv_vendas";
const CONTAS_COLLECTIONS = ["contas_pagar", "contas"];
const ITENS_COLLECTION = "pdv_itens";
const LEADS_COLLECTION = "prospeccao";

/* ========================= */
/* ESTADO */
/* ========================= */

let clientes = [];
let vendas = [];
let contas = [];
let itens = [];
let leads = [];

let graficoCrescimentoInstance = null;
let graficoVendasTipoInstance = null;
let graficoClientesVendasLucroInstance = null;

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

function obterData(valor) {
  if (!valor) return null;

  if (valor?.toDate) return valor.toDate();

  if (typeof valor === "string") {
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? null : data;
  }

  if (valor instanceof Date) return valor;

  return null;
}

function formatarData(valor) {
  const data = obterData(valor);
  if (!data) return "-";

  return data.toLocaleDateString("pt-BR");
}

function normalizarTexto(texto = "") {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function getDataRegistro(item) {
  return (
    obterData(item.criadoEm) ||
    obterData(item.createdAt) ||
    obterData(item.updatedAt) ||
    obterData(item.dataVenda) ||
    obterData(item.dataCadastro) ||
    obterData(item.dataPagamento) ||
    obterData(item.vencimento) ||
    null
  );
}

function estaNoPeriodo(item, inicio, fim) {
  const data = getDataRegistro(item);
  if (!data) return false;

  const d = new Date(data);
  d.setHours(0, 0, 0, 0);

  return d >= inicio && d <= fim;
}

function getInicioMesAtual() {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
}

function getFimMesAtual() {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59);
}

function getInicioMesAnterior() {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
}

function getFimMesAnterior() {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59);
}

function inputDateValue(data) {
  return data.toISOString().split("T")[0];
}

function calcularTotalVendas(lista) {
  return lista.reduce((total, venda) => total + Number(venda.total || 0), 0);
}

function calcularTotalClientes(lista) {
  return lista.reduce((total, cliente) => {
    return total + Number(cliente.valor || cliente.valorPagamento || cliente.clienteValor || 0);
  }, 0);
}

function calcularTotalDespesas(lista) {
  return lista.reduce((total, conta) => {
    return total + Number(conta.valor || conta.valorTotal || conta.total || 0);
  }, 0);
}

function calcularLucroVendas(lista) {
  return lista.reduce((total, venda) => {
    const itensVenda = venda.itens || [];

    const lucroVenda = itensVenda.reduce((subtotal, item) => {
      const preco = Number(item.preco || 0);
      const custo = Number(item.custo || 0);
      const qtd = Number(item.quantidade || item.qtd || 1);

      return subtotal + (preco - custo) * qtd;
    }, 0);

    return total + lucroVenda;
  }, 0);
}

function calcularLucroClientes(lista) {
  return lista.reduce((total, cliente) => {
    return total + Number(cliente.lucro || 0);
  }, 0);
}

function calcularCrescimento(atual, anterior) {
  if (anterior <= 0 && atual > 0) return 100;
  if (anterior <= 0 && atual <= 0) return 0;

  return ((atual - anterior) / anterior) * 100;
}

function getStatusConta(conta) {
  return conta.statusCalculado || conta.status || "pendente";
}

function getValorConta(conta) {
  return Number(conta.valor || conta.valorTotal || conta.total || 0);
}

function getUltimosSeisMeses() {
  const meses = [];
  const hoje = new Date();

  for (let i = 5; i >= 0; i--) {
    const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);

    meses.push({
      chave: `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`,
      label: data.toLocaleDateString("pt-BR", {
        month: "short",
        year: "2-digit"
      })
    });
  }

  return meses;
}

function getChaveMes(data) {
  if (!data) return "";

  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

/* ========================= */
/* ELEMENTOS */
/* ========================= */

const relatorioDataInicio = $("#relatorioDataInicio");
const relatorioDataFim = $("#relatorioDataFim");
const relatorioFiltroTipo = $("#relatorioFiltroTipo");

const btnFiltrarRelatorio = $("#btnFiltrarRelatorio");
const btnAtualizarRelatorios = $("#btnAtualizarRelatorios");

const relClientesMes = $("#relClientesMes");
const relVendasMes = $("#relVendasMes");
const relDespesasMes = $("#relDespesasMes");
const relResultadoLiquido = $("#relResultadoLiquido");
const relCrescimentoMes = $("#relCrescimentoMes");
const relContasAbertas = $("#relContasAbertas");

const relReceitaClientes = $("#relReceitaClientes");
const relReceitaPdv = $("#relReceitaPdv");
const relDespesasPagas = $("#relDespesasPagas");
const relDespesasPendentes = $("#relDespesasPendentes");

const relTotalClientes = $("#relTotalClientes");
const relTotalLeadsAtivos = $("#relTotalLeadsAtivos");
const relProdutosCadastrados = $("#relProdutosCadastrados");
const relServicosCadastrados = $("#relServicosCadastrados");

const buscarRelatorio = $("#buscarRelatorio");
const relatorioTabelaBody = $("#relatorioTabelaBody");

const canvasCrescimento = $("#graficoCrescimentoMensal");
const canvasVendasTipo = $("#graficoVendasPorTipo");
const canvasClientesVendasLucro = $("#graficoClientesVendasLucro");

const alertaFaturamento = $("#alertaFaturamento");
const alertaTitulo = $("#alertaTitulo");
const alertaDescricao = $("#alertaDescricao");
const rankingClientes = $("#rankingClientes");

/* ========================= */
/* INIT */
/* ========================= */

document.addEventListener("DOMContentLoaded", async () => {
  configurarPeriodoPadrao();
  configurarEventosRelatorios();

  await carregarChartJS();
  await carregarDadosRelatorios();

  atualizarRelatorio();
});

/* ========================= */
/* CONFIG */
/* ========================= */

function configurarPeriodoPadrao() {
  if (relatorioDataInicio) {
    relatorioDataInicio.value = inputDateValue(getInicioMesAtual());
  }

  if (relatorioDataFim) {
    relatorioDataFim.value = inputDateValue(getFimMesAtual());
  }
}

function configurarEventosRelatorios() {
  btnFiltrarRelatorio?.addEventListener("click", atualizarRelatorio);

  btnAtualizarRelatorios?.addEventListener("click", async () => {
    await carregarDadosRelatorios();
    atualizarRelatorio();
  });

  buscarRelatorio?.addEventListener("input", renderizarTabelaRelatorio);

  relatorioFiltroTipo?.addEventListener("change", renderizarTabelaRelatorio);

  window.addEventListener("tabChanged", (event) => {
    if (event.detail?.tab === "relatorios") {
      setTimeout(() => atualizarRelatorio(), 100);
    }
  });
}

/* ========================= */
/* CHART JS */
/* ========================= */

function carregarChartJS() {
  return new Promise((resolve) => {
    if (window.Chart) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/chart.js";
    script.onload = resolve;
    document.head.appendChild(script);
  });
}

/* ========================= */
/* FIREBASE */
/* ========================= */

async function carregarDadosRelatorios() {
  await Promise.all([
    carregarClientes(),
    carregarVendas(),
    carregarContas(),
    carregarItens(),
    carregarLeads()
  ]);
}

async function carregarClientes() {
  try {
    const snap = await getDocs(collection(db, CLIENTES_COLLECTION));

    clientes = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (error) {
    console.error("Erro ao carregar clientes:", error);
    clientes = [];
  }
}

async function carregarVendas() {
  try {
    const q = query(collection(db, VENDAS_COLLECTION), orderBy("criadoEm", "desc"));
    const snap = await getDocs(q);

    vendas = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (error) {
    console.error("Erro ao carregar vendas:", error);
    vendas = [];
  }
}

async function carregarContas() {
  contas = [];

  for (const nomeCollection of CONTAS_COLLECTIONS) {
    try {
      const snap = await getDocs(collection(db, nomeCollection));

      const dados = snap.docs.map((docSnap) => ({
        id: docSnap.id,
        origemCollection: nomeCollection,
        ...docSnap.data()
      }));

      contas.push(...dados);
    } catch (error) {
      console.warn(`Collection ${nomeCollection} não encontrada ou sem permissão.`);
    }
  }
}

async function carregarItens() {
  try {
    const snap = await getDocs(collection(db, ITENS_COLLECTION));

    itens = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (error) {
    console.warn("Erro ao carregar produtos/serviços:", error);
    itens = [];
  }
}

async function carregarLeads() {
  try {
    const snap = await getDocs(collection(db, LEADS_COLLECTION));

    leads = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (error) {
    console.warn("Erro ao carregar leads:", error);
    leads = [];
  }
}

/* ========================= */
/* RELATÓRIO */
/* ========================= */

function obterPeriodoSelecionado() {
  const inicio = relatorioDataInicio?.value
    ? new Date(`${relatorioDataInicio.value}T00:00:00`)
    : getInicioMesAtual();

  const fim = relatorioDataFim?.value
    ? new Date(`${relatorioDataFim.value}T23:59:59`)
    : getFimMesAtual();

  inicio.setHours(0, 0, 0, 0);
  fim.setHours(23, 59, 59, 999);

  return { inicio, fim };
}

function atualizarRelatorio() {
  const { inicio, fim } = obterPeriodoSelecionado();

  const clientesPeriodo = clientes.filter((cliente) =>
    estaNoPeriodo(cliente, inicio, fim)
  );

  const vendasPeriodo = vendas.filter((venda) =>
    estaNoPeriodo(venda, inicio, fim)
  );

  const contasPeriodo = contas.filter((conta) =>
    estaNoPeriodo(conta, inicio, fim)
  );

  const vendasMesAtual = vendas.filter((venda) =>
    estaNoPeriodo(venda, getInicioMesAtual(), getFimMesAtual())
  );

  const vendasMesAnterior = vendas.filter((venda) =>
    estaNoPeriodo(venda, getInicioMesAnterior(), getFimMesAnterior())
  );

  const receitaClientes = calcularTotalClientes(clientesPeriodo);
  const receitaPdv = calcularTotalVendas(vendasPeriodo);
  const totalReceitas = receitaClientes + receitaPdv;

  const despesasTotal = calcularTotalDespesas(contasPeriodo);

  const despesasPagas = contasPeriodo
    .filter((conta) => getStatusConta(conta) === "paga")
    .reduce((total, conta) => total + getValorConta(conta), 0);

  const despesasPendentes = contasPeriodo
    .filter((conta) => getStatusConta(conta) !== "paga")
    .reduce((total, conta) => total + getValorConta(conta), 0);

  const resultadoLiquido = totalReceitas - despesasTotal;

  const lucroTotal =
    calcularLucroClientes(clientesPeriodo) + calcularLucroVendas(vendasPeriodo);

  const crescimento = calcularCrescimento(
    calcularTotalVendas(vendasMesAtual),
    calcularTotalVendas(vendasMesAnterior)
  );

  if (relClientesMes) relClientesMes.textContent = clientesPeriodo.length;
  if (relVendasMes) relVendasMes.textContent = formatarMoeda(totalReceitas);
  if (relDespesasMes) relDespesasMes.textContent = formatarMoeda(despesasTotal);
  if (relResultadoLiquido) relResultadoLiquido.textContent = formatarMoeda(resultadoLiquido);
  if (relCrescimentoMes) relCrescimentoMes.textContent = `${crescimento.toFixed(1)}%`;
  if (relContasAbertas) relContasAbertas.textContent = formatarMoeda(despesasPendentes);

  if (relReceitaClientes) relReceitaClientes.textContent = formatarMoeda(receitaClientes);
  if (relReceitaPdv) relReceitaPdv.textContent = formatarMoeda(receitaPdv);
  if (relDespesasPagas) relDespesasPagas.textContent = formatarMoeda(despesasPagas);
  if (relDespesasPendentes) relDespesasPendentes.textContent = formatarMoeda(despesasPendentes);

  if (relTotalClientes) relTotalClientes.textContent = clientes.length;

  if (relTotalLeadsAtivos) {
    const leadsAtivos = leads.filter((lead) => {
      const status = lead.status || "";
      return status !== "fechado" && status !== "nao-fechado";
    });

    relTotalLeadsAtivos.textContent = leadsAtivos.length;
  }

  if (relProdutosCadastrados) {
    relProdutosCadastrados.textContent = itens.filter((item) => item.tipo === "produto").length;
  }

  if (relServicosCadastrados) {
    relServicosCadastrados.textContent = itens.filter((item) => item.tipo === "servico").length;
  }

  renderizarAlertaFaturamento(crescimento, calcularTotalVendas(vendasMesAtual), calcularTotalVendas(vendasMesAnterior));
  renderizarGraficoCrescimento();
  renderizarGraficoVendasTipo(vendasPeriodo);
  renderizarGraficoClientesVendasLucro();
  renderizarRankingClientes(vendasPeriodo);
  renderizarTabelaRelatorio();
}

/* ========================= */
/* ALERTA FATURAMENTO */
/* ========================= */

function renderizarAlertaFaturamento(crescimento, atual, anterior) {
  if (!alertaFaturamento || !alertaTitulo || !alertaDescricao) return;

  alertaFaturamento.classList.remove("positivo", "negativo", "neutro");

  if (crescimento > 0) {
    alertaFaturamento.classList.add("positivo");
    alertaTitulo.textContent = "Faturamento em crescimento";
    alertaDescricao.textContent = `Seu PDV cresceu ${crescimento.toFixed(1)}% em relação ao mês anterior. Atual: ${formatarMoeda(atual)} | Anterior: ${formatarMoeda(anterior)}.`;
    return;
  }

  if (crescimento < 0) {
    alertaFaturamento.classList.add("negativo");
    alertaTitulo.textContent = "Alerta de queda no faturamento";
    alertaDescricao.textContent = `Seu PDV caiu ${Math.abs(crescimento).toFixed(1)}% em relação ao mês anterior. Atual: ${formatarMoeda(atual)} | Anterior: ${formatarMoeda(anterior)}.`;
    return;
  }

  alertaFaturamento.classList.add("neutro");
  alertaTitulo.textContent = "Faturamento estável";
  alertaDescricao.textContent = `Não houve variação relevante entre este mês e o mês anterior. Atual: ${formatarMoeda(atual)} | Anterior: ${formatarMoeda(anterior)}.`;
}

/* ========================= */
/* GRÁFICOS */
/* ========================= */

function renderizarGraficoCrescimento() {
  if (!canvasCrescimento || !window.Chart) return;

  const meses = getUltimosSeisMeses();

  const valores = meses.map((mes) => {
    const vendasMes = vendas.filter((venda) => {
      const data = getDataRegistro(venda);
      return data && getChaveMes(data) === mes.chave;
    });

    return calcularTotalVendas(vendasMes);
  });

  if (graficoCrescimentoInstance) graficoCrescimentoInstance.destroy();

  graficoCrescimentoInstance = new Chart(canvasCrescimento, {
    type: "line",
    data: {
      labels: meses.map((mes) => mes.label),
      datasets: [
        {
          label: "Vendas PDV",
          data: valores,
          tension: 0.35,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}

function renderizarGraficoVendasTipo(vendasPeriodo) {
  if (!canvasVendasTipo || !window.Chart) return;

  let totalProdutos = 0;
  let totalServicos = 0;

  vendasPeriodo.forEach((venda) => {
    (venda.itens || []).forEach((item) => {
      const totalItem =
        Number(item.total || 0) ||
        Number(item.preco || 0) * Number(item.quantidade || item.qtd || 1);

      if (item.tipo === "servico") {
        totalServicos += totalItem;
      } else {
        totalProdutos += totalItem;
      }
    });
  });

  if (graficoVendasTipoInstance) graficoVendasTipoInstance.destroy();

  graficoVendasTipoInstance = new Chart(canvasVendasTipo, {
    type: "doughnut",
    data: {
      labels: ["Produtos", "Serviços"],
      datasets: [
        {
          data: [totalProdutos, totalServicos]
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "bottom" }
      }
    }
  });
}

function renderizarGraficoClientesVendasLucro() {
  if (!canvasClientesVendasLucro || !window.Chart) return;

  const meses = getUltimosSeisMeses();

  const dadosClientes = meses.map((mes) => {
    const clientesMes = clientes.filter((cliente) => {
      const data = getDataRegistro(cliente);
      return data && getChaveMes(data) === mes.chave;
    });

    return clientesMes.length;
  });

  const dadosVendas = meses.map((mes) => {
    const vendasMes = vendas.filter((venda) => {
      const data = getDataRegistro(venda);
      return data && getChaveMes(data) === mes.chave;
    });

    return calcularTotalVendas(vendasMes);
  });

  const dadosLucro = meses.map((mes) => {
    const clientesMes = clientes.filter((cliente) => {
      const data = getDataRegistro(cliente);
      return data && getChaveMes(data) === mes.chave;
    });

    const vendasMes = vendas.filter((venda) => {
      const data = getDataRegistro(venda);
      return data && getChaveMes(data) === mes.chave;
    });

    return calcularLucroClientes(clientesMes) + calcularLucroVendas(vendasMes);
  });

  if (graficoClientesVendasLucroInstance) graficoClientesVendasLucroInstance.destroy();

  graficoClientesVendasLucroInstance = new Chart(canvasClientesVendasLucro, {
    type: "bar",
    data: {
      labels: meses.map((mes) => mes.label),
      datasets: [
        {
          label: "Clientes",
          data: dadosClientes,
          yAxisID: "yClientes"
        },
        {
          label: "Vendas",
          data: dadosVendas,
          yAxisID: "yValores"
        },
        {
          label: "Lucro",
          data: dadosLucro,
          yAxisID: "yValores"
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: "bottom" }
      },
      scales: {
        yClientes: {
          beginAtZero: true,
          position: "left"
        },
        yValores: {
          beginAtZero: true,
          position: "right",
          grid: {
            drawOnChartArea: false
          }
        }
      }
    }
  });
}

/* ========================= */
/* RANKING CLIENTES */
/* ========================= */

function renderizarRankingClientes(vendasPeriodo) {
  if (!rankingClientes) return;

  const mapa = new Map();

  vendasPeriodo.forEach((venda) => {
    const nome = venda.cliente || "Cliente não informado";
    const totalAtual = mapa.get(nome) || 0;

    mapa.set(nome, totalAtual + Number(venda.total || 0));
  });

  const ranking = [...mapa.entries()]
    .map(([nome, total]) => ({ nome, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  if (!ranking.length) {
    rankingClientes.innerHTML = `<div class="empty-table">Nenhum cliente encontrado.</div>`;
    return;
  }

  rankingClientes.innerHTML = ranking
    .map((item, index) => {
      return `
        <div class="ranking-item">
          <div class="ranking-position">${index + 1}</div>
          <div class="ranking-info">
            <strong>${item.nome}</strong>
            <span>${index === 0 ? "Maior cliente do período" : "Cliente com venda registrada"}</span>
          </div>
          <div class="ranking-value">${formatarMoeda(item.total)}</div>
        </div>
      `;
    })
    .join("");
}

/* ========================= */
/* TABELA */
/* ========================= */

function montarLinhasRelatorio() {
  const { inicio, fim } = obterPeriodoSelecionado();

  const linhasClientes = clientes
    .filter((cliente) => estaNoPeriodo(cliente, inicio, fim))
    .map((cliente) => ({
      data: getDataRegistro(cliente),
      origem: "Cliente",
      descricao: cliente.nome || "Cliente cadastrado",
      categoria: cliente.tipoSistema || "Cadastro",
      status: cliente.statusPagamento || "Cadastrado",
      valor: Number(cliente.valor || cliente.valorPagamento || 0)
    }));

  const linhasVendas = vendas
    .filter((venda) => estaNoPeriodo(venda, inicio, fim))
    .map((venda) => ({
      data: getDataRegistro(venda),
      origem: "Venda",
      descricao: venda.cliente || "Venda registrada",
      categoria: (venda.tipos || []).join(", ") || "PDV",
      status: venda.formaPagamento || venda.pagamento || "Concluída",
      valor: Number(venda.total || 0)
    }));

  const linhasContas = contas
    .filter((conta) => estaNoPeriodo(conta, inicio, fim))
    .map((conta) => ({
      data: getDataRegistro(conta),
      origem: "Despesa",
      descricao: conta.nome || conta.descricao || conta.fornecedor || "Conta cadastrada",
      categoria: conta.categoria || "Despesa",
      status: getStatusConta(conta),
      valor: getValorConta(conta)
    }));

  return [...linhasClientes, ...linhasVendas, ...linhasContas].sort((a, b) => {
    const dataA = a.data ? a.data.getTime() : 0;
    const dataB = b.data ? b.data.getTime() : 0;
    return dataB - dataA;
  });
}

function renderizarTabelaRelatorio() {
  if (!relatorioTabelaBody) return;

  const busca = normalizarTexto(buscarRelatorio?.value);
  const filtroTipo = relatorioFiltroTipo?.value || "geral";

  let linhas = montarLinhasRelatorio();

  if (filtroTipo !== "geral") {
    const mapaFiltro = {
      clientes: "Cliente",
      vendas: "Venda",
      despesas: "Despesa",
      lucro: ""
    };

    if (mapaFiltro[filtroTipo]) {
      linhas = linhas.filter((linha) => linha.origem === mapaFiltro[filtroTipo]);
    }
  }

  if (busca) {
    linhas = linhas.filter((linha) => {
      return (
        normalizarTexto(linha.origem).includes(busca) ||
        normalizarTexto(linha.descricao).includes(busca) ||
        normalizarTexto(linha.categoria).includes(busca) ||
        normalizarTexto(linha.status).includes(busca)
      );
    });
  }

  if (!linhas.length) {
    relatorioTabelaBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-table">Nenhum dado encontrado para o período selecionado.</td>
      </tr>
    `;
    return;
  }

  relatorioTabelaBody.innerHTML = linhas
    .map((linha) => {
      const corValor = linha.origem === "Despesa" ? "color:#ff6b6b;" : "color:#00e676;";

      return `
        <tr>
          <td>${formatarData(linha.data)}</td>
          <td>${linha.origem}</td>
          <td>${linha.descricao}</td>
          <td>${linha.categoria}</td>
          <td>${linha.status}</td>
          <td style="${corValor}">
            <strong>${formatarMoeda(linha.valor)}</strong>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* ========================= */
/* GLOBAL DEBUG */
/* ========================= */

window.RelatoriosGestao = {
  carregarDadosRelatorios,
  atualizarRelatorio,
  renderizarTabelaRelatorio
};