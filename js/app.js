const navButtons = document.querySelectorAll(".nav-btn");
const tabSections = document.querySelectorAll(".tab-section");
const pageTitle = document.getElementById("pageTitle");

const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebarToggle = document.getElementById("sidebarToggle");

const toastContainer = document.getElementById("toastContainer");

const pageTitles = {
  monitoramento: "Monitoramento",
  clientes: "Cadastro de Clientes",
  prospeccao: "Prospecção",
  contas: "Contas a Pagar",
  pdv: "PDV - Vendas",
  produtos: "Cadastro de Produtos",
  relatorios: "Relatórios e Gestão",
  configuracoes: "Configurações"
};

/* =========================
   NAVEGAÇÃO ENTRE ABAS
========================= */
function activateTab(tabKey) {
  if (!tabKey) return;

  const targetSection = document.getElementById(`tab-${tabKey}`);

  if (!targetSection) {
    console.warn(`Aba não encontrada: tab-${tabKey}`);
    return;
  }

  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabKey);
  });

  tabSections.forEach((section) => {
    section.classList.toggle("active", section.id === `tab-${tabKey}`);
  });

  if (pageTitle) {
    pageTitle.textContent = pageTitles[tabKey] || "Gerenciamento de Clientes";
  }

  closeSidebarMobile();

  window.dispatchEvent(
    new CustomEvent("tabChanged", {
      detail: { tab: tabKey }
    })
  );
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tabKey = btn.dataset.tab;
    activateTab(tabKey);
  });
});

/* =========================
   SIDEBAR RESPONSIVA
========================= */
function openSidebarMobile() {
  if (!sidebar) return;
  sidebar.classList.add("open");
  sidebarOverlay?.classList.add("show");
  document.body.style.overflow = "hidden";
}

function closeSidebarMobile() {
  if (!sidebar) return;
  sidebar.classList.remove("open");
  sidebarOverlay?.classList.remove("show");
  document.body.style.overflow = "";
}

mobileMenuBtn?.addEventListener("click", openSidebarMobile);
sidebarToggle?.addEventListener("click", openSidebarMobile);
sidebarOverlay?.addEventListener("click", closeSidebarMobile);

window.addEventListener("resize", () => {
  if (window.innerWidth > 900) {
    closeSidebarMobile();
  }
});

/* =========================
   TOAST GLOBAL
========================= */
function showToast(message, type = "info", duration = 3000) {
  if (!toastContainer) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";
    toast.style.transition = "all 0.25s ease";

    setTimeout(() => {
      toast.remove();
    }, 250);
  }, duration);
}

/* =========================
   HELPERS GLOBAIS
========================= */
function confirmAction(message = "Tem certeza que deseja continuar?") {
  return window.confirm(message);
}

function formatInputPhone(inputElement) {
  if (!inputElement) return;

  inputElement.addEventListener("input", (e) => {
    let value = e.target.value.replace(/\D/g, "");

    if (value.length > 11) value = value.slice(0, 11);

    if (value.length <= 10) {
      value = value.replace(/^(\d{2})(\d{0,4})(\d{0,4}).*/, (match, ddd, p1, p2) => {
        if (!p1) return ddd ? `(${ddd}` : "";
        if (!p2) return `(${ddd}) ${p1}`;
        return `(${ddd}) ${p1}-${p2}`;
      });
    } else {
      value = value.replace(/^(\d{2})(\d{0,5})(\d{0,4}).*/, (match, ddd, p1, p2) => {
        if (!p1) return ddd ? `(${ddd}` : "";
        if (!p2) return `(${ddd}) ${p1}`;
        return `(${ddd}) ${p1}-${p2}`;
      });
    }

    e.target.value = value;
  });
}

function moneyMask(inputElement) {
  if (!inputElement) return;

  inputElement.addEventListener("input", (e) => {
    const cursor = e.target.selectionStart;
    const raw = e.target.value.replace(",", ".");
    e.target.value = raw;
    e.target.setSelectionRange(cursor, cursor);
  });
}

function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* =========================
   EXPOR FUNÇÕES GLOBAIS
========================= */
window.appHelpers = {
  showToast,
  confirmAction,
  activateTab,
  formatInputPhone,
  moneyMask,
  debounce,
  openSidebarMobile,
  closeSidebarMobile
};

/* =========================
   INICIALIZAÇÃO
========================= */
document.addEventListener("DOMContentLoaded", () => {
  activateTab("monitoramento");
});