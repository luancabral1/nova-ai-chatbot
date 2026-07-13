// NOVA — chatbot frontend (HTML/CSS/JS puro)
// Este ficheiro comunica exclusivamente com o backend local (server.js),
// que por sua vez fala com a API OpenAI. Nenhuma chave de API é usada aqui.

const THEME_KEY = "nova.theme";
const ONLINE_KEY = "nova.pesquisar";

const state = {
  conversas: [], // resumos vindos de /api/conversas
  conversaAtual: null, // conversa completa (com mensagens) vinda de /api/conversas/:id
  enviando: false,
};

// ---------------------------------------------------------------
// Tema (claro/escuro)
// ---------------------------------------------------------------
function aplicarTema(tema) {
  document.documentElement.setAttribute("data-theme", tema);
  localStorage.setItem(THEME_KEY, tema);
  document.getElementById("themeLabel").textContent =
    tema === "dark" ? "Modo claro" : "Modo escuro";
}

// ---------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------
function escapeHTML(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

function formatarData(valor) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "";
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

async function apiFetch(url, options) {
  const res = await fetch(url, options);
  let dados = null;
  try {
    dados = await res.json();
  } catch {
    dados = null;
  }
  if (!res.ok) {
    throw new Error(dados?.erro || `Erro ${res.status} ao contactar o servidor.`);
  }
  return dados;
}

// ---------------------------------------------------------------
// Render: lista de conversas (sidebar)
// ---------------------------------------------------------------
function renderSidebar() {
  const list = document.getElementById("conversationList");
  list.innerHTML = "";

  if (state.conversas.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "empty-list";
    vazio.textContent = "Nenhuma conversa salva ainda.";
    list.appendChild(vazio);
    return;
  }

  state.conversas.forEach((c) => {
    const el = document.createElement("div");
    el.className =
      "conv-item" + (c.id === state.conversaAtual?.id ? " active" : "");
    el.innerHTML = `
      <span class="conv-title">
        ${escapeHTML(c.titulo || "Conversa sem título")}
        <span class="conv-meta">${c.totalMensagens} msgs · ${formatarData(c.atualizadoEm)}</span>
      </span>
      <button class="conv-del" title="Apagar">✕</button>`;
    el.onclick = (e) => {
      if (e.target.classList.contains("conv-del")) {
        apagarConversa(c.id, c.titulo);
        return;
      }
      abrirConversa(c.id);
      document.getElementById("sidebar").classList.remove("open");
    };
    list.appendChild(el);
  });
}

// ---------------------------------------------------------------
// Render: área de mensagens
// ---------------------------------------------------------------
function renderMessages() {
  const box = document.getElementById("messages");
  const conv = state.conversaAtual;
  document.getElementById("chatTitle").textContent =
    conv?.titulo || "Nova conversa";

  if (!conv || !conv.mensagens?.length) {
    box.innerHTML = "";
    box.appendChild(welcomeNode());
    bindSuggestions();
    return;
  }

  box.innerHTML = '<div class="msg-wrap" id="msgWrap"></div>';
  const wrap = box.querySelector("#msgWrap");
  conv.mensagens.forEach((m) => wrap.appendChild(messageNode(m)));
  box.scrollTop = box.scrollHeight;
}

function fontesNode(fontes) {
  const div = document.createElement("div");
  div.className = "fontes";
  const titulo = document.createElement("span");
  titulo.className = "fontes-titulo";
  titulo.textContent = "Fontes pesquisadas online";
  const ul = document.createElement("ul");
  ul.className = "fontes-lista";
  fontes.forEach((f) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = f.link;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = f.titulo || f.link;
    li.appendChild(a);
    if (f.resumo) {
      const resumo = document.createElement("span");
      resumo.className = "resumo";
      resumo.textContent = f.resumo;
      li.appendChild(resumo);
    }
    ul.appendChild(li);
  });
  div.append(titulo, ul);
  return div;
}

function messageNode(m, opts = {}) {
  const el = document.createElement("div");
  el.className = "msg " + m.role + (opts.erro ? " error" : "");
  el.innerHTML = `<div class="avatar">${m.role === "user" ? "EU" : "AI"}</div>
    <div class="msg-body"></div>`;
  const body = el.querySelector(".msg-body");

  if (opts.pensando) {
    body.innerHTML =
      '<span class="thinking"><span></span><span></span><span></span></span>';
  } else {
    body.textContent = m.content || "";
    if (Array.isArray(m.fontes) && m.fontes.length > 0) {
      body.after(fontesNode(m.fontes));
    }
  }
  return el;
}

function welcomeNode() {
  const t = document.createElement("div");
  t.className = "welcome";
  t.innerHTML = `
    <div class="welcome-badge">// SISTEMA ONLINE</div>
    <h2>Olá. Como posso ajudar hoje?</h2>
    <p>Pergunte algo, peça uma ideia ou explore um tema. Posso pesquisar online antes de responder.</p>
    <div class="suggestions" id="suggestions">
      <button class="suggestion">Quais as últimas notícias sobre inteligência artificial?</button>
      <button class="suggestion">Explique computação quântica de forma simples</button>
      <button class="suggestion">Ideias criativas para um projeto de portfólio</button>
      <button class="suggestion">Resuma as vantagens do Rust vs Go</button>
    </div>`;
  return t;
}

function bindSuggestions() {
  document.querySelectorAll(".suggestion").forEach((b) => {
    b.onclick = () => {
      document.getElementById("input").value = b.textContent;
      enviarPergunta();
    };
  });
}

function render() {
  renderSidebar();
  renderMessages();
}

