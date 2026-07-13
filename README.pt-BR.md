# NOVA — Chatbot com IA, Memória e Pesquisa Online

> Read this in [English](README.md).

Chatbot full-stack construído com **Node.js**, **Express 5** e a **Responses API da OpenAI**. O NOVA mantém memória por conversa, pode pesquisar na web antes de responder e tem uma interface própria, responsiva e sem frameworks de frontend.

Projeto originalmente desenvolvido como trabalho final da disciplina de Programação com Sistemas de Inteligência Artificial; organizado e documentado aqui como peça de portfólio.

## Funcionalidades

- **Memória de conversa** — cada conversa é persistida (arquivo JSON) e as últimas mensagens são reenviadas ao modelo a cada pedido, mantendo o contexto entre interações e recarregamentos de página.
- **Pesquisa online em tempo real** — um interruptor por mensagem ativa a ferramenta nativa `web_search` da OpenAI, com as fontes exibidas abaixo de cada resposta.
- **Histórico de conversas na barra lateral** — listar, reabrir, título automático e apagar conversas antigas.
- **Tema claro/escuro** com preferência salva localmente.
- **Exportação para `.txt`** — baixe qualquer conversa, incluindo as fontes citadas.
- **Frontend sem framework** — HTML/CSS/JS puro, comunicando com o backend apenas via `fetch()`; a chave de API nunca chega ao navegador.
- **Tratamento de erros amigável** — limites de uso e erros de API aparecem como mensagens legíveis no próprio chat.

## Tecnologias

| Camada     | Tecnologia |
|------------|------------|
| Backend    | Node.js, Express 5, express-session, dotenv |
| IA         | SDK oficial da OpenAI (`openai`), Responses API + ferramenta `web_search` |
| Armazenamento | Arquivo JSON simples (`conversas.json`) — sem necessidade de banco de dados |
| Frontend   | HTML5, CSS3, JavaScript puro (`fetch`) |

## Arquitetura

```mermaid
flowchart LR
    User(("Usuário")) -->|HTTP / fetch| FE[Frontend<br/>HTML + CSS + JS]
    FE -->|/api/chat, /api/conversas| BE[Servidor Express]
    BE -->|cookie de sessão| BE
    BE -->|Responses API + web_search| OpenAI[(API OpenAI)]
    BE -->|leitura/escrita| Store[(conversas.json)]
```

## Como executar

### Requisitos

- Node.js 18+ (recomendado 20+)
- Uma chave de API da OpenAI

### Instalação

```bash
git clone https://github.com/your-github-username/nova-ai-chatbot.git
cd nova-ai-chatbot
npm install
```

### Configuração

Copie `.env.example` para `.env` e preencha com seus próprios valores:

```env
OPENAI_API_KEY=sua_chave_da_openai
OPENAI_MODEL=gpt-4.1-mini
OPENAI_WEB_SEARCH=true
SESSION_SECRET=uma_frase_secreta_qualquer
PORT=3000
```

O `.env` está no `.gitignore` — nunca faça commit de chaves reais.

### Executar

```bash
npm start        # produção
npm run dev       # reinício automático (nodemon)
```

Depois, abra `http://localhost:3000`. O próprio servidor Express serve o frontend, não é necessário um servidor estático separado.

## Estrutura do projeto

```
.
├── server.js            # Backend Express: rotas /api, integração com a OpenAI, persistência
├── package.json
├── conversas.json         # Histórico local de conversas (ignorado pelo git, gerado em runtime)
├── .env.example
└── frontend/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Limitações conhecidas

- Armazenamento em arquivo único é adequado para demonstração, não para produção multiusuário.
- Sem autenticação real — apenas cookies de sessão diferenciam visitantes.
- Sem streaming de resposta; respostas longas com pesquisa online podem levar alguns segundos.
- Ainda sem testes automatizados.

## Licença

Distribuído sob a [Licença MIT](LICENSE).

## Autor

**Luan Cabral** — [luancabralcon@gmail.com](mailto:luancabralcon@gmail.com)
