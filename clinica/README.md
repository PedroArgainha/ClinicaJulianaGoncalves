# Centro Clínico Juliana Gonçalves: site e marcações

Site com página inicial (serviços por categoria, espaço e contactos) e marcação online por serviço.
Cada serviço pertence a uma colaboradora, e cada colaboradora tem o seu login.

- **Frontend:** React 19 + TypeScript + Tailwind v4 (Vite) em `frontend/`
- **Backend:** Spring Boot 3, Java 21 em `backend/`
- **Base de dados:** PostgreSQL, com migrações Flyway

## Como funciona

**Cliente** (sem conta): escolhe o serviço, o dia e a hora e indica nome e email. Recebe um email de confirmação,
e a colaboradora do serviço recebe um aviso de nova marcação.

**Colaboradora** (`/entrada`): vê as suas marcações, cancela (a cliente é avisada por email) e define as horas
em que atende em cada dia da semana.

**Dona** (role `OWNER`, também é colaboradora): além do acima, cria colaboradoras e serviços, escolhe a categoria
e a foto de cada serviço e associa-o a uma colaboradora.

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

Sem SMTP configurado, os emails aparecem no log do backend.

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

Um único VPS corre tudo, com Docker Compose e HTTPS automático (Caddy): **Hetzner Cloud, plano de 2 vCPU / 4 GB,
cerca de €4–6 por mês** (confirmar o valor final com IVA na compra).

1. Criar o servidor (Ubuntu), instalar Docker, apontar o domínio para o IP.
2. `git clone` do projeto, `cp .env.example .env` e preencher.
3. `docker compose -f docker-compose.prod.yml up -d --build`
4. Agendar a cópia de segurança com `deploy/backup.sh` (ver o cron no ficheiro). Guardar também as cópias fora do servidor.

## Antes de ir para produção

- Limitar tentativas de login e de marcação (por exemplo no Caddy ou com um filtro no Spring).
- Página de política de privacidade (RGPD): guardam-se nomes e emails de clientes. O Google Maps só carrega depois de a pessoa aceitar os conteúdos externos no aviso de cookies.
- Ligação de cancelamento/alteração no email para a cliente.
- Lembrete por email na véspera.
- Caução por serviço (Stripe com MB WAY): não implementada, ver a análise feita na conversa.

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
