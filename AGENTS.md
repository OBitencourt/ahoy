<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Ahoy — instruções para agentes de desenvolvimento

Atualização de contexto: 16/12/2026. Destino: raiz do repositório, junto de `package.json`.
Este ficheiro é um guia de trabalho, não um certificado de conformidade nem substituto do briefing.

## 1. Como interpretar este ficheiro

- **[REQUISITO]**: consta do briefing académico original ou foi pedido explicitamente pelo utilizador.
- **[VERIFICADO NO ZIP]**: observado no código de `Ahoy-Revisao.zip` entregue em 09/12/2026; não significa testado de ponta a ponta nem necessariamente presente no checkout atual.
- **[TESTE REPORTADO]**: resultado relatado pelo assistente na revisão anterior; repetir no ambiente atual antes de declarar aprovação.
- **[PENDENTE / VALIDAR]**: proposta, discrepância, integração externa ou estado não confirmado.
- **[REGRA DE TRABALHO]**: orientação operacional deste ficheiro para o Codex, não um requisito académico adicional.

Ao iniciar qualquer tarefa, verifica `git status --short`, a branch, outros AGENTS.md aplicáveis, README, lockfile, configurações e os ficheiros afetados. O checkout atual é a fonte de verdade sobre a implementação; o briefing é a fonte de verdade sobre requisitos. Se divergirem, identifica e resolve a discrepância com o utilizador quando afetar o âmbito ou uma decisão protegida. Não desfazer alterações locais; atualizar estas notas quando o estado mudar.

Fontes usadas para esta versão:
- Briefing `Texto colado(3).txt`, de 09/12/2026, secções Âmbito, Requisitos, UC.01–UC.15, Arquitetura e Tecnologias. O texto foi recuperado integralmente; os diagramas são apenas referenciados por nome e não puderam ser inspecionados.
- `Ahoy-Revisao.zip`, de 09/12/2026 (snapshot inspecionado nesta ronda); `Ahoy-Revisao-Ficheiros.md` é o respetivo pacote para copiar/commitar.
- Conversas sobre design, reorganização, revisão Next.js, seed, Docker, chat e Cloudflare R2, incluindo correção do segundo PC. Não foi inspecionado o Git atual do utilizador nem repetido o build nesta ronda.

## 2. Produto e âmbito académico

[REQUISITO] Ahoy (The Sharing Platform), projeto da unidade curricular Projetos de Sistemas de Informação, equipa Arthur Silva e Pedro Nunes. Aplicação web de economia circular para evitar a compra de objetos pouco usados, facilitar o acesso temporário a artefactos e aumentar a confiança entre utilizadores. Não se limita a roupa: equipamentos desportivos, ferramentas, eletrónica, decoração, etc.

Modalidades oficiais:
- **Empréstimo** (`emprestimo`): gratuito, objeto devolvido.
- **Aluguer** (`aluguer`): utilização paga, valor estabelecido pelo proprietário, objeto devolvido.
- **Doação** (`doacao`): gratuita, transferência definitiva, sem devolução.

A menção anterior a "vender" foi informal e não corresponde ao briefing nem às modalidades do código. Não implementar venda, carrinho, checkout, Stripe, pagamentos, comissões, cauções, entregas por transportadora ou subscrições sem nova decisão. O aluguer tem preço, sem cobrança pela plataforma.

O catálogo e perfis públicos podem ser explorados sem login, conforme a descrição da arquitetura e do fluxo do briefing. Publicar, contactar, pedir, avaliar, seguir, guardar, gerir o perfil e grupos exigem sessão. Um anúncio privado é restrito ao grupo escolhido e ao seu proprietário; não deve aparecer em resultados, contagens, recomendações, metadados ou fotografias para terceiros.

## 3. Requisitos e casos de uso

As prioridades abaixo reproduzem os números do briefing (3 é a mais elevada; não confundir com ordem de implementação). Validar fluxos positivos e negativos.

### Requisitos funcionais (briefing)

| ID auxiliar | Requisito | Prioridade | Estado no snapshot |
| --- | --- | --- | --- |
| U1 | Registo, login e logout | 3 | Better Auth; Google real por validar |
| U2 | Criar grupos | 2 | Implementado no código |
| U3 | Administrador adiciona/remove membros | 2 | Implementado; seguimento mútuo para adicionar |
| U4 | Atribuir atributos relativos ao artefacto | 2 | Campos no formulário; confirmar interpretação deste requisito |
| A1 | Publicar artefactos com detalhes | 3 | Implementado |
| A2 | Navegar e procurar artefactos | 2 | Implementado, filtros e paginação |
| A3 | Dono edita/remove | 2 | Implementado com restrições de operações |
| N1 | Notificar grupo de nova publicação | 2 | Derivado de anúncios do grupo |
| N2 | Notificar pedidos, aprovações, etc. | 2 | Derivado de operações e mensagens; cobertura por validar |
| O1 | Pedir empréstimo, aluguer ou doação | 3 | Implementado |
| O2 | Dono aceita ou recusa | 3 | Implementado |
| O3 | Mostrar artefactos disponíveis | 3 | Catálogo com filtro de disponibilidade; respeitar privacidade |
| O4 | Registar partilhas e devoluções nos perfis | 2 | Histórico pessoal e estatísticas; confirmar exposição exata no perfil |
| C1 | Chat de grupo | 2 | Implementado |
| C2 | Chat dono/interessado | 3 | Implementado |
| V1 | Dono avalia solicitante após devolução | 2 | Implementado |
| V2 | Solicitante avalia dono e artefacto | 2 | Implementado |
| V3 | Reputação média visível no perfil | 1 | Agregação real no servidor |
| V4 | Proibir avaliações duplicadas/antes de conclusão | 3 | Guarda no servidor |
| V5 | Sinalizar dano/não devolução separadamente | 2 | Incidentes e alerta de atraso; cobertura por validar |

