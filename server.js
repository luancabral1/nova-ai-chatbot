require("dotenv").config();

const fs = require("fs");
const path = require("path");
const express = require("express");
const session = require("express-session");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 3000;

// Arquivo onde as conversas antigas serao guardadas
const DATA_FILE = path.join(__dirname, "conversas.json");

// Verifica se a chave da OpenAI existe
if (!process.env.OPENAI_API_KEY) {
  console.error("Erro: OPENAI_API_KEY nao foi encontrada no arquivo .env.");
  process.exit(1);
}

// Cliente da OpenAI
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.use(express.json({ limit: "1mb" }));

// Sessao para saber qual conversa o usuario esta usando
app.use(
  session({
    secret: process.env.SESSION_SECRET || "chatbot-trabalho-2026",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60, // 1 hora
      httpOnly: true,
      sameSite: "lax",
      secure: false, // false para localhost
    },
  }),
);

// Serve os arquivos da pasta frontend
app.use(express.static(path.join(__dirname, "frontend")));

// Le conversas salvas
function lerConversas() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return [];
    }

    const conteudo = fs.readFileSync(DATA_FILE, "utf8").trim();

    if (!conteudo) {
      return [];
    }

    return JSON.parse(conteudo);
  } catch (error) {
    console.error("Erro ao ler conversas.json:", error);
    return [];
  }
}

// Salva conversas no arquivo
function salvarConversas(conversas) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(conversas, null, 2), "utf8");
}

// Cria um ID simples para cada conversa
function criarId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Cria titulo automatico com base na primeira pergunta
function criarTitulo(pergunta) {
  const texto = pergunta.trim().replace(/\s+/g, " ");

  if (texto.length <= 40) {
    return texto;
  }

  return `${texto.slice(0, 40)}...`;
}

function resumoDaConversa(conversa) {
  return {
    id: conversa.id,
    titulo: conversa.titulo,
    criadoEm: conversa.criadoEm,
    atualizadoEm: conversa.atualizadoEm,
    totalMensagens: conversa.mensagens.length,
  };
}

// Prepara mensagens antigas para enviar para a IA
function prepararMensagensParaIA(mensagens) {
  return mensagens
    .filter((msg) => ["user", "assistant"].includes(msg.role) && msg.content)
    .map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));
}

function extrairFontesDaResposta(respostaIA) {
  const fontes = new Map();
  const visitados = new WeakSet();

  function visitar(valor) {
    if (!valor || typeof valor !== "object" || visitados.has(valor)) {
      return;
    }

    visitados.add(valor);

    if (Array.isArray(valor)) {
      valor.forEach(visitar);
      return;
    }

    const link = valor.url || valor.link;
    if (typeof link === "string" && link.startsWith("http")) {
      fontes.set(link, {
        titulo: valor.title || valor.titulo || link,
        link,
        resumo: valor.snippet || valor.resumo || "",
      });
    }

    Object.values(valor).forEach(visitar);
  }

  visitar(respostaIA.output);
  return Array.from(fontes.values()).slice(0, 5);
}

