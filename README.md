# Caderno de Escrita Digital — Prof. Leomir

Aplicação web (PWA) de caderno digital de escrita livre estilo **Xournal++**, otimizada para mesa digitalizadora (Wacom), fórmulas matemáticas com **MathJax (LaTeX)**, importação de **PDF** via **PDF.js** e sincronização em nuvem usando **Google Planilhas + Google Apps Script** como backend.

## Estrutura do projeto

- `index.html` — Aplicação completa do caderno digital (interface, canvas vetorial, ferramentas de escrita/geometria, LaTeX, PDF e sincronização offline/nuvem).
- `config.example.js` — Modelo de configuração com a URL do Google Apps Script.
- `config.js` — Arquivo local (ignorado pelo Git) com a sua URL real do Web App (`/exec`).
- `manifest.json` e `sw.js` — Suporte a PWA e funcionamento offline.
- `favicon.svg`, `icon-192.png`, `icon-512.png` — Ícones do aplicativo.
- `backend/Code.gs` — Código do **Google Apps Script** que armazena o índice de cadernos/tópicos e as folhas vetoriais na própria Planilha Google (dividindo automaticamente em blocos de 45.000 caracteres).

## Como configurar

### 1. Backend no Google Planilhas (Apps Script)

1. Crie uma nova **Planilha Google** no seu Google Drive (ex.: `Backend Escrita Caderno`).
2. No menu superior, vá em **Extensões > Apps Script**.
3. Apague o código inicial, cole todo o conteúdo de [`backend/Code.gs`](backend/Code.gs) e salve (`Ctrl+S`).
4. Clique em **Implantar > Nova implantação**.
5. Escolha o tipo **App da Web**:
   - **Executar como:** `Eu` (seu e-mail)
   - **Quem pode acessar:** `Qualquer pessoa`
6. Clique em **Implantar**, autorize as permissões e copie a URL gerada (terminada em `/exec`).

### 2. Frontend (`config.js`)

1. Copie `config.example.js` para `config.js`:
   ```bash
   cp config.example.js config.js
   ```
2. Edite `config.js` e substitua o valor de `GAS_URL` pela URL `/exec` copiada no passo anterior:
   ```js
   window.ESCRITA_CONFIG = {
     GAS_URL: "https://script.google.com/macros/s/SEU_ID_AQUI/exec"
   };
   ```
3. Sirva os arquivos em qualquer servidor estático (ou abra em seu domínio/GitHub Pages).

> **Segurança:** o arquivo `config.js` está listado no `.gitignore` para evitar expor publicamente a URL da sua planilha no GitHub. Sem `config.js`, o caderno funciona normalmente em modo local (`localStorage`).