### Requisitos não funcionais

| Requisito | Prioridade | Estado a confirmar |
| --- | --- | --- |
| Interface responsiva mobile/desktop | 2 | Layouts responsivos no código; revisar todos os ecrãs |
| Autenticação segura | 3 | Better Auth e sessões; auditoria/testes negativos necessários |
| Notificações em tempo quase real | 1 | Polling, não push/WebSockets |
| Histórico de partilhas e avaliações sempre auditável | 2 | Termos e eventos persistidos; não afirmar auditoria completa sem validação |

### Casos de uso (briefing)
- UC.01 registo/login (email duplicado e credenciais inválidas); UC.02 criar grupo (criador é admin); UC.03 gerir membros (seguimento mútuo); UC.04 gerir perfil.
- UC.05 publicar (público ou grupo); UC.06 editar/remover (dono, confirmação); UC.07 procurar (pesquisa, filtros, estado vazio).
- UC.08 pedir/gerir operação (aceitação, recusa, entrega/devolução, atraso); UC.09 gerar/entregar notificações; UC.10 chat grupo/operação; UC.11 avaliar após conclusão.
- UC.12 consultar perfil; UC.13 sair do grupo; UC.14 histórico; UC.15 consultar notificações (popup, página e estado vazio).
- UC.07 e UC.12 referem autenticação, mas o fluxo geral do briefing permite pesquisa e consulta pública. UC.10 repete UC.03 no texto do fluxo por lapso; seguir objetivo e pré-condições de chat.

## 4. Decisões técnicas e preferências do utilizador

[REQUISITO] Preservar a configuração e comportamento de autenticação e preços existentes. Corrigir apenas defeitos demonstrados, e pedir decisão antes de alterar contratos, modalidade, modelo de preço, sessões, fornecedores de autenticação ou dados persistidos. Não substituir Better Auth por outra solução.

[REQUISITO] Usar as funcionalidades nativas do Next.js de forma adequada; o utilizador pediu uma segunda revisão exatamente por isso. Evitar abstrações desnecessárias, dependências duplicadas e código artificialmente dividido. Reutilizar funcionalidades já feitas nas outras páginas. Dados reais em MongoDB; seed explícita para desenvolvimento, nunca mocks no runtime. Cloudflare R2 no plano gratuito em vez de AWS. Desenvolvimento local com MongoDB em Docker, inclusive em dois PCs diferentes.

[VERIFICADO NO ZIP] Stack efetiva: Next.js App Router (manifesto ^16.4.6), React 19.3.0, TypeScript, Tailwind CSS 4, Better Auth e adaptador Mongo (^1.7.7), driver oficial MongoDB (^7.7.0), React Hook Form, Zod, aws4fetch (assinatura S3 compatível com R2; não requer conta AWS), npm e package-lock.json. Resolver versões reais pelo checkout/lockfile, não instalar outra versão só por estas notas.

[REQUISITO DO BRIEFING / DIVERGÊNCIA] O relatório planeava React Query no frontend, Mongoose no backend, Vercel para deploy e MongoDB Atlas em produção. O snapshot não tem React Query nem Mongoose; usa Server Components, driver nativo e Route Handlers. Não os adicionar apenas para corresponder ao texto. Confirmar com a equipa/docente a atualização do relatório ou exigência efetiva destas tecnologias. Vercel/Atlas são intenção, não deploy confirmado. Não inventar a conformidade com os diagramas do modelo de dados/arquitetura, que não foram visualizados nesta ronda.

[REGRA DE TRABALHO]
- Preferir Server Components para leitura, acesso direto a funções de servidor em vez de fetch HTTP para a própria API; Client Components só onde há interação, hooks ou APIs do browser.
- Manter `cacheComponents`, Suspense, `params`/`searchParams` assíncronos, `cache` do React na renderização e `io()`/headers conforme o Next instalado. Não desativar cache/streaming só para mascarar um erro. Nunca partilhar cache de dados privados entre utilizadores.
- Usar `next/link`, `next/form`, `next/navigation`, `next/image`, `next/font/google`, metadata, notFound e error UI quando adequados. Consultar documentação da versão instalada (ver bloco Next.js no início).
- Manter contratos API/serialização/documentos compatíveis; `router.refresh()` e recarga explícita após mutações onde necessário. Não introduzir API paralela/microserviço sem necessidade.
- Usar tipos explícitos, validação Zod no servidor, React Hook Form quando útil; estados de loading, sucesso, erro e vazio reais. Evitar `any`, asserções injustificadas, lógica duplicada e avisos ESLint ignorados.

