import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyCyLC7fT8j0U7eaPpZOQnhrvKRMicuk0Yk",
  authDomain: "crm-empresas-fbc7c.firebaseapp.com",
  projectId: "crm-empresas-fbc7c",
  storageBucket: "crm-empresas-fbc7c.firebasestorage.app",
  messagingSenderId: "113319677882",
  appId: "1:113319677882:web:e80e3cf52c3cf478fa5783"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

/* =========================
   COLEÇÕES DO SISTEMA
========================= */

const clientesCollection = collection(db, "clientes");
const contasCollection = collection(db, "contas_pagar");
const leadsCollection = collection(db, "prospeccao");
const configDocRef = doc(db, "configuracoes", "empresa");

/* =========================
   EXPORTS BASE
========================= */

export {
  app,
  db,
  storage,

  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,

  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,

  clientesCollection,
  contasCollection,
  leadsCollection,
  configDocRef
};

/* =========================
   HELPERS GERAIS
========================= */

export function formatCurrency(value) {
  const number = Number(value || 0);

  return number.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

export function onlyNumbers(value = "") {
  return String(value).replace(/\D/g, "");
}

export function formatPhone(value = "") {
  const numbers = onlyNumbers(value);

  if (numbers.length <= 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{0,4})/, (match, ddd, part1, part2) => {
      return part2 ? `(${ddd}) ${part1}-${part2}` : `(${ddd}) ${part1}`;
    });
  }

  return numbers.replace(/(\d{2})(\d{5})(\d{0,4})/, (match, ddd, part1, part2) => {
    return part2 ? `(${ddd}) ${part1}-${part2}` : `(${ddd}) ${part1}`;
  });
}

