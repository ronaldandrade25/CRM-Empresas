import {
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  leadsCollection,
  db,
  removerLead,
  atualizarStatusLead,
  escutarLeads
} from "./firebase.js";

const modalLeadBackdrop = document.getElementById("modalLeadBackdrop");
const btnAbrirModalLead = document.getElementById("btnAbrirModalLead");
const btnFecharModalLead = document.getElementById("btnFecharModalLead");
const leadForm = document.getElementById("leadForm");

const leadModalTitle = document.getElementById("leadModalTitle");
const leadModalSubtitle = document.getElementById("leadModalSubtitle");
const btnSalvarLead = document.getElementById("btnSalvarLead");
const btnSalvarLeadTexto = document.getElementById("btnSalvarLeadTexto");

const leadId = document.getElementById("leadId");
const leadStatusOrigem = document.getElementById("leadStatusOrigem");

const leadNome = document.getElementById("leadNome");
const leadTelefone = document.getElementById("leadTelefone");
const leadData = document.getElementById("leadData");
const leadStatus = document.getElementById("leadStatus");
const leadObservacoes = document.getElementById("leadObservacoes");
const leadComentariosExtras = document.getElementById("leadComentariosExtras");
const leadHistoricoContato = document.getElementById("leadHistoricoContato");

const btnRecarregarLeads = document.getElementById("btnRecarregarLeads");
const totalLeadsKanban = document.getElementById("totalLeadsKanban");
const kanbanBoard = document.getElementById("kanbanBoard");
const botoesAddPorColuna = document.querySelectorAll("[data-add-status]");

const kanbanLists = {
  lead: document.getElementById("coluna-lead"),
  "lead-frio": document.getElementById("coluna-lead-frio"),
  "lead-quente": document.getElementById("coluna-lead-quente"),
  "em-negociacao": document.getElementById("coluna-em-negociacao"),
  fechado: document.getElementById("coluna-fechado"),
  "nao-fechado": document.getElementById("coluna-nao-fechado")
};

const countEls = {
  lead: document.getElementById("count-lead"),
  "lead-frio": document.getElementById("count-lead-frio"),
  "lead-quente": document.getElementById("count-lead-quente"),
  "em-negociacao": document.getElementById("count-em-negociacao"),
  fechado: document.getElementById("count-fechado"),
  "nao-fechado": document.getElementById("count-nao-fechado")
};

const statusFlow = [
  "lead",
  "lead-frio",
  "lead-quente",
  "em-negociacao",
  "fechado",
  "nao-fechado"
];

const statusLabels = {
  lead: "Lead",
  "lead-frio": "Lead frio",
  "lead-quente": "Lead quente",
  "em-negociacao": "Em negociação",
  fechado: "Fechado",
  "nao-fechado": "Não fechado"
};

let leadsLista = [];
let draggedLeadId = null;

/* =========================
   HELPERS
========================= */
function safeText(value = "") {
  return String(value || "").trim();
}