## 5. Design e Figma

[REQUISITO] Design próprio Ahoy, moderno e minimalista, linguagem náutica (azul, verde-mar, sensação fresca), com fidelidade ao Figma na medida em que esteja alinhado com os requisitos. Não começar por uma landing page: priorizar exploração e aplicação. Badges/elementos úteis de design permitidos sem inventar novas regras de negócio. Não criar ações falsas para preencher mockups.

Figma: PSDI — Projeto Ahoy, ficheiro Nxr8ErT1t4JS9dz4SBIf7x. Referências fornecidas:
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=9-4900&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=6-13080&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=6-12800&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=6-12538&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=6-12256&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=6-2123&m=dev
- https://www.figma.com/design/Nxr8ErT1t4JS9dz4SBIf7x/PSDI---Projeto-Ahoy?node-id=3-558&m=dev

[PENDENTE] Os frames não foram reabertos nesta atualização do AGENTS.md; consultar Figma para alterações visuais e confirmar nomes/tamanhos/variantes reais. Caso não haja acesso, usar os tokens/componentes já existentes e sinalizar a limitação.

[VERIFICADO NO ZIP] `app/globals.css`: navy #0b3d5b, ink #18313d, teal #2ec4b6, on-teal #082b3a, muted #607783, line #dce6e5; mint #eaf8f4 (doação), sky #edf4f8 (empréstimo), sand #f8f4e8 (aluguer). Usar tokens existentes. `app/layout.tsx` carrega Piazzolla (marca), Plus Jakarta Sans (UI) e Inter via `next/font/google`, não copiar fontes manualmente para assets. Build precisa de obter fontes. SVGs locais em `public/assets/`, incluindo logo e ícones.

Textos da UI em português de Portugal (artefacto, utilizador, aluguer, palavra-passe, registo). Preço EUR e datas pt-PT. Manter consistência de navegação, tipografia, botões, estados e componentes. Verificar teclado, foco visível, labels, texto alternativo, contraste e responsividade. Não exibir ratings fictícios, contadores estáticos, nem badges de reputação sem dados.

## 6. Mapa do repositório [VERIFICADO NO ZIP]

```text
app/
  (public)/
    (auth)/login/ e signup/
    explorar/
    artefacto/[id]/
    utilizadores/[id]/
  (private)/
    publicar/
    meus-artefactos/artefacto/editar/[id]/
    perfil/
    partilhas/
    grupos/
    mensagens/
    notificacoes/
  api/
    auth/[...all]/
    community/[resource]/
    media/ e media/[id]/
  layout.tsx, globals.css, page.tsx, error.tsx, not-found.tsx
src/
  components/           # navegação, componentes transversais, MediaImage
  features/
    account/            # perfil, definições, segurança, preferências
    catalog/            # cards, filtros, formulários, detalhe, gestão
    groups/             # grupos e membros
    messages/           # lista, thread e inbox
    sharing/            # operações, avaliações e alertas
  lib/                  # auth, auth-client, cliente HTTP, mongodb.mjs, search-text.mjs
  server/               # store, catalog, artifacts, community, media, errors, pages
  utils/                # artifactDetails, auth, profile
scripts/                # seed.mjs, seed-data.json, seed-photos/
public/assets/          # imagens estáticas de interface/logo/ícones, não catálogo mock
.env.example, package.json, package-lock.json, next.config.ts, README.md
```

Grupos de rotas `(public)` e `(private)` não fazem parte do URL e não constituem proteção. `requireUser()` em `src/server/pages.ts` redireciona para /login; confirmar autorização em cada endpoint. / redireciona para /explorar. Rota exata de edição: /meus-artefactos/artefacto/editar/[id].

Evitar pastas genéricas novas ou fragmentação adicional. Colocar lógica de domínio no feature e servidor correspondentes, componentes transversais em components, não copiar formulários inteiros para cada ecrã. Não mover arquivos sem benefício verificável; ajustar imports e remover código morto só depois de confirmar referências.

## 7. Dados, contratos e regras de negócio [VERIFICADO NO ZIP]

### Autenticação
- `src/lib/auth.ts`: Better Auth, email/password, Mongo adapter, nextCookies, Google com prompt select_account e account linking para Google. `app/api/auth/[...all]/route.ts` integra Better Auth.
- `src/lib/mongodb.mjs`: MongoClient partilhado (global em dev); URI vem de MONGODB_URI com fallback local. A seed usa o mesmo cliente/configuração.
- `src/server/store.ts`: `session()` lê headers, `publicUser()` agrega reputação e perfil; IDs de contas vêm de ObjectId da coleção user. Não criar utilizadores diretamente por seed nem armazenar passwords em coleções próprias.
- Perfil comunitário separado do utilizador de autenticação; alteração de email não ocorre pelo formulário do perfil. Username único (índice sparse); foto validada; mudança de palavra-passe usa Better Auth.

