# NOVA — AI Chatbot with Memory & Web Search

> Read this in [Português](README.pt-BR.md).

A full-stack AI chatbot built with **Node.js**, **Express 5** and the **OpenAI Responses API**. NOVA keeps per-conversation memory, can search the web before answering, and ships with a clean, responsive, custom-built UI (no frontend framework).

Originally built as a final project for a Programming AI Systems course; cleaned up and documented here as a portfolio piece.

## Features

- **Conversational memory** — every conversation is persisted (JSON file store) and the last messages are replayed to the model on each request, so context carries across turns and page reloads.
- **Live web search** — a per-message toggle lets the user enable OpenAI's native `web_search` tool so answers can cite current information, with sources displayed under each reply.
- **Conversation history sidebar** — list, reopen, rename (auto-titled) and delete past conversations.
- **Light/dark theme** with preference saved locally.
- **Export to `.txt`** — download any conversation, including cited sources.
- **No framework frontend** — plain HTML/CSS/JS talking to the backend exclusively through `fetch()`; the API key never reaches the browser.
- **Friendly error handling** — rate limits and API errors surface as readable chat messages instead of crashes.

## Tech stack

| Layer      | Technology |
|------------|------------|
| Backend    | Node.js, Express 5, express-session, dotenv |
| AI         | OpenAI Node SDK (`openai`), Responses API + `web_search` tool |
| Storage    | Flat-file JSON (`conversas.json`) — no database required |
| Frontend   | HTML5, CSS3, vanilla JavaScript (`fetch` API) |

## Architecture

```mermaid
flowchart LR
    User(("User")) -->|HTTP / fetch| FE[Frontend<br/>HTML + CSS + JS]
    FE -->|/api/chat, /api/conversas| BE[Express Server]
    BE -->|session cookie| BE
    BE -->|Responses API + web_search| OpenAI[(OpenAI API)]
    BE -->|read/write| Store[(conversas.json)]
```

## Getting started

### Requirements

- Node.js 18+ (20+ recommended)
- An OpenAI API key

### Installation

```bash
git clone https://github.com/your-github-username/nova-ai-chatbot.git
cd nova-ai-chatbot
npm install
```

### Configuration

Copy `.env.example` to `.env` and fill in your own values:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4.1-mini
OPENAI_WEB_SEARCH=true
SESSION_SECRET=any_random_secret_string
PORT=3000
```

`.env` is git-ignored — never commit real API keys.

### Run

```bash
npm start        # production
npm run dev       # auto-restart on changes (nodemon)
```

Then open `http://localhost:3000`. The Express server also serves the frontend, so no separate static server is needed.

## Project structure

```
.
├── server.js            # Express backend: /api routes, OpenAI integration, persistence
├── package.json
├── conversas.json         # Local conversation history (git-ignored, generated at runtime)
├── .env.example
└── frontend/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Known limitations

- Single-file JSON storage is meant for demos, not multi-user production use.
- No real authentication — only session cookies distinguish visitors.
- No response streaming; long web-search-assisted answers may take a few seconds.
- No automated test suite yet.

## License

Released under the [MIT License](LICENSE).

## Author

**Luan Cabral** — [luancabralcon@gmail.com](mailto:luancabralcon@gmail.com)