function truncateText(value = "", max = 80) {
  const text = safeText(value);
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

function limparLeadForm() {
  leadForm?.reset();

  if (leadId) leadId.value = "";
  if (leadStatusOrigem) leadStatusOrigem.value = "";

  if (leadStatus) {
    leadStatus.value = "lead";
  }

  if (leadModalTitle) {
    leadModalTitle.textContent = "Nova Prospecção";
  }

  if (leadModalSubtitle) {
    leadModalSubtitle.textContent = "Cadastre e acompanhe cada oportunidade comercial";
  }

  if (btnSalvarLead) {
    btnSalvarLead.innerHTML = `
      <i class='bx bx-save'></i>
      <span id="btnSalvarLeadTexto">Salvar prospecção</span>
    `;
  }
}

function abrirModalLead(statusInicial = "lead") {
  if (leadStatus) {
    leadStatus.value = statusInicial || "lead";
  }

  if (leadStatusOrigem) {
    leadStatusOrigem.value = statusInicial || "lead";
  }

  modalLeadBackdrop?.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  setTimeout(() => leadNome?.focus(), 50);
}

function fecharModalLead() {
  modalLeadBackdrop?.classList.add("hidden");
  document.body.style.overflow = "";
}

function preencherModalParaEdicao(lead) {
  if (!lead) return;

  if (leadId) leadId.value = lead.id || "";
  if (leadStatusOrigem) leadStatusOrigem.value = lead.status || "lead";

  if (leadNome) leadNome.value = lead.nome || "";
  if (leadTelefone) leadTelefone.value = lead.telefone || "";
  if (leadData) leadData.value = lead.data || "";
  if (leadStatus) leadStatus.value = lead.status || "lead";
  if (leadObservacoes) leadObservacoes.value = lead.observacoes || "";
  if (leadComentariosExtras) leadComentariosExtras.value = lead.comentariosExtras || "";
  if (leadHistoricoContato) leadHistoricoContato.value = lead.historicoContato || "";

  if (leadModalTitle) {
    leadModalTitle.textContent = "Editar Prospecção";
  }

  if (leadModalSubtitle) {
    leadModalSubtitle.textContent = "Atualize os dados e acompanhe o andamento da oportunidade";
  }

  if (btnSalvarLead) {
    btnSalvarLead.innerHTML = `
      <i class='bx bx-edit'></i>
      <span id="btnSalvarLeadTexto">Atualizar prospecção</span>
    `;
  }

  abrirModalLead(lead.status || "lead");
}

function formatarDataLead(value = "") {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("pt-BR");
}

function getNextStatus(statusAtual) {
  const idx = statusFlow.indexOf(statusAtual);
  if (idx === -1) return null;
  return statusFlow[idx + 1] || null;
}

function getPrevStatus(statusAtual) {
  const idx = statusFlow.indexOf(statusAtual);
  if (idx <= 0) return null;
  return statusFlow[idx - 1] || null;
}

function getBadgeClass(status = "") {
  if (status === "lead-quente") return "lead-badge quente";
  if (status === "em-negociacao") return "lead-badge negociacao";
  if (status === "fechado") return "lead-badge fechado";
  if (status === "nao-fechado") return "lead-badge nao-fechado";
  if (status === "lead-frio") return "lead-badge frio";
  return "lead-badge";
}

function montarPayloadLead() {
  return {
    nome: safeText(leadNome?.value),
    telefone: safeText(leadTelefone?.value).replace(/\D/g, ""),
    data: leadData?.value || "",
    status: leadStatus?.value || "lead",
    observacoes: safeText(leadObservacoes?.value),
    comentariosExtras: safeText(leadComentariosExtras?.value),
    historicoContato: safeText(leadHistoricoContato?.value)
  };
}

async function salvarNovoLead(payload) {
  const result = await addDoc(leadsCollection, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  return { ok: true, id: result.id };
}

async function atualizarLeadCompleto(id, payload) {
  await updateDoc(doc(db, "prospeccao", id), {
    ...payload,
    updatedAt: serverTimestamp()
  });

  return { ok: true };
}

async function moverLead(id, novoStatus) {
  if (!id || !novoStatus) return;

  const result = await atualizarStatusLead(id, novoStatus);

  if (!result.ok) {
    window.appHelpers?.showToast("Erro ao mover lead.", "error");
  }
}

/* =========================
   MODAL
========================= */
btnAbrirModalLead?.addEventListener("click", () => {
  limparLeadForm();
  abrirModalLead("lead");
});

btnFecharModalLead?.addEventListener("click", () => {
  fecharModalLead();
});

botoesAddPorColuna.forEach((btn) => {
  btn.addEventListener("click", () => {
    const status = btn.dataset.addStatus || "lead";
    limparLeadForm();
    abrirModalLead(status);
  });
});

modalLeadBackdrop?.addEventListener("click", (e) => {
  if (e.target === modalLeadBackdrop) {
    fecharModalLead();
  }
});

/* =========================
   CADASTRAR / EDITAR LEAD
========================= */
leadForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = montarPayloadLead();

  if (!payload.nome || !payload.telefone) {
    window.appHelpers?.showToast("Preencha nome e telefone da prospecção.", "error");
    return;
  }

  try {
    if (leadId?.value) {
      await atualizarLeadCompleto(leadId.value, payload);
      window.appHelpers?.showToast("Prospecção atualizada com sucesso.", "success");
    } else {
      await salvarNovoLead(payload);
      window.appHelpers?.showToast("Prospecção cadastrada com sucesso.", "success");
    }

    limparLeadForm();
    fecharModalLead();
  } catch (error) {
    console.error("Erro ao salvar prospecção:", error);
    window.appHelpers?.showToast("Erro ao salvar prospecção.", "error");
  }
});