### Coleções (`src/server/store.ts`, media.ts, community.ts)
- `artifacts`: _id string, item (ObjectListing), searchText, created, deleted, operations embutidas.
- `communityProfiles`: identidade comunitária, following, favorites, preferences, seen, seenIds.
- `sharingGroups`: name, admin, members; `conversations`: members, listing/group, updated; `chatMessages`: thread, author, text, at; `conversationReads`: marca temporal de leitura.
- `artifactPhotos`: owner, mime, remote e bytes locais. Coleções de Better Auth geridas por ele.

### Catálogo e preços
- `src/features/catalog/fields.ts` contém schema de publicação/edição; `src/utils/artifactDetails.ts` trata categorias, modalidade, preço e units; `src/server/artifacts.ts` valida e persiste.
- Título até 80 caracteres, descrição até 1000, localização/estado/categoria obrigatórios, 1–16 fotos validadas como pertencentes ao utilizador. Publicação pública ou num grupo do qual é membro.
- Aluguer exige número finito > 0; aceita vírgula decimal. Unidade escolhida: dia, semana, mês. Campo persistido legado `pricePerDay` representa o valor por `priceUnit`, apesar do nome; não renomear nem multiplicar/dividir por 7/30 silenciosamente. Empréstimo/doação gratuitos. Nos pedidos de aluguer, rentalQuote conta os dois dias extremos e arredonda para cima as unidades de 1, 7 ou 30 dias. Arredondar a tarifa ao cêntimo antes de multiplicar. O servidor usa o preço do anúncio e guarda em terms.rental os campos unitCents, days, units e totalCents, juntamente com terms.amount e terms.unit. Alterações de preço e datas efetivas de devolução não recalculam o total.
- `catalog.ts`: pesquisa por q, localidade, categoria, tipo, preco, disponibilidade, ordem, pagina. Pesquisa normalizada sem acentos com fallback para documentos antigos sem searchText; regex escapada. Paginação no MongoDB, 8 por página; filtro de visibilidade aplicado antes de count/distinct/find; favoritos por utilizador.
- Detalhe, semelhantes e perfil leem documentos reais; metadados de anúncio privado não indexáveis. Disponibilidade: ativo, indisponivel, concluido. O catálogo pode mostrar indisponíveis/concluídos quando pertinente; o pedido só é criado se ativo. Confirmar UX de disponibilidade face ao requisito O3.

### Operações
- Pedido feito por outro utilizador com visibilidade do item; não permitir auto-pedido ou pedido pendente/aceite duplicado. Empréstimo e aluguer exigem datas ISO válidas, início não passado e fim >= início.
- Operação nasce pendente; só dono aceita ou recusa. Ao aceitar, anúncio torna-se indisponível e outros pedidos pendentes são recusados numa atualização atómica. Após registo e confirmação bilateral das etapas aplicáveis: empréstimo/aluguer volta a ativo; doação termina concluída.
- Cada pedido guarda snapshot de termos (título, modalidade, valor e unidade), identificador, solicitante, datas, estados, reviews, incidents e events. Não recalcular histórico a partir do anúncio atual.
- Edição, remoção lógica e alteração de disponibilidade bloqueadas quando há pedidos em curso ou anúncio concluído. `deleted: true` preserva operações; não fazer hard delete para "limpar" histórico.
- Avaliação de 1–5, apenas participantes, uma por autor/operação após conclusão; solicitante avalia artefacto e proprietário, dono avalia solicitante. Incidentes em campo distinto das reviews para partilha aceite/concluída.
- Estado de atraso deriva de data de fim ultrapassada em operação no estado curso; não concluir automaticamente pelo simples passar do tempo. Validar se todo o histórico continua auditável e se a data usa timezone correta.

### Comunidade, chat e alertas
- Favoritos e seguir/deixar de seguir persistidos; grupo criado por administrador, adição apenas com seguimento mútuo, remoção por administrador. A saída do administrador transfere a administração. A saída do último membro arquiva o grupo sem apagar históricos nem publicar anúncios, e é bloqueada com operações não terminadas. Saídas e remoções cancelam pedidos pendentes inelegíveis. As operações aceites podem terminar. Novos pedidos e aceitações exigem ambos no grupo. A revisão do grupo, o marcador recuperável departure e a revisão dos anúncios protegem alterações concorrentes em MongoDB autónomo. A consulta ou gestão seguinte do grupo retoma cancelamentos interrompidos.
- Conversas privadas entre duas pessoas (incluindo contexto de anúncio) ou grupo. IDs determinísticos para evitar threads repetidas; verificação de membro na leitura e envio, inclusive associação atual ao grupo. Mensagens texto 1–3000 caracteres; nonce para deduplicação; leitura guardada no MongoDB.
- `messagesInbox.tsx` atualiza a cada 5 segundos; `notifications.tsx` a cada 10 segundos. Não há WebSockets, SSE, socket.io, presença online ou entrega push no snapshot. As notificações são derivadas de operações, atrasos, mensagens e publicações de grupo; `seen` marca leitura global, não existe fila/coleção independente de notificações.
- Tempo real foi uma discussão, não uma decisão de implementação. Polling pode satisfazer "quase real", confirmar com o docente; otimizar polling, paginação e carga primeiro. Para SSE/WebSockets, apresentar trade-offs de deploy, autenticação, autorização de assinaturas/reconexão e infraestrutura; não assumir Vercel como servidor WebSocket persistente nem introduzir serviço pago sem decisão.