// ---------------------------------------------------------------
// Chamadas ao backend — conversas
// ---------------------------------------------------------------
async function carregarConversas() {
  try {
    state.conversas = await apiFetch("/api/conversas");
  } catch (error) {
    console.error("Erro ao carregar conversas:", error);
    state.conversas = [];
  }
  renderSidebar();
}

async function abrirConversa(id) {
  try {
    await apiFetch(`/api/conversas/${id}/usar`, { method: "POST" });
    const conversa = await apiFetch(`/api/conversas/${id}`);
    state.conversaAtual = conversa;
    render();
  } catch (error) {
    alert(error.message);
  }
}

async function novaConversa() {
  try {
    await apiFetch("/api/conversas/nova", { method: "POST" });
  } catch (error) {
    console.error("Erro ao iniciar nova conversa:", error);
  }
  state.conversaAtual = null;
  render();
}

async function apagarConversa(id, titulo) {
  if (!confirm(`Apagar a conversa "${titulo}"?`)) return;
  try {
    await apiFetch(`/api/conversas/${id}`, { method: "DELETE" });
    if (state.conversaAtual?.id === id) state.conversaAtual = null;
    await carregarConversas();
    render();
  } catch (error) {
    alert(error.message);
  }
}

async function limparHistorico() {
  if (!confirm("Apagar todo o histórico de conversas?")) return;
  try {
    await apiFetch("/api/conversas", { method: "DELETE" });
    state.conversaAtual = null;
    state.conversas = [];
    render();
  } catch (error) {
    alert(error.message);
  }
}

// ---------------------------------------------------------------
// Envio de mensagens
// ---------------------------------------------------------------
async function enviarPergunta() {
  if (state.enviando) return;
  const input = document.getElementById("input");
  const pergunta = input.value.trim();
  if (!pergunta) return;

  const pesquisar = document.getElementById("onlineToggle").checked;
  localStorage.setItem(ONLINE_KEY, String(pesquisar));

  // Garante que existe uma conversa "de trabalho" para mostrar já a pergunta do utilizador
  if (!state.conversaAtual) {
    state.conversaAtual = {
      id: null,
      titulo: pergunta.slice(0, 40) + (pergunta.length > 40 ? "…" : ""),
      mensagens: [],
    };
  }

  const mensagemUsuario = {
    role: "user",
    content: pergunta,
    criadoEm: new Date().toISOString(),
  };
  state.conversaAtual.mensagens.push(mensagemUsuario);

  input.value = "";
  autoresize();
  render();

  // Mostra indicador "A IA está a pensar..."
  const box = document.getElementById("messages");
  const wrap = box.querySelector("#msgWrap") || box;
  const pensando = messageNode({ role: "assistant" }, { pensando: true });
  wrap.appendChild(pensando);
  box.scrollTop = box.scrollHeight;

  state.enviando = true;
  document.getElementById("sendBtn").disabled = true;

  try {
    const dados = await apiFetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pergunta,
        pesquisar,
        conversaId: state.conversaAtual.id,
      }),
    });

    const mensagemIA = dados.mensagem || {
      role: "assistant",
      content: dados.resposta,
      criadoEm: new Date().toISOString(),
      fontes: dados.fontes || [],
    };

    state.conversaAtual.id = dados.conversaId;
    state.conversaAtual.titulo = dados.conversa?.titulo || state.conversaAtual.titulo;
    state.conversaAtual.mensagens.push(mensagemIA);

    await carregarConversas();
    render();
  } catch (error) {
    state.conversaAtual.mensagens.push({
      role: "assistant",
      content: `Erro: ${error.message}`,
      criadoEm: new Date().toISOString(),
    });
    render();
  } finally {
    state.enviando = false;
    document.getElementById("sendBtn").disabled = false;
    input.focus();
  }
}

// ---------------------------------------------------------------
// Exportar conversa
// ---------------------------------------------------------------
function exportarConversa() {
  const conv = state.conversaAtual;
  if (!conv?.mensagens?.length) {
    alert("Não há conversa para exportar.");
    return;
  }

  const linhas = [`Conversa: ${conv.titulo}`, ""];
  conv.mensagens.forEach((m) => {
    const autor = m.role === "user" ? "Você" : "IA";
    linhas.push(`[${autor}] ${m.content}`);
    if (Array.isArray(m.fontes) && m.fontes.length > 0) {
      linhas.push("Fontes:");
      m.fontes.forEach((f) => linhas.push(`- ${f.titulo}: ${f.link}`));
    }
    linhas.push("");
  });

  const slug = conv.titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);

  const blob = new Blob([linhas.join("\n")], {
    type: "text/plain;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${slug || "conversa"}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------------------------------------------------------------
// Input: auto-resize
// ---------------------------------------------------------------
function autoresize() {
  const el = document.getElementById("input");
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 200) + "px";
}

// ---------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------
async function init() {
  aplicarTema(localStorage.getItem(THEME_KEY) || "dark");

  const pesquisaSalva = localStorage.getItem(ONLINE_KEY);
  document.getElementById("onlineToggle").checked =
    pesquisaSalva === null ? true : pesquisaSalva === "true";

  document.getElementById("newChatBtn").onclick = novaConversa;
  document.getElementById("clearAllBtn").onclick = limparHistorico;
  document.getElementById("themeBtn").onclick = () =>
    aplicarTema(
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "light"
        : "dark",
    );
  document.getElementById("exportBtn").onclick = exportarConversa;
  document.getElementById("sendBtn").onclick = enviarPergunta;
  document.getElementById("menuBtn").onclick = () =>
    document.getElementById("sidebar").classList.toggle("open");

  const input = document.getElementById("input");
  input.addEventListener("input", autoresize);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      enviarPergunta();
    }
  });

  render();
  await carregarConversas();
}

init();
