# smash-gift

Aplicação que gera mensagens personalizadas para cartões de presente. O usuário informa a ocasião e o
tipo de relação com a pessoa presenteada, recebe 3 opções de mensagem geradas por uma LLM (OpenAI
`gpt-5-mini`), escolhe uma e vê o resultado num cartão.

O produto tem duas camadas de acesso:

- **Convidado (guest)** — gera mensagens sem login. É o caminho principal, o desafio central da
  aplicação.
- **Autenticado (login Google via Firebase Auth)** — desbloqueia histórico das últimas mensagens
  geradas, com sessão e sincronização em tempo real via Firestore.

## Estrutura do monorepo

```
smash-gift/
├── backend/    # Node.js + TypeScript + Express — API HTTP que integra com a OpenAI
├── web/        # Next.js + TypeScript — cliente web
├── mobile/     # Flutter + Dart — cliente mobile
├── docs/       # specs técnicas, contrato de API, modelo de dados Firestore, tokens de design
└── .claude/    # agentes e skills customizados usados para desenvolver este projeto
```

Os três módulos são **totalmente independentes** — sem pacote de código/tipos compartilhado, sem
ferramenta de workspace/monorepo ligando-os. `backend/` e `web/` têm cada um seu próprio
`package.json`/`node_modules`/lockfile; `mobile/` usa o ecossistema `pub` do Dart/Flutter. Consistência
entre módulos (contrato HTTP, modelo de dados, tokens visuais) é resolvida por documento
(`docs/contracts/`, `docs/design/`), não por import.

## Como rodar

### Backend

```
cd backend
npm install
cp .env.example .env   # preencher OPENAI_API_KEY e, se quiser validar tokens Firebase, as credenciais do Firebase Admin
npm run dev
```

Sobe em `http://localhost:3001`. Sem `OPENAI_API_KEY` real, `POST /messages` responde
`502 OPENAI_UPSTREAM_ERROR` (esperado).

### Web

```
cd web
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_BASE_URL=http://localhost:3001 + config do Firebase (opcional para o fluxo guest)
npm run dev
```

Sobe em `http://localhost:3000`. O fluxo guest funciona sem nenhuma config de Firebase; login Google e
histórico exigem um projeto Firebase real configurado.

### Mobile

Exige o Flutter SDK instalado e um emulador Android (ou dispositivo físico) configurado.

```
cd mobile
flutter create .                                        # gera as pastas nativas (só na primeira vez)
flutterfire configure --project=<id-do-seu-projeto>      # conecta a um projeto Firebase real (opcional)
flutter pub get
flutter run
```

A URL base do backend é lida via `--dart-define=API_BASE_URL=...` (padrão: `http://10.0.2.2:3001`,
alias do emulador Android para o `localhost` da máquina host).

## O que foi implementado

### Backend (Node.js + TypeScript + Express)

- `POST /messages` — recebe `occasion`/`relationship` (texto livre, até 300 caracteres) e retorna 3
  mensagens geradas via OpenAI.
- `GET /health` — liveness check.
- Validação de entrada, rate limiting em memória, CORS configurável, limite de tamanho de corpo (10kb).
- Deduplicação de chamadas concorrentes idênticas à OpenAI (sem virar cache — chamadas sequenciais
  sempre geram conteúdo novo) e retry com backoff para falhas transitórias.
- Formato de erro padronizado (`{ error: { code, message, details? } }`), com log estruturado de erros
  5xx (sem expor segredos).
- Middleware de validação de Firebase ID token pronto para uso futuro (nenhuma rota protegida ainda —
  favoritos/histórico são resolvidos direto no Firestore pelos clientes, sem passar pelo backend).

### Web (Next.js + TypeScript)

- Fluxo guest completo: formulário de texto livre → 3 opções de mensagem → seleção → cartão final, com
  estados de loading, erro e vazio tratados visualmente.
- Botão "Gerar outras opções" na tela de opções, com skeleton animado durante a regeneração.
- Login Google real (Firebase Auth) com avatar do usuário no header.
- Integração direta com Firestore (sem passar pelo backend) para perfil e histórico das últimas 3
  mensagens geradas, atualizado em tempo real via `onSnapshot`.
- zustand (estado de sessão), react-hook-form + zod (formulário/validação), shadcn/ui adaptado aos
  tokens de design do produto.

### Mobile (Flutter)

- Mesmo fluxo guest (texto livre → opções → cartão), com paridade visual/funcional com o web.
- Login Google real (FlutterFire) e integração direta com Firestore (perfil + histórico), com fallback
  gracioso quando não há projeto Firebase configurado.
- `ChangeNotifier` nativo para estado, `Navigator` imperativo para navegação, injeção de dependência
  manual — sem pacotes externos de state management/roteamento/DI.

## Documentação

- `docs/specs/` — specs técnicas de cada módulo e da estrutura meta do monorepo (decisões de
  arquitetura, justificativas, histórico de mudanças).
- `docs/contracts/api-contracts.md` — contrato HTTP do backend (fonte única de verdade para Web/Mobile).
- `docs/contracts/firestore-schema.md` — modelo de dados Firestore usado diretamente pelos clientes
  autenticados, incluindo as Security Rules pretendidas (`firestore.rules`, na raiz do repositório).
- `docs/design/design-tokens.md` — tokens visuais compartilhados entre Web e Mobile.
  decisões tomadas, pendências.

## Testes

| Módulo  | Comando                                     | Status na última verificação |
| ------- | ------------------------------------------- | ---------------------------- |
| Backend | `npm test` (Jest + supertest)               | passando                     |
| Web     | `npx vitest run` (Vitest + Testing Library) | passando                     |
| Mobile  | `flutter test`                              | passando                     |

## Pendências conhecidas

- Sem credenciais reais de OpenAI/Firebase configuradas neste repositório — a geração de mensagens e a
  integração com Firestore/Auth dependem de cada desenvolvedor fornecer as próprias (`.env` local, nunca
  commitado).
- Security Rules do Firestore (`firestore.rules`) ainda não foram implantadas num projeto real
  (`firebase deploy --only firestore:rules`).
- iOS/macOS do mobile ainda não têm configuração real do Firebase (`GoogleService-Info.plist`) — só
  Android e Web foram conectados.
- Merge de histórico guest→autenticado e conceito de "favoritos" separado de histórico não foram
  implementados — fora de escopo até agora.