### API
- `GET /api/community/inbox` e `/api/community/notices` exigem sessão.
- `POST /api/community/{artifacts,manage,request,operation,account,favorite,follow,groups,thread,send,read,seen,preferences}`: dispatcher em `app/api/community/[resource]/route.ts`, regras nos módulos server/artifacts e server/community, sessão e sameOrigin antes de mutar.
- `POST /api/media` upload; `GET /api/media/[id]` entrega de imagem. Usar `src/lib/client.ts` para ações cliente. Preservar status HTTP e erros úteis, sem divulgar segredos nem detalhes internos do banco.
- Permissões sempre no servidor: identificar autor pela sessão, não por userId enviado pelo cliente. Impedir IDOR, exposição de grupos, ownedPhotos inválidas e updates concorrentes inconsistentes. Não passar MongoClient, chave R2 ou segredos ao client bundle.

## 8. Desenvolvimento local e infraestrutura

[VERIFICADO NO ZIP] README recomenda Node.js 22.16 ou superior; usar npm e lockfile existente. Comandos disponíveis:
```sh
npm ci
npm run dev
npm run lint
npm run build
npm run start
npm run seed -- email@exemplo.pt
```
Numa instalação limpa executar `npm ci`, `npx next typegen` e só depois `npx tsc --noEmit` para gerar PageProps. A seed carrega .env e .env.local por esta ordem. Apenas .env.example é versionável.

[REQUISITO / CONVERSA POSTERIOR] MongoDB local num container (Docker Desktop, Windows). O ZIP não inclui Compose; o utilizador já o configurou nos seus PCs. Inspecionar o ficheiro atual antes de criar outro. Configuração sugerida após a revisão:
```yaml
services:
  mongodb:
    image: mongo:7.0
    ports:
      - "127.0.0.1:${AHOY_MONGO_PORT:-27017}:27017"
    volumes:
      - ahoy_mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "quit(db.adminCommand({ ping: 1 }).ok === 1 ? 0 : 1)"]
      interval: 5s
      timeout: 5s
      retries: 12
      start_period: 10s
volumes:
  ahoy_mongo_data:
```
- `docker compose config`, `docker compose up -d`, `docker compose ps`, `docker compose logs mongodb`.
- PC com porta 27017 livre: `AHOY_MONGO_PORT=27017` e `MONGODB_URI=mongodb://127.0.0.1:27017/ahoy`.
- No segundo PC, houve erro de bind por porta 27017 ocupada. Usar `AHOY_MONGO_PORT=27018` e `MONGODB_URI=mongodb://127.0.0.1:27018/ahoy`. Porta interna continua 27017. Se Compose contém porta fixa, ajustar a indentação da lista ports e preferir configuração variável.
- A configuração de localhost pressupõe Next.js no host. Se Next for também contentorizado, o nome do serviço mongodb:27017 é o endereço interno; não alterar sem planeamento.
- Não expor MongoDB local sem autenticação à rede; este Compose é só para desenvolvimento ligado a loopback. Volume persiste dados após `docker compose down`; não usar `down -v`, drop, reset, prune ou operações destrutivas sem autorização e backup. Os dois PCs têm bases independentes: Git não sincroniza dados.
- Para produção, validar Vercel, MongoDB Atlas, acesso de rede e URIs próprias; nunca usar o MongoDB local ou seed de desenvolvimento em produção.

### Variáveis de ambiente
Usar os nomes existentes em `.env.example`. Exemplo sem credenciais:
```dotenv
AHOY_MONGO_PORT=27017
MONGODB_URI=mongodb://127.0.0.1:27017/ahoy
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
R2_ACCOUNT_ID=
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
```
AHOY_MONGO_PORT é do Compose (não presente no .env.example do ZIP). Manter URI consistente. BETTER_AUTH_URL é a origem da app, não do Mongo; secret deve ser forte e estável; Google credentials e callback correspondem ao ambiente. Quando apenas a BD roda em Docker, variáveis Better Auth/Google/R2 ficam no .env/.env.local do Next, não no serviço MongoDB. Conferir precedência entre .env, .env.local e variáveis do shell. Não imprimir conteúdo de .env, guardar segredos, adicionar a .git, ou usar prefixo NEXT_PUBLIC_ para segredos. Versionar só exemplos sem valores e instruções.

