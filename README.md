# Ahoy

Plataforma de partilha de artefactos por doação, empréstimo gratuito e aluguer. Os anúncios podem ser públicos ou visíveis apenas num grupo.

## Executar localmente

1. Usa Node.js 22.16 ou superior. Copia `.env.example` para `.env` numa instalação nova. Define o segredo e o endereço do Better Auth. O Google usa as credenciais do teu projeto OAuth.
2. Inicia o MongoDB local ou coloca em `MONGODB_URI` o endereço do teu servidor, incluindo o nome da base de dados. A aplicação, o Better Auth e a seed usam esse endereço.
3. Executa `npm ci` e `npm run dev`. Abre `http://localhost:3000`.
4. Usa `npm run lint` e `npm run build` para validar o código. O build descarrega as fontes de Google Fonts através de `next/font/google`.

## Carregar artefactos de exemplo

O catálogo lê a base de dados e começa vazio numa instalação nova. Para carregar nove artefactos com fotografias, cria primeiro uma conta no Ahoy. Depois executa este comando, com o email dessa conta:

```sh
npm run seed -- email@exemplo.pt
```

A seed associa os artefactos à conta indicada. Cada anúncio pode ser explorado, editado e pedido como qualquer anúncio publicado no Ahoy. Para verificar os pedidos, usa uma segunda conta. Executar novamente com o mesmo email preserva os anúncios, alterações, remoções e pedidos existentes. As fotografias de exemplo são carregadas no MongoDB. Executa a seed na base local ou de testes em que queres ver estes dados.

## Como a aplicação usa Next.js

- O App Router tem Server Components para a leitura do MongoDB e componentes de cliente para as interações. Os Route Handlers recebem as alterações e servem o chat, os alertas e as fotografias.
- **Explorar** usa `next/form` com pesquisa, filtros e página no URL. A consulta aplica a visibilidade e a paginação no MongoDB.
- O detalhe e o perfil usam consultas próprias e títulos gerados no servidor. As páginas pessoais partilham a verificação de sessão. O servidor pode reutilizar a mesma leitura de sessão durante uma renderização.
- `next/image` otimiza as imagens públicas compatíveis. O navegador pede diretamente as fotografias protegidas à rota de imagens, que usa a sessão para verificar o acesso.

## Dados e fotografias

Better Auth gere as contas e sessões. A API Next.js usa o driver MongoDB. Os pedidos, termos aceites, transições e avaliações ficam associados ao anúncio. As conversas, mensagens, grupos, perfis e fotografias têm coleções próprias.

Para guardar novas fotografias num bucket privado Cloudflare R2, configura as quatro variáveis R2 do exemplo. Sem esse conjunto de variáveis, a aplicação guarda as fotografias no MongoDB. Mensagens e alertas atualizam-se periodicamente enquanto a página está aberta.

## Organização

- `app/` contém rotas, páginas e pontos de entrada da API.
- `src/features/` reúne componentes, modelos e formulários de cada área.
- `src/server/` contém consultas, regras de acesso e operações.
- `src/lib/` mantém a configuração de autenticação, MongoDB e clientes da API.
- `scripts/` contém o comando e os dados da seed opcional.

## Gestão de partilhas (16/12/2026)

Em /partilhas, os totais abrangem ambos os sentidos. «Em curso» no resumo inclui todas as reservas desde a aceitação até à confirmação final. Os filtros distinguem cada etapa. /partilhas/[id] usa o UUID do pedido e restringe a consulta aos participantes.