/* =========================
   CARD HTML
========================= */
function criarLeadCard(lead) {
  const statusAtual = lead.status || "lead";
  const nextStatus = getNextStatus(statusAtual);
  const prevStatus = getPrevStatus(statusAtual);

  const resumoObs = truncateText(lead.observacoes || "Sem observações", 90);
  const resumoExtras = truncateText(lead.comentariosExtras || "", 90);
  const resumoHistorico = truncateText(lead.historicoContato || "", 90);

  const div = document.createElement("div");
  div.className = "lead-card";
  div.draggable = true;
  div.dataset.id = lead.id;
  div.dataset.status = statusAtual;

  div.innerHTML = `
    <div class="lead-card-top">
      <span class="${getBadgeClass(statusAtual)}">${statusLabels[statusAtual] || "Lead"}</span>

      <div class="table-actions">
        <button class="lead-menu-btn" data-edit-lead="${lead.id}" title="Editar prospecção">
          <i class='bx bx-edit'></i>
        </button>

        <button class="lead-menu-btn" data-delete-lead="${lead.id}" title="Excluir prospecção">
          <i class='bx bx-trash'></i>
        </button>
      </div>
    </div>

    <div class="lead-title">${lead.nome || "-"}</div>

    <div class="lead-meta">
      <div class="lead-meta-item">
        <i class='bx bxs-phone'></i>
        <span>${lead.telefone || "-"}</span>
      </div>

      <div class="lead-meta-item">
        <i class='bx bx-time-five'></i>
        <span>${formatarDataLead(lead.data)}</span>
      </div>

      <div class="lead-meta-item">
        <i class='bx bx-note'></i>
        <span>${resumoObs}</span>
      </div>

      ${
        resumoExtras
          ? `
            <div class="lead-meta-item">
              <i class='bx bx-message-square-detail'></i>
              <span>${resumoExtras}</span>
            </div>
          `
          : ""
      }

      ${
        resumoHistorico
          ? `
            <div class="lead-meta-item">
              <i class='bx bx-history'></i>
              <span>${resumoHistorico}</span>
            </div>
          `
          : ""
      }
    </div>

    <div class="lead-actions">
      ${
        prevStatus
          ? `<button class="lead-move-btn" data-move-prev="${lead.id}" data-prev-status="${prevStatus}">
               <i class='bx bx-left-arrow-alt'></i>
               ${statusLabels[prevStatus]}
             </button>`
          : ""
      }

      ${
        nextStatus
          ? `<button class="lead-move-btn" data-move-next="${lead.id}" data-next-status="${nextStatus}">
               ${statusLabels[nextStatus]}
               <i class='bx bx-right-arrow-alt'></i>
             </button>`
          : ""
      }
    </div>
  `;

  div.addEventListener("dragstart", () => {
    draggedLeadId = lead.id;
    div.classList.add("dragging");
  });

  div.addEventListener("dragend", () => {
    draggedLeadId = null;
    div.classList.remove("dragging");
  });

  return div;
}