### Seed e ausência de mocks
[VERIFICADO NO ZIP] Catálogo começa vazio numa BD nova. Em dev/teste, criar conta via Ahoy e executar `npm run seed -- email@exemplo.pt` (email real de uma conta de teste existente). Carrega 9 anúncios e fotos em MongoDB, IDs determinísticos por proprietário, upsert setOnInsert, não ressuscita remoções lógicas nem substitui alterações existentes. A segunda execução para a mesma conta é idempotente. Testar operações com outra conta. Seed não cria utilizadores fictícios; fotos residem em scripts/seed-photos e não são catálogo runtime. Não introduzir fallback de objetos/perfis fictícios, ratings aleatórios ou data arrays importados por páginas.

### Imagens — Cloudflare R2
- R2 é o storage pretendido pelo utilizador; usar bucket privado e token com permissões mínimas no bucket. aws4fetch só implementa a assinatura S3 compatível. Não contratar AWS nem abrir bucket ao público.
- Snapshot: sem qualquer uma das quatro variáveis, upload guarda Binary no MongoDB; com todas, PUT no bucket R2 e metadados em artifactPhotos; configuração parcial retorna erro 503. Fotos existentes e seed continuam no MongoDB, não migram automaticamente ao configurar R2.
- Upload exige sessão, MIME JPG/PNG/WEBP com assinatura verificada e limite de 10 MB por foto. Leitura via /api/media/[id], com controle de visibilidade, mime, nosniff e Cache-Control private, no-store. MediaImage otimiza assets e avatares públicos Google; pedidos protegidos são unoptimized para manter cookies.
- [PENDENTE] Validar upload/leitura R2 reais com credenciais do utilizador, falhas/cleanup, imagens antigas, limites do ambiente de deploy e política de migração. Não remover bytes existentes nem trocar URLs sem estratégia de migração/reversão. Se objetivo passar a ser R2 obrigatório em produção, exigir configuração e documentar fallback dev, após confirmação. Free plan tem limites; confirmar condições e quotas atuais antes de qualquer compromisso de custos.

## 9. Estado, discrepâncias e prioridades seguintes

[TESTE REPORTADO] Na revisão de 09/12/2026, o assistente relatou npm ci, lint, build e testes locais de pesquisa/paginação, login, publicação móvel, pedidos, grupos privados e seed (9 criados, 0 ao repetir). Não existem logs de teste anexados aqui nem nova execução nesta atualização. Google OAuth real e R2 real não foram validados com credenciais. O Compose discutido depois não consta no ZIP. Git, deploy e dados atuais não inspecionados.

[PENDENTE / VALIDAR — priorizar em função da tarefa e requisitos]:
1. Reconciliar checkout real e snapshot: confirmar branch, commit atual, estrutura, Compose, lockfile, env de exemplo e instruções. Atualizar README para Docker/porta e manter configuração portátil.
2. Rodar smoke test com MongoDB Docker e duas contas; confirmar lint/build em máquina real, ausência de mocks e idempotência da seed. Testar fluxos essenciais e privados (secção 10).
3. Confirmar Google OAuth (callback, linking, login/logout, erros) e R2 (privado, credenciais, MIME, perfis, fotos de anúncio). Não modificar auth ou preços para contornar credenciais ausentes.
4. Auditar lacunas académicas: histórico de devoluções acessível a partir de perfis (há /partilhas e stats), alerta de atraso para ambas as partes e notificações de novos artefactos de interesse fora dos grupos. "Notificação registada" e auditabilidade: alertas de operações derivam dos eventos persistidos e do atraso atual; testar se requisitos precisam de histórico de notificações independente. Confirmar popup e página completa de alertas.
5. Rever links /forgot-password, /terms e /privacy: existem referências, mas não há rotas correspondentes no ZIP. Não afirmar recuperação de palavra-passe ou páginas legais prontas. Discutir implementação dentro do âmbito e requisitos de auth.
6. Confirmar compatibilidade do modelo de dados com diagramas originais e alinhar documentação técnica (React Query/Mongoose vs abordagem real); atualizar relatório, cronograma e evidências com o que foi efetivamente feito, sem inventar datas, regras do professor ou métricas.
7. Melhorar testes automatizados conforme necessidade: regras de domínio, integrações HTTP/BD e e2e; avaliar índices/paginação para mensagens e operações, limpeza de ficheiros órfãos, acesso concorrente, política de retenção e limites de upload. Não introduzir complexidade fora do projeto académico sem benefício.
8. Revisão visual responsiva frente a Figma, acessibilidade e casos vazios/erros. Depois decidir se polling é suficiente ou se precisa de SSE/WebSockets. Deploy Vercel + Atlas + R2, validação do ambiente real e demo académica ficam por confirmar.

## 10. Checklist de aceitação / regressão

[REGRA DE TRABALHO] Selecionar testes pertinentes, executar os críticos quando alterar auth, catálogo, permissões, preços ou partilhas. Usar BD de teste, nunca produção. Guardar evidências sanitizadas úteis para a cadeira.