- O proprietário aceita ou recusa. Aceitar reserva o artefacto e recusa os pedidos concorrentes. Só o solicitante cancela um pedido pendente. Ambos podem cancelar após aceitação até ao registo de entrega, com confirmação e motivo. O cancelamento preserva o histórico e liberta a reserva sem recuperar pedidos recusados.
- O proprietário regista a entrega e o solicitante confirma a receção. A doação termina aqui e fica indisponível. Nos empréstimos e alugueres, o solicitante regista a devolução e o proprietário confirma para reativar o anúncio.
- A partir do dia seguinte ao fim previsto em Europe/Lisbon, ambos recebem um alerta enquanto a devolução ainda não foi registada e o estado é curso. Os alertas de eventos respeitam a preferência de pedidos. Os incidentes ficam separados das avaliações, permitidas uma vez por participante após conclusão.
- MongoDB mantém as operações no anúncio. Uma escrita condicional compara o anúncio e o array original de operações, incluindo o histórico, para evitar sobreposição de alterações. Em caso de conflito, atualizar a página antes de repetir. Este método favorece simplicidade para históricos pequenos.
- Sem migração. O estado aceite antigo continua a aguardar entrega. Os novos pedidos guardam também a condição original. Datas de entrega ou devolução ausentes não são inferidas. A imagem depende da visibilidade atual do anúncio.
- Teste local com Node 26 e MongoDB em 127.0.0.1:27017, a partir da raiz, com `node --conditions=react-server scripts/test-sharing.mjs`. Cada execução cria e conserva uma base ahoy_test_ com sufixo aleatório. Exercita funções de servidor diretamente, sem autenticação HTTP.

## Notificações, mensagens, avaliações e grupos (16/12/2026)

- A leitura global mantém communityProfiles.seen. A leitura individual acrescenta um ID a seenIds com $addToSet após validar a notificação na sessão. Cada evento de operação usa UUID do pedido, estado, instante e posição no histórico incremental. O servidor atribui a categoria. Confirmações simultâneas com o início ou conclusão geram um só alerta. Abrir o menu não marca leituras.
- O cabeçalho autenticado alimenta o menu e a página de alertas com uma consulta a cada 10 segundos e ao recuperar o foco. O total de mensagens é independente da preferência de alertas e do limite de 50 notificações de mensagem. O MongoDB conta mensagens de terceiros posteriores à marca em conversationReads nas conversas ainda acessíveis. O primeiro envio prepara o índice de thread, at e author. O chat mantém o intervalo de 5 segundos e comunica a última mensagem apresentada ao registar a leitura.
- O chat de grupo identifica autores pelo ID e não altera o conteúdo guardado. Só o administrador gere membros. A adição exige seguimento mútuo e exclui membros atuais. O modal permite adicionar um contacto por confirmação. A lista de artefactos do grupo só está acessível aos membros.
- O detalhe calcula a média de artifactRating dos solicitantes em operações concluídas do anúncio visível. A reputação pessoal continua a usar rating.
- O teste de partilhas também cobre leitura individual e coletiva, contagens, autoria, privacidade de conversas, gestão de membros e notas de artefactos.

## Grupos privados e descoberta pública (17/12/2026)

- Explorar, pesquisa, filtros, contagens, paginação, localidades, categorias, semelhantes e anúncios em perfis públicos usam publicListings no MongoDB. Exigem deleted false e ausência de item.groupId, mesmo para o dono e os membros. A reputação apresentada no detalhe também usa estatísticas públicas.
- Não substituir visibleFilter no detalhe, fotografias, favoritos pessoais e pedidos. A pertença atual ao grupo ou a propriedade permite consultar o anúncio privado. A remoção de um membro revoga o acesso pelo grupo, preservando gestão pelo proprietário e histórico dos participantes. Os alertas continuam sujeitos às permissões do respetivo contexto.
- /grupos#grupo-<id> foca o grupo. A página e o painel do chat usam GroupsView e groupData. GET /api/community/groups?id=<id> valida sessão e pertença, devolve apenas esse grupo com projeção de campos dos anúncios e sem históricos, usa private, no-store. POST groups mantém as regras de administrador e seguimento mútuo.
- A partir de 1200 px o painel integra a conversa. Em ecrãs menores abre como diálogo modal. Mostra inicialmente cinco membros e três artefactos, com expansão local. Atualiza ao abrir, após alterações, ao recuperar o foco e a cada 30 segundos enquanto aberto e visível. O polling do chat mantém-se independente.
