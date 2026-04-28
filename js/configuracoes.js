import {
  buscarConfiguracoes,
  salvarConfiguracoes,
  escutarConfiguracoes,
  defaultConfig,
  storage
} from "./firebase.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

/* =========================
   ELEMENTOS
========================= */

const configForm = document.getElementById("configForm");

const configNomeEmpresa = document.getElementById("configNomeEmpresa");
const configLogoEmpresa = document.getElementById("configLogoEmpresa");
const configLogoEmpresaArquivo = document.getElementById("configLogoEmpresaArquivo");
const configTelefoneEmpresa = document.getElementById("configTelefoneEmpresa");
const configPixEmpresa = document.getElementById("configPixEmpresa");
const configMensagemLembrete = document.getElementById("configMensagemLembrete");

const previewLogo = document.getElementById("previewLogo");
const previewNomeEmpresa = document.getElementById("previewNomeEmpresa");
const previewTelefoneEmpresa = document.getElementById("previewTelefoneEmpresa");
const previewMensagem = document.getElementById("previewMensagem");
const previewPix = document.getElementById("previewPix");

const brandLogo = document.getElementById("brandLogo");
const headerCompanyLogo = document.getElementById("headerCompanyLogo");

const brandName = document.getElementById("brandName");
const headerCompanyName = document.getElementById("headerCompanyName");
const resumoNomeEmpresa = document.getElementById("resumoNomeEmpresa");

let configuracoesAtuais = { ...defaultConfig };

/* =========================
   HELPERS
========================= */

function safeValue(value, fallback = "") {
  return String(value || fallback || "").trim();
}

function getLogoUrl(url) {
  return safeValue(url, defaultConfig.logoEmpresa);
}

function aplicarLogoEmTodos(url) {
  const logoUrl = getLogoUrl(url);

  [previewLogo, brandLogo, headerCompanyLogo].forEach((img) => {
    if (!img) return;

    img.src = logoUrl;

    img.onerror = () => {
      img.src = defaultConfig.logoEmpresa;
    };
  });
}

function aplicarNomes(nome) {
  if (brandName) brandName.textContent = nome;
  if (headerCompanyName) headerCompanyName.textContent = nome;
  if (resumoNomeEmpresa) resumoNomeEmpresa.textContent = nome;
}

/* =========================
   UPLOAD DA LOGO
========================= */

async function uploadLogo(file) {
  try {
    if (!file) {
      return { ok: false };
    }

    if (!file.type.startsWith("image/")) {
      window.appHelpers?.showToast("Selecione apenas arquivos de imagem.", "error");
      return { ok: false };
    }

    const limite = 5 * 1024 * 1024;

    if (file.size > limite) {
      window.appHelpers?.showToast("A imagem precisa ter no máximo 5MB.", "error");
      return { ok: false };
    }

    const extensao = file.name.split(".").pop() || "png";
    const fileName = `logo_${Date.now()}.${extensao}`;
    const storageRef = ref(storage, `logos_empresa/${fileName}`);

    await uploadBytes(storageRef, file);

    const url = await getDownloadURL(storageRef);

    return {
      ok: true,
      url,
      path: `logos_empresa/${fileName}`
    };
  } catch (error) {
    console.error("Erro ao subir logo:", error);
    return { ok: false, error };
  }
}

/* =========================
   APLICAR CONFIG NA UI
========================= */

function aplicarConfiguracoesNaUI(config = {}) {
  configuracoesAtuais = {
    ...defaultConfig,
    ...config
  };

  const nome = safeValue(configuracoesAtuais.nomeEmpresa, defaultConfig.nomeEmpresa);
  const logo = getLogoUrl(configuracoesAtuais.logoEmpresa);
  const telefone = safeValue(configuracoesAtuais.telefoneEmpresa);
  const pix = safeValue(configuracoesAtuais.pixEmpresa);
  const mensagem = safeValue(
    configuracoesAtuais.mensagemLembrete,
    defaultConfig.mensagemLembrete
  );

  if (configNomeEmpresa) configNomeEmpresa.value = nome;
  if (configLogoEmpresa) configLogoEmpresa.value = logo;
  if (configTelefoneEmpresa) configTelefoneEmpresa.value = telefone;
  if (configPixEmpresa) configPixEmpresa.value = pix;
  if (configMensagemLembrete) configMensagemLembrete.value = mensagem;

  if (previewNomeEmpresa) previewNomeEmpresa.textContent = nome;
  if (previewTelefoneEmpresa) {
    previewTelefoneEmpresa.textContent = telefone || "(00) 00000-0000";
  }
  if (previewMensagem) previewMensagem.textContent = mensagem;
  if (previewPix) previewPix.textContent = pix || "Não informado";

  aplicarNomes(nome);
  aplicarLogoEmTodos(logo);

  window.companyConfig = {
    ...configuracoesAtuais
  };

  window.dispatchEvent(
    new CustomEvent("configUpdated", {
      detail: {
        ...configuracoesAtuais
      }
    })
  );
}