- [ ] npm ci, lint, build, tipos; Docker saudável na porta configurada.
- [ ] Catálogo vazio sem dados; seed 9 e repetição 0, preserva edições/remoções.
- [ ] Registo/login/logout, email duplicado, credenciais inválidas, rotas privadas, OAuth real.
- [ ] Publicar três modalidades; preço positivo, vírgula decimal, dia/semana/mês; gratuitas sem preço.
- [ ] Pesquisa acentuada, filtros, URL, paginação, vazio; editar/remover reflete em cards/detalhe/perfil.
- [ ] Contas A dono, B solicitante, C terceiro: C não vê anúncio privado nem fotos, contagens ou metadata. B ganha acesso ao entrar no grupo e perde ao sair.
- [ ] B não pode editar/remover anúncio de A; sem auto-pedido ou manipulação de operação de terceiros. Pedidos concorrentes: só um aceite.
- [ ] Pedir/recusar/aceitar/concluir; disponibilidade, datas, termos históricos, bloqueios de edição e finalização da doação.
- [ ] Avaliação prematura/duplicada rejeitada; após conclusão ambos avaliam, solicitante também artefacto; médias reais e incidente separado.
- [ ] Follow mútuo, criar grupo, gerir membros só como admin, sair/transferir admin; chat restrito, persistência de mensagens e leitura.
- [ ] Alertas: pedidos, aprovação/recusa, mensagem, publicação em grupo, atraso; preferências/contador e privacidade.
- [ ] Fotos locais e R2 (JPG/PNG/WEBP, limite, configuração parcial, acesso e dados anteriores); não perder dados.
- [ ] Mobile/desktop: navegação, formulários, foco teclado, loading/erro/vazio, copy PT-PT.

## 11. Fluxo de colaboração e Git

[REGRA DE TRABALHO] Explicar plano curto antes de mudanças não triviais. Realizar uma tarefa de cada vez com alterações coerentes e reaproveitar código que funciona. Se um pedido contradiz o briefing/decisões protegidas, pedir decisão específica.

- Manter diffs pequenos; não reescrever projeto, mudar stack, formatar globalmente ou alterar lockfile sem motivo.
- Não apagar trabalho local, dados ou assets. Não fazer reset --hard, clean destrutivo, force-push, rebase/amend alheio, merge, push ou deploy sem autorização. Não fabricar commits ou histórico académico.
- Propor commits pequenos por unidade funcional (ex.: feat(catalog): add server-side filters). Não commitar automaticamente salvo pedido. Se autorizado, rever diff e reportar hash.
- Manter README, .env.example e AGENTS.md atualizados com o que efetivamente mudou; preservar bloco Next original.
- Entrega de cada tarefa: mudanças, ficheiros afetados, testes realmente executados/resultados, limitações, decisões assumidas e próximos passos. Se faltou rede/credenciais/BD, dizer. Não confundir implementação, evidência de teste e validação em produção.

## Gestão de partilhas (16/12/2026)

Em /partilhas, os totais abrangem ambos os sentidos. «Em curso» no resumo inclui todas as reservas desde a aceitação até à confirmação final. Os filtros distinguem cada etapa. /partilhas/[id] usa o UUID do pedido e restringe a consulta aos participantes.