// Rota principal do chatbot
app.post("/api/chat", async (req, res) => {
  try {
    const pergunta =
      typeof req.body.pergunta === "string" ? req.body.pergunta.trim() : "";
    const conversaId =
      typeof req.body.conversaId === "string" ? req.body.conversaId : null;
    const pesquisaSolicitada = req.body.pesquisar !== false;

    if (!pergunta) {
      return res.status(400).json({
        erro: "Digite uma pergunta antes de enviar.",
      });
    }

    const conversas = lerConversas();

    let conversa =
      conversas.find((item) => item.id === conversaId) ||
      conversas.find((item) => item.id === req.session.conversaId);

    // Se nao existir conversa, cria uma nova
    if (!conversa) {
      conversa = {
        id: criarId(),
        titulo: criarTitulo(pergunta),
        criadoEm: new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        mensagens: [],
      };

      conversas.unshift(conversa);
    }

    req.session.conversaId = conversa.id;

    // Pega as ultimas 20 mensagens para manter memoria
    const ultimasMensagens = prepararMensagensParaIA(
      conversa.mensagens.slice(-20),
    );

    const inputParaIA = [
      ...ultimasMensagens,
      {
        role: "user",
        content: pergunta,
      },
    ];

    /*
      Pesquisa online:
      - A checkbox do frontend controla cada pergunta.
      - OPENAI_WEB_SEARCH=false desativa a pesquisa para o projeto inteiro.
      - A pesquisa usa a ferramenta web_search da propria OpenAI.
    */
    const usarPesquisaOnline =
      pesquisaSolicitada && process.env.OPENAI_WEB_SEARCH !== "false";

    const configResposta = {
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",

      instructions:
        "Voce e um chatbot educacional. Responda em portugues, de forma clara, correta e objetiva. Use a pesquisa online apenas como apoio e nao liste links ou fontes no final.",

      input: inputParaIA,

      max_output_tokens: 500,
    };

    // Adiciona a ferramenta de pesquisa online da propria OpenAI
    if (usarPesquisaOnline) {
      configResposta.tools = [
        {
          type: "web_search",
          search_context_size: "low",
        },
      ];

      // Obriga a IA a pesquisar antes de responder
      configResposta.tool_choice = "required";
    }

    const respostaIA = await client.responses.create(configResposta);

    const textoResposta = respostaIA.output_text?.trim();

    if (!textoResposta) {
      throw new Error("A IA nao retornou uma resposta em texto.");
    }

    const agora = new Date().toISOString();
    const fontes = usarPesquisaOnline
      ? extrairFontesDaResposta(respostaIA)
      : [];
    const mensagemUsuario = {
      role: "user",
      content: pergunta,
      criadoEm: agora,
    };
    const mensagemIA = {
      role: "assistant",
      content: textoResposta,
      criadoEm: agora,
      fontes,
    };

    conversa.mensagens.push(mensagemUsuario, mensagemIA);
    conversa.atualizadoEm = agora;
    conversas.sort(
      (a, b) => new Date(b.atualizadoEm) - new Date(a.atualizadoEm),
    );

    salvarConversas(conversas);

    res.json({
      conversaId: conversa.id,
      conversa: resumoDaConversa(conversa),
      mensagem: mensagemIA,
      resposta: textoResposta,
      fontes,
    });
  } catch (error) {
    console.error("Erro no /api/chat:");
    console.error(error);

    if (error.status === 429) {
      return res.status(429).json({
        erro: "A API key atingiu o limite de uso ou esta sem creditos. Peca ao professor para verificar a cota/billing ou fornecer outra chave.",
      });
    }

    res.status(error.status || 500).json({
      erro:
        error.message ||
        "Nao foi possivel obter uma resposta da inteligencia artificial.",
    });
  }
});

// Lista conversas antigas
app.get("/api/conversas", (req, res) => {
  const conversas = lerConversas().sort(
    (a, b) => new Date(b.atualizadoEm) - new Date(a.atualizadoEm),
  );

  res.json(conversas.map(resumoDaConversa));
});

// Abre uma conversa especifica
app.get("/api/conversas/:id", (req, res) => {
  const conversas = lerConversas();
  const conversa = conversas.find((item) => item.id === req.params.id);

  if (!conversa) {
    return res.status(404).json({
      erro: "Conversa nao encontrada.",
    });
  }

  res.json(conversa);
});

// Define uma conversa antiga como conversa atual
app.post("/api/conversas/:id/usar", (req, res) => {
  const conversas = lerConversas();
  const conversa = conversas.find((item) => item.id === req.params.id);

  if (!conversa) {
    return res.status(404).json({
      erro: "Conversa nao encontrada.",
    });
  }

  req.session.conversaId = conversa.id;

  res.json({
    mensagem: "Conversa selecionada.",
    conversa,
  });
});

// Comeca uma nova conversa
app.post("/api/conversas/nova", (req, res) => {
  req.session.conversaId = null;

  res.json({
    mensagem: "Nova conversa iniciada.",
  });
});

// Apaga todo o historico
app.delete("/api/conversas", (req, res) => {
  salvarConversas([]);
  req.session.conversaId = null;

  res.json({
    mensagem: "Historico apagado.",
  });
});

// Apaga uma conversa antiga
app.delete("/api/conversas/:id", (req, res) => {
  let conversas = lerConversas();

  const conversaExiste = conversas.some((item) => item.id === req.params.id);

  if (!conversaExiste) {
    return res.status(404).json({
      erro: "Conversa nao encontrada.",
    });
  }

  conversas = conversas.filter((item) => item.id !== req.params.id);

  salvarConversas(conversas);

  if (req.session.conversaId === req.params.id) {
    req.session.conversaId = null;
  }

  res.json({
    mensagem: "Conversa apagada.",
  });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