/* =========================
   PREVIEW DA IMAGEM
========================= */

configLogoEmpresaArquivo?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    window.appHelpers?.showToast("Selecione apenas arquivos de imagem.", "error");
    configLogoEmpresaArquivo.value = "";
    return;
  }

  const localUrl = URL.createObjectURL(file);

  aplicarLogoEmTodos(localUrl);
});

/* =========================
   PREVIEW AO DIGITAR
========================= */

[
  configNomeEmpresa,
  configTelefoneEmpresa,
  configPixEmpresa,
  configMensagemLembrete
].forEach((field) => {
  field?.addEventListener("input", () => {
    aplicarConfiguracoesNaUI({
      ...configuracoesAtuais,
      nomeEmpresa: configNomeEmpresa?.value || defaultConfig.nomeEmpresa,
      logoEmpresa: configLogoEmpresa?.value || configuracoesAtuais.logoEmpresa,
      telefoneEmpresa: configTelefoneEmpresa?.value || "",
      pixEmpresa: configPixEmpresa?.value || "",
      mensagemLembrete:
        configMensagemLembrete?.value || defaultConfig.mensagemLembrete
    });
  });
});

/* =========================
   SALVAR CONFIG
========================= */

configForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  let logoUrlFinal =
    configLogoEmpresa?.value ||
    configuracoesAtuais.logoEmpresa ||
    defaultConfig.logoEmpresa;

  let logoPathFinal = configuracoesAtuais.logoEmpresaPath || "";

  const file = configLogoEmpresaArquivo?.files?.[0];

  if (file) {
    window.appHelpers?.showToast("Enviando logo...", "info");

    const upload = await uploadLogo(file);

    if (!upload.ok) {
      window.appHelpers?.showToast("Erro ao enviar logo.", "error");
      return;
    }

    logoUrlFinal = upload.url;
    logoPathFinal = upload.path;

    if (configLogoEmpresa) {
      configLogoEmpresa.value = logoUrlFinal;
    }
  }

  const payload = {
    nomeEmpresa: configNomeEmpresa?.value?.trim() || defaultConfig.nomeEmpresa,
    logoEmpresa: logoUrlFinal,
    logoEmpresaPath: logoPathFinal,
    telefoneEmpresa: configTelefoneEmpresa?.value?.trim() || "",
    pixEmpresa: configPixEmpresa?.value?.trim() || "",
    mensagemLembrete:
      configMensagemLembrete?.value?.trim() || defaultConfig.mensagemLembrete
  };

  const result = await salvarConfiguracoes(payload);

  if (result.ok) {
    if (configLogoEmpresaArquivo) {
      configLogoEmpresaArquivo.value = "";
    }

    aplicarConfiguracoesNaUI(payload);
    window.appHelpers?.showToast("Configurações salvas com sucesso.", "success");
  } else {
    window.appHelpers?.showToast("Erro ao salvar configurações.", "error");
  }
});

/* =========================
   CARREGAMENTO INICIAL
========================= */

async function iniciar() {
  const config = await buscarConfiguracoes();
  aplicarConfiguracoesNaUI(config);
}

/* =========================
   TEMPO REAL
========================= */

escutarConfiguracoes((config) => {
  aplicarConfiguracoesNaUI(config);
});

/* =========================
   GLOBAL
========================= */

window.getCompanyConfig = function () {
  return {
    ...defaultConfig,
    ...(window.companyConfig || {})
  };
};

document.addEventListener("DOMContentLoaded", iniciar);