- O proprietário aceita ou recusa. Aceitar reserva o artefacto e recusa os pedidos concorrentes. Só o solicitante cancela um pedido pendente. Ambos podem cancelar após aceitação até ao registo de entrega, com confirmação e motivo. O cancelamento preserva o histórico e liberta a reserva sem recuperar pedidos recusados.
- O proprietário regista a entrega e o solicitante confirma a receção. A doação termina aqui e fica indisponível. Nos empréstimos e alugueres, o solicitante regista a devolução e o proprietário confirma para reativar o anúncio.
- Nos empréstimos e alugueres, entregar e receber usam o início acordado, devolver e confirmar usam o fim. Fora desse dia, o modal envia confirmedDay (dia atual em Europe/Lisbon) e comment obrigatório. O servidor valida ambos e guarda o motivo no evento do participante, sem alterar o período. As doações ficam isentas.
- Apenas nos alugueres, após registar a entrega, payment evolui de pendente para declarado pelo solicitante e confirmado pelo proprietário. O pagamento externo é integral e único. Para novos pedidos, ambas as ações validam totalCents contra o total guardado. Para operações anteriores sem total acordado, mostrar «Valor total não registado» e preservar os estados e confirmações existentes. Os eventos alimentam o histórico e as notificações. A devolução e a libertação do artefacto são independentes. Alugueres concluídos sem payment mostram «Pagamento não registado».
- Em alugueres em curso, antes do fim acordado em Lisboa, o solicitante pede autorização para antecipar a devolução e o proprietário aceita ou recusa. O acordo fica nos eventos, sem alterar o prazo ou preço. A partir do último dia não é necessária autorização.
- O solicitante pode contestar a entrega registada e o proprietário pode contestar a devolução registada. Uma contestação por etapa exige motivo, notifica a contraparte e mantém a reserva até à confirmação. A confirmação resolve o incidente sem o apagar. Atrasos físicos dependem do registo, nunca da data de confirmação.
- Só o proprietário pode comunicar «Falta de pagamento», uma vez, com descrição, enquanto o pagamento estiver pendente ou declarado. A confirmação posterior mantém o incidente.
- Na criação e aceitação, início e fim devem ser válidos e o início não pode ter passado em Europe/Lisbon. Anúncios sem estado assumem ativo. A partir do dia seguinte ao fim previsto em Europe/Lisbon, ambos recebem um alerta enquanto a partilha estiver em curso ou a devolução registada estiver contestada. Os alertas de eventos respeitam a preferência de pedidos. Os incidentes ficam separados das avaliações, permitidas uma vez por participante após conclusão.
- MongoDB mantém as operações no anúncio. Uma escrita condicional compara o anúncio e o array original de operações, incluindo o histórico, para evitar sobreposição de alterações. Em caso de conflito, atualizar a página antes de repetir. Este método favorece simplicidade para históricos pequenos.
- Sem migração. O estado aceite antigo continua a aguardar entrega. Os novos pedidos guardam também a condição original. Datas de entrega ou devolução ausentes não são inferidas. A imagem depende da visibilidade atual do anúncio.
- Teste local com Node 26 e `npm test` em loopback. A porta é lida de AHOY_MONGO_PORT ou do URI MongoDB local, incluindo 27018, com valor por omissão 27017. Cada execução cria e conserva uma base ahoy_test_ com sufixo aleatório. Exercita funções de servidor diretamente, sem autenticação HTTP.

## Notificações, mensagens, avaliações e grupos (16/12/2026)

- A leitura global mantém communityProfiles.seen. A leitura individual acrescenta um ID a seenIds com $addToSet após validar a notificação na sessão. Cada evento de operação usa UUID do pedido, estado, instante e posição no histórico incremental. O servidor atribui a categoria. Confirmações simultâneas com o início ou conclusão geram um só alerta. Abrir o menu não marca leituras.
- A preferência de pedidos abrange também alterações, avaliações e incidentes. Os atrasos mantêm-se ativos. O cabeçalho autenticado alimenta o menu e a página de alertas com uma consulta a cada 10 segundos e ao recuperar o foco. O total de mensagens é independente da preferência de alertas e do limite de 50 notificações de mensagem. O MongoDB conta mensagens de terceiros posteriores ao par (at, lastId) em conversationReads. Marcas antigas abrangem o instante completo. A contagem considera mensagens nas conversas ainda acessíveis. O primeiro envio prepara o índice de thread, at e author. O chat mantém o intervalo de 5 segundos e comunica a última mensagem apresentada ao registar a leitura.
- O chat de grupo identifica autores pelo ID e não altera o conteúdo guardado. Só o administrador gere membros. A adição exige seguimento mútuo e exclui membros atuais. O modal permite adicionar um contacto por confirmação. A lista de artefactos do grupo só está acessível aos membros.
- A operação conserva audience (null para público ou ID de grupo). O detalhe só mostra avaliações da audiência original coincidente. Sem audiência comprovada, a avaliação fica restrita aos participantes. Estatísticas públicas exigem audiência pública comprovada. O detalhe calcula a média de artifactRating dos solicitantes em operações concluídas do anúncio visível. A reputação pessoal continua a usar rating.
- O teste de partilhas também cobre leitura individual e coletiva, contagens, autoria, privacidade de conversas, gestão de membros e notas de artefactos.

## Grupos privados e descoberta pública (17/12/2026)

- Explorar, pesquisa, filtros, contagens, paginação, localidades, categorias, semelhantes e anúncios em perfis públicos usam publicListings no MongoDB. Exigem deleted false e ausência de item.groupId, mesmo para o dono e os membros. A reputação apresentada no detalhe também usa estatísticas públicas.
- Não substituir visibleFilter no detalhe, fotografias, favoritos pessoais e pedidos. A pertença atual ao grupo ou a propriedade permite consultar o anúncio privado. A remoção de um membro revoga o acesso pelo grupo, preservando gestão pelo proprietário e histórico dos participantes. Os alertas continuam sujeitos às permissões do respetivo contexto.
- /grupos#grupo-<id> foca o grupo. A página e o painel do chat usam GroupsView e groupData. GET /api/community/groups?id=<id> valida sessão e pertença, devolve apenas esse grupo com projeção de campos dos anúncios e sem históricos, usa private, no-store. POST groups mantém as regras de administrador e seguimento mútuo.
- A partir de 1200 px o painel integra a conversa. Em ecrãs menores abre como diálogo modal. Mostra inicialmente cinco membros e três artefactos, com expansão local. Atualiza ao abrir, após alterações, ao recuperar o foco e a cada 30 segundos enquanto aberto e visível. O polling do chat mantém-se independente.
