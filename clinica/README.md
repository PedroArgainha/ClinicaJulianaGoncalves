# Centro Clínico Juliana Gonçalves: site e marcações

Site com página inicial (serviços por categoria, espaço e contactos) e marcação online por serviço.
Os serviços têm colaboradoras habilitadas que determinam a capacidade da agenda geral; cada colaboradora tem um acesso individual.

- **Frontend:** React 19 + TypeScript + Tailwind v4 (Vite) em `frontend/`
- **Backend:** Spring Boot 3, Java 21 em `backend/`
- **Base de dados:** PostgreSQL, com migrações Flyway

## Como funciona

**Cliente** (sem conta): escolhe o serviço, o dia e a hora e indica nome e email. Recebe um email de confirmação,
e a colaboradora do serviço recebe um aviso de nova marcação.

**Colaboradora** (`/entrada`): consulta a visão geral, a agenda geral e as marcações. O acesso exige palavra-passe e verificação por email num dispositivo sem confiança válida.

**Dona** (role `OWNER`, também presta serviços): gere serviços, horários, campanhas e acessos. Convida colaboradoras por email, sem definir palavras-passe de outras pessoas. O backend impõe `STAFF` às contas criadas nesta área.

**Categorias:** Medicina Tradicional Chinesa, Estética Avançada (inclui bronzeado e rituais SPA) e Terapias Energéticas.
Na página inicial, cada categoria é um mosaico; ao clicar, os serviços aparecem por baixo com foto, descrição,
duração e preço (`?categoria=<id>` abre uma categoria diretamente).

**Marcações em duplicado:** a API só aceita um horário que o servidor calcula como livre e bloqueia a agenda da
colaboradora durante a gravação. Dois pedidos para a mesma hora: um fica com a vaga, o outro recebe a mensagem de
que o horário já não está disponível.

## Desenvolvimento

Precisa de Java 21, Maven, Node 22 e Docker.

```bash
docker compose up -d                 # PostgreSQL local, na porta 5433
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
cd ../frontend && npm install && npm run dev   # http://localhost:5173
```

O perfil `dev` cria dados de exemplo (só quando a base de dados está vazia; para recomeçar, `docker compose down -v`):

| Conta | Email | Palavra-passe |
|---|---|---|
| Dona | juliana@clinica.local | mudar-isto-123 |
| Colaboradora | ines@clinica.local | demo12345 |
| Colaboradora | joana@clinica.local | demo12345 |

Sem SMTP configurado, apenas os emails de reservas aparecem no log. O login por email e os convites falham de forma segura, sem escrever códigos ou links nos logs. A recuperação responde sempre de forma genérica e não permite entrar sem concluir a verificação.

Testes do backend (usam H2, sem precisar de PostgreSQL): `cd backend && mvn test`.

## Fotografias

Colocar os ficheiros em `frontend/public/images/`. Enquanto não existirem, o site mostra um bloco bege com a legenda.

| Ficheiro | Onde aparece |
|---|---|
| `banner.jpg` | topo da página inicial |
| `juliana.jpg` | apresentação |
| `espaco-1.jpg` … `espaco-5.jpg` | colagem "O espaço" |
| `categorias/medicina-tradicional-chinesa.jpg`, `categorias/estetica-avancada.jpg`, `categorias/terapias-energeticas.jpg` | mosaicos das categorias |
| qualquer nome, ex. `servicos/reiki.jpg` | foto de um serviço: indicar o caminho (`/images/servicos/reiki.jpg`) no painel da dona |

## Valores provisórios para substituir

Os serviços vêm da folha de divulgação da clínica, que não tem preços, durações nem descrições.

- **Preços:** ficam a 0, e o site mostra "Sob consulta". Definir no painel da dona.
- **Durações, descrições e colaboradora de cada serviço** (seed em `DataSeeder.java`): são exemplos, acertar com a clínica antes de publicar.
- Instagram: colar o endereço em `frontend/src/lib/site.ts` (`instagramUrl`) para o nome passar a ser uma ligação.
- Moradas, telefone e textos: `frontend/src/lib/site.ts` e `frontend/src/pages/Home.tsx`.
- Cores: `frontend/src/index.css` (bloco `@theme`).

## Alojamento

O VPS corre o site, a API e a base de dados com Docker Compose. O Caddy gere o HTTPS.