/* =========================
   RENDER
========================= */
function renderColuna(status, leads) {
  const coluna = kanbanLists[status];
  const contador = countEls[status];
  if (!coluna) return;

  const itens = leads.filter((lead) => (lead.status || "lead") === status);

  coluna.innerHTML = "";

  if (contador) {
    contador.textContent = String(itens.length);
  }

  if (!itens.length) {
    coluna.innerHTML = `<div class="empty-kanban">Nenhuma prospecção nesta etapa.</div>`;
    return;
  }

  itens.forEach((lead) => {
    coluna.appendChild(criarLeadCard(lead));
  });
}

function renderKanban() {
  statusFlow.forEach((status) => {
    renderColuna(status, leadsLista);
  });

  if (totalLeadsKanban) {
    totalLeadsKanban.textContent = `${leadsLista.length} prospecç${leadsLista.length === 1 ? "ão" : "ões"}`;
  }

  window.leadsData = [...leadsLista];
  window.dispatchEvent(
    new CustomEvent("leadsUpdated", {
      detail: { leads: [...leadsLista] }
    })
  );
}

/* =========================
   AÇÕES DOS CARDS
========================= */
kanbanBoard?.addEventListener("click", async (e) => {
  const btnDelete = e.target.closest("[data-delete-lead]");
  const btnEdit = e.target.closest("[data-edit-lead]");
  const btnPrev = e.target.closest("[data-move-prev]");
  const btnNext = e.target.closest("[data-move-next]");

  if (btnDelete) {
    const id = btnDelete.dataset.deleteLead;
    const confirm = window.appHelpers?.confirmAction("Deseja remover esta prospecção?");
    if (!confirm) return;

    const result = await removerLead(id);

    if (result.ok) {
      window.appHelpers?.showToast("Prospecção removida com sucesso.", "success");
    } else {
      window.appHelpers?.showToast("Erro ao remover prospecção.", "error");
    }
    return;
  }

  if (btnEdit) {
    const id = btnEdit.dataset.editLead;
    const lead = leadsLista.find((item) => item.id === id);
    if (!lead) return;

    preencherModalParaEdicao(lead);
    return;
  }

  if (btnPrev) {
    const id = btnPrev.dataset.movePrev;
    const novoStatus = btnPrev.dataset.prevStatus;
    await moverLead(id, novoStatus);
    return;
  }

  if (btnNext) {
    const id = btnNext.dataset.moveNext;
    const novoStatus = btnNext.dataset.nextStatus;
    await moverLead(id, novoStatus);
  }
});

/* =========================
   DRAG AND DROP
========================= */
Object.entries(kanbanLists).forEach(([status, coluna]) => {
  if (!coluna) return;

  coluna.addEventListener("dragover", (e) => {
    e.preventDefault();
    coluna.classList.add("drag-over");
  });

  coluna.addEventListener("dragleave", () => {
    coluna.classList.remove("drag-over");
  });

  coluna.addEventListener("drop", async (e) => {
    e.preventDefault();
    coluna.classList.remove("drag-over");

    if (!draggedLeadId) return;

    const lead = leadsLista.find((item) => item.id === draggedLeadId);
    if (!lead) return;

    if ((lead.status || "lead") === status) return;

    await moverLead(draggedLeadId, status);
  });
});

/* =========================
   BOTÃO ATUALIZAR
========================= */
btnRecarregarLeads?.addEventListener("click", () => {
  renderKanban();
  window.appHelpers?.showToast("Prospecções atualizadas.", "info");
});

/* =========================
   REALTIME
========================= */
escutarLeads((leads) => {
  leadsLista = leads.sort((a, b) => {
    const da = String(a.data || "");
    const db = String(b.data || "");
    return db.localeCompare(da);
  });

  renderKanban();
});

/* =========================
   FECHAR COM ESC
========================= */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalLeadBackdrop?.classList.contains("hidden")) {
    fecharModalLead();
  }
});