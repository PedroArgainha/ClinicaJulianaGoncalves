# Centro Clínico Juliana Gonçalves — Alterações realizadas

Data: 09/11/2026. Fonte: `clinica (1).zip` e decisões de requisitos desta conversa.

## Implementado no código

### Website público

- React/Vite/TypeScript e identidade visual existente preservados.
- Home reorganizada: três cartões de categorias a abrir páginas próprias, em vez de trocar serviços na Home.
- Novas rotas: `/servicos`, `/servicos/categoria/:id`, `/campanhas`, `/espaco` e `/contactos`.
- Listagem dos tratamentos com imagem, descrição, preço e duração, utilizando os dados da API.
- Apenas a morada ativa de Ponte, Guimarães, na configuração pública (Fafe removida).
- Navegação desktop e mobile atualizada.
- Nenhuma profissional apresentada nos cartões ou nas mensagens de confirmação de reservas.

### Administração

- Backoffice com sidebar e rotas independentes: `/painel`, `/painel/agenda`, `/painel/reservas`, `/painel/horarios`, `/painel/servicos`, `/painel/equipa`, `/painel/packs`, `/painel/campanhas`, `/painel/notificacoes` e `/painel/definicoes`.
- Rotas de proprietária protegidas também no frontend; permissões efetivas seguem controladas no backend Spring Security.
- Gestão de campanhas funcional: criar, editar, ativar/desativar e eliminar, com datas de publicação, imagens, texto e CTA.
- Rotas de packs, notificações e definições já preparadas, mas com indicação explícita de implementação pendente, **sem falsas operações de gravação**.

### Spring Boot/PostgreSQL

- Flyway V3: reorganização das categorias existentes, preservando os serviços.
- Seeder de demonstração atualizado para **duas pessoas**, proprietária e uma colaboradora (nomes, durações e habilitações ainda são exemplos).
- Flyway V4: tabela de campanhas e respetivos endpoints (`GET /api/campaigns` público; CRUD `/api/owner/campaigns`). Um banner `PROMOTION` é **publicidade**, não altera automaticamente o preço a pagar.
- Flyway V5: relação N:N serviço-profissionais, preenchida inicialmente a partir das associações antigas; campo de colaboradora nas reservas torna-se opcional para preservar o histórico sem atribuir uma profissional a reservas novas.
- Motor de capacidade global: verifica, para o intervalo completo, se todas as reservas concorrentes podem ser executadas pelas profissionais presentes e habilitadas. Calcula correspondências temporárias em memória, **não atribui uma profissional à marcação**. Revalida durante a transação com bloqueio pessimista da equipa.
- `BookingRequest`: nome e **email ou telefone**; preferência por lembrete gravada. Os emails enviados ao cliente já não identificam a profissional.
- Agenda da equipa: endpoint existente passa a devolver reservas futuras do calendário geral.
- Novos testes de integração para serviço partilhado e dois serviços exclusivos concorrentes. **Não executados** neste ambiente.

## Por concluir / não afirmar como implementado

1. Packs de múltiplos tratamentos e reservas de múltiplos serviços numa operação; preço e duração combinados.
2. Gestão de exceções, férias e feriados nacionais/municipais. Domingos estão bloqueados no algoritmo; feriados ainda não.
3. Verificação de email/telemóvel, SMS transacional, envio automático de lembretes e Web Push/PWA para iPhone; somente a preferência por lembrete é armazenada.
4. Aplicação real de descontos comerciais aos preços de reservas, incluindo histórico e enquadramento legal dos preços anteriores.
5. CRUD completo de serviços (neste momento existem criação, listagem e ativação/desativação); uploads de imagens; gestão pormenorizada de colaboradores.
6. Dashboard estatístico com KPIs reais, gestão completa da agenda por dia/semana e criação/edição manual de reservas.
7. Importador JSON/CSV idempotente para dados reais da clínica; o seeder existente continua a criar exemplos de desenvolvimento.
8. Prevenção de abuso de marcações públicas e outras verificações de segurança de produção.

## Limitação de validação

- As dependências npm não puderam ser instaladas neste ambiente (a obtenção de pacotes falhou); **não foi possível executar `npm run build`**. Verificou-se a sintaxe de todos os ficheiros TS/TSX com o transpiler TypeScript global, sem erros de sintaxe.
- Não há Maven nem dependências Spring Boot disponíveis neste ambiente; **não foi possível executar `mvn test`**. O compilador Java 21 analisou sintaticamente todos os ficheiros `.java` (sem erros de parse), mas isso **não substitui compilar nem executar os testes**.
- As migrations Flyway não foram executadas numa base de dados. **Não executar em produção sem backup e validação em BD de teste.**

## Como executar no computador (Ubuntu)

1. Fazer cópia da base de dados atual antes de arrancar o backend com as novas migrations.
2. Extrair o ZIP.
3. Na raiz `clinica`: `docker compose up -d` (PostgreSQL local, porta 5433).
4. Na pasta `backend`: `mvn test` e, só depois de os testes passarem, `mvn spring-boot:run -Dspring-boot.run.profiles=dev`.
5. Na pasta `frontend`: `npm ci`, `npm run build`, `npm run dev`.
6. Abrir `http://localhost:5173`, testar `/servicos`, `/campanhas`, `/reservar` e `/painel`.
7. Para receber notificações por email à dona, configurar `CONTACT_EMAIL` (ou `OWNER_EMAIL`) e o SMTP. Se não houver SMTP, o sistema escreve os emails nos logs. Não existe envio de SMS.

> **IMPORTANTE:** Este ZIP é uma implementação substancial **ainda não validada em execução**, não uma versão de produção. Se Maven ou Vite acusarem erros, corrigir e voltar a testar antes de colocar online.