1. Atualizar o VPS, configurar acesso SSH por chave e instalar o Docker com o plugin Compose. Permitir SSH e as portas TCP 80 e 443 na firewall. Manter as portas da API e do PostgreSQL privadas.
2. No DNS autoritativo, apontar o registo A do domínio para o IPv4 do VPS. Usar AAAA apenas se o IPv6 funcionar. Preservar os registos de email e configurar os registos SPF, DKIM e DMARC de acordo com o fornecedor.
3. Clonar o projeto e criar o ficheiro com `(umask 077; cp .env.example .env)`. Preencher `SITE_ADDRESS` com o domínio e `AUTH_PUBLIC_URL` com a origem HTTPS correspondente. Gerar valores aleatórios distintos para `POSTGRES_PASSWORD` e `JWT_SECRET` com `openssl rand -hex 32` e definir os dados da conta inicial da proprietária.
4. Preencher o SMTP com os dados de envio da caixa Contabo e usar um `MAIL_FROM` autorizado. Usar `SMTP_PORT=587` para STARTTLS, se indicado no painel. Para TLS implícito, usar `SMTP_PORT=465`, `SMTP_STARTTLS=false` e `SMTP_IMPLICIT_TLS=true`.
5. Validar a configuração com `docker compose -f docker-compose.prod.yml config --quiet`. Arrancar com `docker compose -f docker-compose.prod.yml up -d --build` e verificar o estado com `docker compose -f docker-compose.prod.yml ps`. Testar por HTTPS o acesso da proprietária, o código de email, o convite, a recuperação de acesso e uma reserva de teste.
6. Executar e agendar `bash deploy/backup.sh` a partir da pasta do projeto com `umask 077`. Guardar cópias cifradas fora do VPS e testar o restauro numa base separada.

## Antes de ir para produção