export function normalizeText(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function formatDate(dateString) {
  if (!dateString) return "-";

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("pt-BR");
}

export function getTodayYmd() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function calculateLucro(valor = 0, custo = 0) {
  return Number(valor || 0) - Number(custo || 0);
}

export function getContaStatus(vencimento, statusSalvo = "", parcelasRestantes = null) {
  const hoje = getTodayYmd();

  if (Number(parcelasRestantes) === 0) return "paga";
  if (statusSalvo === "paga") return "paga";
  if (!vencimento) return statusSalvo || "pendente";

  if (vencimento < hoje) return "atrasada";

  return statusSalvo || "pendente";
}

export function getClienteStatusPagamento(dataPagamento, statusPagamento = "") {
  if (statusPagamento === "pago") return "pago";
  if (!dataPagamento) return "sem-data";

  const hoje = new Date();
  const vencimento = new Date(`${dataPagamento}T00:00:00`);

  if (Number.isNaN(vencimento.getTime())) return "sem-data";

  const hojeSemHora = new Date();
  hojeSemHora.setHours(0, 0, 0, 0);

  const diffMs = vencimento.getTime() - hojeSemHora.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return "atrasado";
  if (diffDays <= 3) return "proximo";

  return "em-dia";
}

export function buildWhatsappLink(phone, message) {
  const cleanPhone = onlyNumbers(phone);
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/55${cleanPhone}?text=${encodedMessage}`;
}

/* =========================
   CONFIGURAÇÃO PADRÃO
========================= */

export const defaultConfig = {
  nomeEmpresa: "RA Sistemas",
  logoEmpresa: "assets/logo.png",
  telefoneEmpresa: "",
  pixEmpresa: "",
  mensagemLembrete:
    "Olá, tudo bem? 😊 Passando aqui com carinho para te lembrar sobre o pagamento do seu sistema. Quando puder, me chama por aqui 💛 Se preferir, também posso te enviar a chave PIX e te ajudar no que precisar."
};

/* =========================
   STORAGE - LOGO EMPRESA
========================= */

export async function uploadLogoEmpresa(file) {
  try {
    if (!file) {
      return {
        ok: false,
        error: new Error("Nenhum arquivo informado.")
      };
    }

    if (!file.type.startsWith("image/")) {
      return {
        ok: false,
        error: new Error("O arquivo precisa ser uma imagem.")
      };
    }

    const tamanhoMaximo = 5 * 1024 * 1024;

    if (file.size > tamanhoMaximo) {
      return {
        ok: false,
        error: new Error("A imagem precisa ter no máximo 5MB.")
      };
    }

    const extensao = file.name.split(".").pop() || "png";
    const nomeArquivo = `logo-${Date.now()}.${extensao}`;
    const caminho = `logos_empresa/${nomeArquivo}`;

    const storageRef = ref(storage, caminho);

    await uploadBytes(storageRef, file);

    const downloadURL = await getDownloadURL(storageRef);

    return {
      ok: true,
      url: downloadURL,
      path: caminho
    };
  } catch (error) {
    console.error("Erro ao enviar logo da empresa:", error);

    return {
      ok: false,
      error
    };
  }
}

/* =========================
   CRUD - CONFIGURAÇÕES
========================= */

export async function salvarConfiguracoes(data) {
  try {
    await setDoc(
      configDocRef,
      {
        nomeEmpresa: data.nomeEmpresa || defaultConfig.nomeEmpresa,
        logoEmpresa: data.logoEmpresa || defaultConfig.logoEmpresa,
        logoEmpresaPath: data.logoEmpresaPath || "",
        telefoneEmpresa: data.telefoneEmpresa || "",
        pixEmpresa: data.pixEmpresa || "",
        mensagemLembrete: data.mensagemLembrete || defaultConfig.mensagemLembrete,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    return { ok: true };
  } catch (error) {
    console.error("Erro ao salvar configurações:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function buscarConfiguracoes() {
  try {
    const snap = await getDoc(configDocRef);

    if (!snap.exists()) {
      return { ...defaultConfig };
    }

    return {
      ...defaultConfig,
      ...snap.data()
    };
  } catch (error) {
    console.error("Erro ao buscar configurações:", error);

    return { ...defaultConfig };
  }
}

/* =========================
   CRUD - CLIENTES
========================= */

export async function adicionarCliente(data) {
  try {
    const valor = Number(data.valor || 0);
    const custo = Number(data.custo || 0);
    const lucro = calculateLucro(valor, custo);

    const docRef = await addDoc(clientesCollection, {
      nome: data.nome || "",
      telefone: onlyNumbers(data.telefone || ""),
      endereco: data.endereco || "",
      tipoSistema: data.tipoSistema || "",
      dataPagamento: data.dataPagamento || "",
      custo,
      valor,
      lucro,
      statusPagamento: data.statusPagamento || "pendente",
      pagamentoConfirmadoEm: data.statusPagamento === "pago" ? serverTimestamp() : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return {
      ok: true,
      id: docRef.id
    };
  } catch (error) {
    console.error("Erro ao adicionar cliente:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function atualizarCliente(id, data) {
  try {
    const clienteRef = doc(db, "clientes", id);
    const clienteSnap = await getDoc(clienteRef);

    if (!clienteSnap.exists()) {
      return {
        ok: false,
        error: new Error("Cliente não encontrado.")
      };
    }

    const atual = clienteSnap.data();

    const valor = Number(data.valor ?? atual.valor ?? 0);
    const custo = Number(data.custo ?? atual.custo ?? 0);
    const lucro = calculateLucro(valor, custo);

    const statusPagamento = data.statusPagamento ?? atual.statusPagamento ?? "pendente";

    const pagamentoConfirmadoEm =
      statusPagamento === "pago"
        ? atual.pagamentoConfirmadoEm ?? serverTimestamp()
        : null;

    await updateDoc(clienteRef, {
      nome: data.nome ?? atual.nome ?? "",
      telefone: onlyNumbers(data.telefone ?? atual.telefone ?? ""),
      endereco: data.endereco ?? atual.endereco ?? "",
      tipoSistema: data.tipoSistema ?? atual.tipoSistema ?? "",
      dataPagamento: data.dataPagamento ?? atual.dataPagamento ?? "",
      custo,
      valor,
      lucro,
      statusPagamento,
      pagamentoConfirmadoEm,
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao atualizar cliente:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function confirmarPagamentoCliente(id) {
  try {
    const clienteRef = doc(db, "clientes", id);

    await updateDoc(clienteRef, {
      statusPagamento: "pago",
      pagamentoConfirmadoEm: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao confirmar pagamento do cliente:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function desfazerPagamentoCliente(id) {
  try {
    const clienteRef = doc(db, "clientes", id);

    await updateDoc(clienteRef, {
      statusPagamento: "pendente",
      pagamentoConfirmadoEm: null,
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao desfazer pagamento do cliente:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function removerCliente(id) {
  try {
    await deleteDoc(doc(db, "clientes", id));

    return { ok: true };
  } catch (error) {
    console.error("Erro ao remover cliente:", error);

    return {
      ok: false,
      error
    };
  }
}

/* =========================
   CRUD - CONTAS A PAGAR
========================= */

export async function adicionarConta(data) {
  try {
    const valor = Number(data.valor || 0);
    const parcelasInformadas = Number(data.parcelas || 1);
    const parcelasTotais = Number(data.parcelasTotais ?? parcelasInformadas);
    const parcelasRestantes = Number(data.parcelasRestantes ?? parcelasInformadas);

    const statusFinal = getContaStatus(
      data.vencimento,
      data.status || "pendente",
      parcelasRestantes
    );

    const docRef = await addDoc(contasCollection, {
      nome: data.nome || "",
      descricao: data.descricao || "",
      categoria: data.categoria || "",
      valor,
      parcelas: parcelasRestantes,
      parcelasTotais,
      parcelasRestantes,
      vencimento: data.vencimento || "",
      status: statusFinal,
      formaPagamento: data.formaPagamento || "",
      ultimoPagamentoEm: data.ultimoPagamentoEm || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return {
      ok: true,
      id: docRef.id
    };
  } catch (error) {
    console.error("Erro ao adicionar conta:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function atualizarConta(id, data) {
  try {
    const contaRef = doc(db, "contas_pagar", id);
    const contaSnap = await getDoc(contaRef);

    if (!contaSnap.exists()) {
      return {
        ok: false,
        error: new Error("Conta não encontrada.")
      };
    }

    const contaAtual = contaSnap.data();

    const parcelasTotaisAtual = Number(
      contaAtual.parcelasTotais ?? contaAtual.parcelas ?? 1
    );

    const parcelasRestantesAtual = Number(
      contaAtual.parcelasRestantes ?? contaAtual.parcelas ?? 1
    );

    const parcelasTotaisFinal = Number(
      data.parcelasTotais ?? parcelasTotaisAtual
    );

    const parcelasRestantesFinal = Number(
      data.parcelasRestantes ??
        data.parcelas ??
        parcelasRestantesAtual
    );

    const payloadFinal = {
      nome: data.nome ?? contaAtual.nome ?? "",
      descricao: data.descricao ?? contaAtual.descricao ?? "",
      categoria: data.categoria ?? contaAtual.categoria ?? "",
      valor: Number(data.valor ?? contaAtual.valor ?? 0),
      parcelas: parcelasRestantesFinal,
      parcelasTotais: parcelasTotaisFinal,
      parcelasRestantes: parcelasRestantesFinal,
      vencimento: data.vencimento ?? contaAtual.vencimento ?? "",
      formaPagamento: data.formaPagamento ?? contaAtual.formaPagamento ?? "",
      ultimoPagamentoEm:
        data.ultimoPagamentoEm !== undefined
          ? data.ultimoPagamentoEm
          : contaAtual.ultimoPagamentoEm ?? null
    };

    const statusFinal = getContaStatus(
      payloadFinal.vencimento,
      data.status ?? contaAtual.status ?? "pendente",
      parcelasRestantesFinal
    );

    await updateDoc(contaRef, {
      ...payloadFinal,
      status: statusFinal,
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao atualizar conta:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function removerConta(id) {
  try {
    await deleteDoc(doc(db, "contas_pagar", id));

    return { ok: true };
  } catch (error) {
    console.error("Erro ao remover conta:", error);

    return {
      ok: false,
      error
    };
  }
}

/* =========================
   CRUD - PROSPECÇÃO
========================= */

export async function adicionarLead(data) {
  try {
    const docRef = await addDoc(leadsCollection, {
      nome: data.nome || "",
      telefone: onlyNumbers(data.telefone || ""),
      data: data.data || "",
      status: data.status || "lead",
      observacoes: data.observacoes || "",
      comentariosExtras: data.comentariosExtras || "",
      historicoContato: data.historicoContato || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return {
      ok: true,
      id: docRef.id
    };
  } catch (error) {
    console.error("Erro ao adicionar lead:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function atualizarLead(id, data) {
  try {
    await updateDoc(doc(db, "prospeccao", id), {
      nome: data.nome || "",
      telefone: onlyNumbers(data.telefone || ""),
      data: data.data || "",
      status: data.status || "lead",
      observacoes: data.observacoes || "",
      comentariosExtras: data.comentariosExtras || "",
      historicoContato: data.historicoContato || "",
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao atualizar lead:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function atualizarStatusLead(id, status) {
  try {
    await updateDoc(doc(db, "prospeccao", id), {
      status,
      updatedAt: serverTimestamp()
    });

    return { ok: true };
  } catch (error) {
    console.error("Erro ao atualizar status do lead:", error);

    return {
      ok: false,
      error
    };
  }
}

export async function removerLead(id) {
  try {
    await deleteDoc(doc(db, "prospeccao", id));

    return { ok: true };
  } catch (error) {
    console.error("Erro ao remover lead:", error);

    return {
      ok: false,
      error
    };
  }
}

/* =========================
   LEITURA EM TEMPO REAL
========================= */

export function escutarClientes(callback) {
  return onSnapshot(clientesCollection, (snapshot) => {
    const clientes = snapshot.docs.map((docItem) => ({
      id: docItem.id,
      ...docItem.data(),
      statusPagamento: docItem.data().statusPagamento || "pendente"
    }));

    callback(clientes);
  });
}

export function escutarContas(callback) {
  return onSnapshot(contasCollection, (snapshot) => {
    const contas = snapshot.docs.map((docItem) => {
      const data = docItem.data();

      const parcelasTotais = Number(data.parcelasTotais ?? data.parcelas ?? 1);
      const parcelasRestantes = Number(data.parcelasRestantes ?? data.parcelas ?? 1);

      return {
        id: docItem.id,
        ...data,
        parcelas: parcelasRestantes,
        parcelasTotais,
        parcelasRestantes,
        statusCalculado: getContaStatus(
          data.vencimento,
          data.status,
          parcelasRestantes
        )
      };
    });

    callback(contas);
  });
}

export function escutarLeads(callback) {
  return onSnapshot(leadsCollection, (snapshot) => {
    const leads = snapshot.docs.map((docItem) => ({
      id: docItem.id,
      ...docItem.data()
    }));

    callback(leads);
  });
}

export function escutarConfiguracoes(callback) {
  return onSnapshot(configDocRef, (snapshot) => {
    if (!snapshot.exists()) {
      callback({ ...defaultConfig });
      return;
    }

    callback({
      ...defaultConfig,
      ...snapshot.data()
    });
  });
}

/* =========================
   RESUMOS / MÉTRICAS
========================= */

export function calcularResumoFinanceiro(clientes = [], contas = []) {
  const clientesPendentes = clientes.filter(
    (item) => (item.statusPagamento || "pendente") !== "pago"
  );

  const contasReceber = clientesPendentes.reduce(
    (acc, item) => acc + Number(item.valor || 0),
    0
  );

  const lucroTotal = clientes.reduce(
    (acc, item) => acc + Number(item.lucro || 0),
    0
  );

  const contasPagar = contas.reduce(
    (acc, item) => acc + Number(item.valor || 0),
    0
  );

  const contasPagas = contas
    .filter((item) => item.statusCalculado === "paga")
    .reduce((acc, item) => acc + Number(item.valor || 0), 0);

  const contasAtrasadas = contas
    .filter((item) => item.statusCalculado === "atrasada")
    .reduce((acc, item) => acc + Number(item.valor || 0), 0);

  const clientesAtraso = clientes.filter((item) => {
    const status = getClienteStatusPagamento(item.dataPagamento, item.statusPagamento);
    return status === "atrasado";
  }).length;

  return {
    contasReceber,
    contasPagar,
    contasPagas,
    contasAtrasadas,
    clientesAtraso,
    lucroTotal
  };
}