- O login e a verificação têm limites persistentes. A configuração de produção assume que o Caddy recebe diretamente os pedidos públicos. Rever a identificação do IP de origem antes de acrescentar um CDN ou outro proxy.
- A reserva pública precisa de proteção contra abuso e ocupação indevida de vagas.
- Validar os [dados legais em falta](#dados-legais-antes-da-publicação). O Google Maps só carrega após autorização no banner inicial, na secção Localização ou em «Gerir cookies». As imagens públicas devem estar alojadas no próprio site.
- Ligação de cancelamento/alteração no email para a cliente.
- Lembrete por email na véspera.
- Caução por serviço (Stripe com MB WAY): não implementada, ver a análise feita na conversa.

### Dados legais antes da publicação

Os textos dos Termos e Condições, Política de Privacidade e Livro de Reclamações foram revistos no projeto a 1 de dezembro de 2026. A data das páginas indica essa revisão. Atualizar a data de cada documento após a revisão final da clínica.

- Confirmar a entidade legal, o NIF/NIPC, o telefone já configurado no site, o email oficial e o contacto de privacidade. Confirmar também a identificação do eventual encarregado de proteção de dados, quando aplicável.
- Confirmar os dados e o enquadramento na ERS, incluindo a inscrição da entidade, o registo do estabelecimento, a licença por atividade e a identificação profissional quando aplicável. Verificar os documentos da clínica e a [pesquisa de prestadores da ERS](https://www.ers.pt/pt/prestadores/servicos/pesquisa-de-prestadores/). Quando a identificação for exigida, a alteração mínima é acrescentar «Identificação legal» no rodapé, com ligação direta ao bloco dos termos preenchido, e identificar os profissionais nas páginas que os publicitem, conforme aplicável. [Orientações da ERS sobre publicidade em saúde](https://www.ers.pt/pt/prestadores/perguntas-frequentes/faqs/perguntas-frequentes-sobre-publicidade-em-saude/)
- Confirmar o registo da clínica no Livro de Reclamações Eletrónico através da conta ou dos dados legais da entidade e confirmar a entidade de resolução alternativa de litígios competente, quando aplicável. O link público abre o portal oficial.
- Confirmar as condições efetivas de cancelamento, faltas e eventuais encargos, a informação fiscal sobre preços e os canais de comunicação praticados pela clínica. O código confirma a marcação quando o pedido é aceite e suporta emails transacionais. A página pública não oferece SMS nem lembretes.
- Validar os fundamentos por finalidade ao abrigo do artigo 6.º do RGPD e a condição do artigo 9.º quando o serviço selecionado ou as notas revelem dados de saúde. Confirmar os destinatários e prestadores contratados (VPS, Contabo para email se já contratado para este efeito e notificações), os contratos de tratamento, os prazos ou critérios de conservação, as transferências fora do EEE e respetivas garantias.

### Campanhas e ofertas

A aba Campanhas gere o banner e até três serviços ordenados. Só a proprietária pode
criar, editar ou ativar campanhas. As datas são inclusivas e interpretadas em
Europe/Lisbon; duas campanhas ativas não podem partilhar datas, mesmo quando são
publicadas em simultâneo. A Home e a página pública de campanhas usam os mesmos dados.

Packs são serviços normais: não existe um modelo separado nem cópias dos serviços
nas campanhas. Desativar uma campanha não altera serviços nem reservas. Ofertas de
serviços indisponíveis são retiradas da apresentação pública.

O upload partilhado entre serviços e campanhas aceita PNG, JPG e GIF até 8 MB.
As imagens são guardadas no PostgreSQL e ficam incluídas no backup existente.
A migration V8 conserva os conteúdos dos banners anteriores como rascunhos, para
configurar as ofertas antes de voltar a publicá-los.

Cada oferta referencia um serviço existente e define o seu desconto percentual.
O preço do catálogo mantém-se; o backend calcula o valor promocional em cêntimos,
com arredondamento monetário, e valida novamente a oferta ao confirmar a reserva.
Tanto a criação da reserva como a data do tratamento devem estar dentro do período
inclusivo da campanha (Europe/Lisbon). Um preço alterado exige nova confirmação.

A migration V9 acrescenta os descontos e o histórico de preço acordado por reserva.
Ofertas anteriores sem desconto ficam conservadas em campanhas inativas, para revisão.
Reservas anteriores mantêm preços históricos desconhecidos (NULL), sem os inventar
com base no catálogo atual. As novas reservas preservam preço habitual, desconto,
preço acordado e contexto da campanha, mesmo após alterações ou eliminação desta.
Estes valores representam o acordo da reserva; não foi implementado processamento
de pagamentos. A pré-visualização reutiliza a apresentação pública da campanha.

### Marcação pública

A página de marcação reutiliza o fluxo visual AppointmentPopup da Sofia: seleção de
serviço, faixa de dias por mês, grelha de horários, dados do cliente e confirmação.
Não existe escolha nem atribuição de profissional. O endpoint público
`GET /api/services/{id}/availability?date=YYYY-MM-DD` devolve apenas os horários e a
sua disponibilidade, sem dados de reservas ou clientes; os horários sem capacidade
aparecem a cinzento e não podem ser escolhidos. O endpoint `/slots` mantém o formato
anterior e continua a devolver apenas horas livres. As notas opcionais (até 2000
caracteres) são persistidas pela migration V10 e podem ser consultadas pela equipa.
A confirmação continua a validar disponibilidade e preços promocionais no servidor.

### Lista de marcações e navegação móvel

A listagem usa `GET /api/staff/me/bookings/page`, com páginas até 20 reservas
confirmadas, ordenadas por criação. O servidor limita as datas de tratamento a
hoje até ao mesmo dia do mês seguinte (Europe/Lisbon, último dia inclusivo).
A pesquisa e a paginação são executadas na base de dados; cada navegação mantém
uma referência `asOf` para excluir novas entradas posteriores à primeira página.
A migration V11 acrescenta um índice para a ordenação e contagem por criação.
O endpoint por intervalo mantém-se disponível para a agenda diária/semanal/mensal.

As reservas novas são destacadas com base na consulta anterior, por conta e
navegador. A referência só avança após um pedido bem-sucedido. O destaque mantém-se
nas páginas da mesma visita. O header móvel tem o menu sem moldura, recolhe ao
descer e reaparece ao subir; na agenda, a ação Nova marcação está nesse header.


## Acessos, verificação por email e dispositivos de confiança

A migração `V12__email_authentication.sql` preserva as contas existentes e acrescenta credenciais revogáveis, limites de tentativas e auditoria. Todas as contas existentes passam a exigir código por email no próximo login; os JWT antigos deixam de ser aceites. A migração não é aplicada por esta edição: será executada pelo Flyway quando o backend atualizado arrancar.

- `/api/auth/login` verifica palavra-passe e conta ativa, mas entrega apenas um desafio. Só `/api/auth/verify` cria a sessão após o código correto. A exceção é um dispositivo previamente confirmado e ainda válido, que continua a exigir a palavra-passe.
- Código de 6 dígitos: 5 minutos, utilização única, no máximo 5 tentativas por desafio, limites adicionais por conta/IP. O reenvio exige 60 segundos, invalida o código anterior e não repõe as tentativas. Um desafio não pode ser prolongado indefinidamente.
- Sessão: identificador opaco aleatório de 256 bits em cookie `HttpOnly`, `Secure`, `SameSite=Strict`; na base de dados guarda-se apenas o hash. Expira após 30 minutos sem pedidos de atividade ou 12 horas no total. As consultas automáticas de novas reservas e de identidade não prolongam a sessão.
- Confiança no dispositivo: opção explícita, desligada por defeito. Cookie separado, com hash no servidor, até 60 dias desde a confirmação original. O identificador roda ao ser usado, sem prolongar a data limite. A confiança não equivale a uma sessão aberta. Terminar sessão neste dispositivo remove também a confiança nele.
- A autenticação é restaurada por `/api/auth/me`; não se guardam credenciais no `localStorage`. Todos os pedidos de escrita, incluindo login e reservas públicas, usam o token CSRF obtido por `/api/auth/csrf`.
- Só `OWNER` pode criar/gerir contas. Alterações de acessos exigem verificação por email feita há menos de 5 minutos; um login por dispositivo de confiança não dispensa essa confirmação. A interface pede o código e repete a operação apenas depois da validação.
- Convites: 24 horas, uso único, conta pendente sem acesso/capacidade até confirmar e definir palavra-passe. Reenviar invalida o convite anterior; cancelar revoga-o. O backend ignora qualquer perfil/palavra-passe enviado na criação e atribui sempre `STAFF`.
- Recuperação: `/entrada` → “Esqueci-me da palavra-passe”. Link de 30 minutos, resposta genérica, palavra-passe mínima de 12 caracteres (máximo de 72 bytes para BCrypt). A alteração revoga sessões, confiança e desafios anteriores. Não inicia sessão automaticamente; exige novo login e código.
- Alterar o email de uma colaboradora termina os acessos atuais e exige aceitar um convite no novo endereço. A proprietária não pode ser editada nesta área. A recuperação do acesso da proprietária usa o email dela; se também perder o email, é necessária intervenção operacional autenticada fora do site.
- “Terminar em todos os dispositivos” revoga todas as sessões e a confiança da própria conta. Na lista de colaboradoras, “Terminar sessões” faz o mesmo para a conta selecionada. Desativar uma conta preserva o histórico e revoga acessos e desafios; reativar não recupera tokens anteriores.
- Os registos de auditoria não contêm palavras-passe, códigos nem tokens. A limpeza horária remove credenciais expiradas há mais de um dia, contadores antigos e auditoria com mais de 180 dias. Os limites de tentativas usam transações independentes para persistirem mesmo quando o login falha.

### Configuração antes de usar

1. Configurar SMTP real (`SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_USERNAME`, `SPRING_MAIL_PASSWORD`) e remetente autorizado (`MAIL_FROM`). Em produção, usar TLS e configurar SPF/DKIM/DMARC no fornecedor do email. O envio de código/convite falha com erro explícito quando não há entrega SMTP; a recuperação não revela se o email existe e permite repetir o pedido mais tarde. Não há bypass de códigos em desenvolvimento.
2. Definir `AUTH_PUBLIC_URL` com o endereço HTTPS real, sem barra final, por exemplo `https://clinicajulianagoncalves.pt`. Os links nunca usam o cabeçalho `Host`. O Compose de produção exige este valor e força cookies seguros.
3. Manter `JWT_SECRET` forte e estável (pelo menos 32 caracteres aleatórios; `openssl rand -base64 48`). O nome da variável foi preservado por compatibilidade: agora protege o hash autenticado dos códigos; não emite JWT. Nunca guardar o valor no Git.
4. Confirmar que as duas contas existentes têm emails reais e acessíveis antes de atualizar produção. As contas `.local` do perfil `dev` só funcionam com um servidor SMTP de testes que capture as mensagens. O perfil `dev` permite cookies sem `Secure` apenas para HTTP local; não usar este perfil em produção.
5. Fazer backup da base de dados, publicar backend e frontend em conjunto, e testar entrega, convite, login, recuperação e desativação. Proteger o acesso direto ao backend e confiar nos cabeçalhos encaminhados apenas pelo proxy controlado; este deve remover cabeçalhos enviados pelo cliente.

O email é uma proteção adicional sujeita à segurança da caixa de correio e a phishing. A solução não implementa passkeys ou aplicações TOTP. Proteger também os emails da equipa com MFA. Os testes cobrem permissões, CSRF, expiração, uso único, concorrência, revogação e criação obrigatória como `STAFF`; isto não substitui uma auditoria completa da aplicação e do alojamento.

### Entrada automática para testes locais

No perfil `dev`, abrir `http://localhost:5173/painel` entra automaticamente como a proprietária configurada em `app.owner-email`. Não é necessário login nem SMTP para consultar/gerir o backoffice. A conta tem de existir e estar ativa; se o email configurado não existir e houver exatamente uma proprietária ativa na base de desenvolvimento, o atalho usa essa conta. Se houver várias, exige o email configurado. O atalho não cria contas nem altera as suas palavras-passe. CSRF e as permissões do backend continuam ativos.

Este atalho só é registado com o perfil `dev`, sem `prod`/`production`, e `app.auth.local-access=true`. O backend fica ligado exclusivamente a `127.0.0.1`; o atalho recusa origens, hosts e ligações de rede externos. Não expor os servidores de desenvolvimento através de túneis ou proxies públicos. O arranque falha se tentarem ativá-lo sem a configuração local obrigatória.

Para testar o login real e o 2FA no próprio ambiente local, arrancar com `APP_AUTH_LOCAL_ACCESS=false` e configurar SMTP. Nos restantes perfis, incluindo `test` e produção, o atalho não existe e mantém-se o login completo. O logout em modo automático não impede a entrada seguinte, porque cada pedido local volta a identificar a conta de testes.

### Avisos de novas reservas (Windows e iPhone)

O backoffice suporta Web Push. Cada utilizadora ativa os avisos na página **Visão geral → Avisos de novas marcações → Ativar neste dispositivo** e aceita a autorização do navegador. Não se pede autorização aos clientes da página pública.

Para configurar no servidor:

1. Execute `node scripts/generate-vapid-keys.mjs` num terminal privado.
2. Copie as duas chaves para `PUSH_VAPID_PUBLIC_KEY` e `PUSH_VAPID_PRIVATE_KEY` no `.env` do servidor. Nunca publique a chave privada. Conserve o mesmo par entre deploys; a rotação requer voltar a ativar os dispositivos.
3. Defina `PUSH_VAPID_SUBJECT=mailto:email-real-da-clinica@dominio.pt` e `PUSH_ENABLED=true`.
4. Faça o deploy normal de frontend e backend. A migração V17 cria as subscrições e a fila de entrega; as variáveis já são encaminhadas pelo Compose de produção. O domínio deve usar HTTPS e o servidor deve permitir saída HTTPS para os serviços push dos navegadores.
5. Abra a Visão geral em cada dispositivo e ative os avisos. Não são necessárias contas de Firebase, Apple Developer ou um fornecedor de notificações pago.

No **Windows**, use Edge, Chrome ou Firefox e autorize as notificações do site e do navegador nas definições do sistema. Os avisos usam o centro de notificações do Windows; a apresentação depende também das definições de Não incomodar e do funcionamento do navegador em segundo plano.

No **iPhone/iPad com iOS/iPadOS 16.4 ou superior**, use Partilhar → Adicionar ao ecrã principal, abra o site pelo novo ícone e ative as notificações na Visão geral. Apenas abrir o site numa aba do Safari não é suficiente. É necessário HTTPS: um endereço HTTP da rede local, como `http://192.168...`, não serve para testar Web Push no iPhone. `localhost` permite testes no próprio computador.

As mensagens são genéricas e não incluem nome, contacto ou tratamento do cliente no ecrã bloqueado. Ao tocar no aviso, abre-se `/painel/reservas`; o login continua obrigatório para consultar dados. O service worker não guarda páginas nem respostas da API em cache.

A fila é gravada na mesma transação que a reserva e tem até cinco tentativas por dispositivo, durante 24 horas. Os envios são processados fora do pedido de reserva, com encriptação e VAPID. Endpoints expirados (404/410) são removidos. A ativação dura até 60 dias, sendo renovada ao reabrir o backoffice depois de expirar, desde que a autorização do navegador continue válida. Até dez dispositivos por conta.

Terminar sessão desativa a entrega para esse dispositivo no servidor. Desativar a conta, mudar a palavra-passe/email ou revogar as sessões invalida as subscrições anteriores. Numa nova sessão no mesmo navegador, a autorização existente pode ser reaproveitada ao abrir a Visão geral. Avisos já enviados ao serviço push podem ainda chegar; não contêm dados pessoais. O envio push é uma conveniência e não substitui a consulta da agenda: o sistema operativo, a rede e o modo Não incomodar podem atrasar ou impedir avisos.

Validação automatizada: `mvn -f backend/pom.xml test -Dtest=WebPushSenderTest,BookingPushIntegrationTest` e `npm --prefix frontend run build`. Execute também `node scripts/test-push-worker.mjs`. Estes testes verificam encriptação, permissões, isolamento por conta, rollback da fila, entrega, repetição, expiração, logout, revogação e o clique nos avisos sem enviar notificações externas. A receção real no Windows/iPhone exige a configuração acima e um teste físico com autorização nesses dispositivos.
