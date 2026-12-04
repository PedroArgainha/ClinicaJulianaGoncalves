# Publicar a clínica

## Testar o site completo no computador

```bash
docker compose -f docker-compose.local.yml up -d --build
```

Abra `http://localhost:8081/entrada`. Esta configuração usa um projeto e volume próprios (`clinica-local`), lê o `.env` e exige palavra-passe e código por email. Na primeira execução, cria a conta `OWNER_EMAIL` com `OWNER_PASSWORD`. Se o volume já tiver contas, não altera as palavras-passe.

A base de desenvolvimento na porta 5433 permanece separada. O catálogo não aparece automaticamente nesta base Docker nova: pode testar a cópia limpa antes do primeiro arranque do backend, seguindo o procedimento de restauro abaixo e substituindo `docker-compose.prod.yml` por `docker-compose.local.yml`. Depois de o backend criar contas/tabelas, não restaure a cópia por cima sem preparar uma base vazia separada.

O endereço HTTP e os cookies locais são limitados a este Compose. Na VPS use exclusivamente o ficheiro de produção, com HTTPS e cookies seguros. O SMTP tem de aceitar o IP de saída do computador para entregar os códigos.

## Conta inicial

No `.env` da VPS, configure:

```dotenv
OWNER_NAME="Pedro Argainha"
OWNER_EMAIL=pedro.argainha@gmail.com
OWNER_PASSWORD="SUBSTITUIR_PELA_TUA_PALAVRA_PASSE"
```

Use pelo menos 12 caracteres e até 72 bytes. O nome, email e palavra-passe só criam a primeira conta quando ainda não existem contas na base de dados. A palavra-passe é guardada como hash BCrypt. Alterar o `.env` não redefine uma conta existente.

A Juliana pode ser convidada depois de entrar. O convite cria uma conta `STAFF`; a promoção para `OWNER` exige uma operação de manutenção separada. Cada pessoa usa o seu email e a sua palavra-passe.

## Antes de arrancar

1. Instale Docker e o plugin Compose na VPS. Envie o projeto sem `.env`, `setup.md`, backups, `node_modules` ou pastas `target`/`dist`; disponibilize o `.env` separadamente, apenas no servidor (`chmod 600 .env`).
2. Aponte o domínio para a VPS. Permita as portas TCP 80/443 e mantenha o acesso SSH conforme a configuração do servidor. Não publique PostgreSQL nem a porta 8080.
3. Configure `SITE_ADDRESS` com o domínio e `AUTH_PUBLIC_URL=https://` seguido do mesmo domínio, sem barra final. Configure SMTP Brevo na porta 587 com STARTTLS, um remetente autorizado e a chave SMTP. `BREVO_API_KEY` só é usada pelo SMS. Autorize o IP de saída da VPS no Brevo, se a conta exigir autorização de IPs.
4. Configure segredos aleatórios distintos para `JWT_SECRET` e `POSTGRES_PASSWORD`, com pelo menos 32 caracteres. Conserve a palavra-passe atual do PostgreSQL se a base já estiver criada.
5. Se o ficheiro local de notas com chaves foi partilhado, rode essas chaves no fornecedor e atualize o `.env`. Não coloque notas nem credenciais no Git.
6. Valide sem mostrar segredos:

```bash
python3 deploy/check-config.py
```

Esta verificação é estática: não envia emails nem confirma a autenticação DNS/SMTP.

## Base de dados e catálogo

Uma VPS nova terá uma base vazia. O arranque cria tabelas e a conta inicial; não transfere o catálogo do computador. Antes de abrir reservas ao público, escolha e prepare a transferência do catálogo ou o restauro de uma cópia validada.

A preparação atual usa uma cópia limpa: Pedro como `OWNER` com a palavra-passe do `.env`, Juliana com `centroclinicojuliana@gmail.com` e uma colaboradora provisória com `colaboradora@example.invalid`. As duas prestadoras ficam inativas e com convite pendente, conservando as habilitações. Não são copiados passwords de testes, marcações, campanhas, sessões, dispositivos de confiança, registos de autenticação ou subscrições push. As categorias, serviços, imagens e horários semanais das prestadoras são preservados.

Para voltar a gerar a cópia **no computador local**, com PostgreSQL local disponível e o módulo Python `bcrypt` instalado:

```bash
python3 deploy/check-config.py
python3 deploy/prepare-production-db.py --juliana-email centroclinicojuliana@gmail.com
```

O script trabalha numa base temporária e não altera a base local. Escreve um ficheiro `backups/production-bootstrap-DATA-HORA.dump` privado. Se mudar `OWNER_PASSWORD` depois de o gerar, regenere a cópia antes de publicar.

Envie **apenas a cópia limpa escolhida** para a VPS por um canal privado. Numa VPS nova, antes de arrancar o backend:

```bash
docker compose -f docker-compose.prod.yml up -d db
# Aguarde até o estado da base ser healthy:
docker compose -f docker-compose.prod.yml ps
# Substitua DATA-HORA pelo ficheiro preparado. A base de destino tem de estar vazia.
docker compose -f docker-compose.prod.yml exec -T db pg_restore \
  -U clinica -d clinica --exit-on-error --no-owner --no-privileges \
  < backups/production-bootstrap-DATA-HORA.dump
```

Depois arranque os restantes serviços. Não use esta operação sobre uma base já utilizada: primeiro faça backup e prepare um plano de atualização.

No painel, use **Reenviar convite** para a Juliana. Para a colaboradora provisória, edite o email para o email real, o que envia o convite automaticamente. Até aceitarem os convites, as contas não podem entrar e não contam para a capacidade de reservas. O site não deve abrir reservas ao público antes de existir pelo menos uma prestadora ativada e com horários revistos.

Não restaure toda a base local sem rever os dados: inclui contas de testes, marcações, relações entre serviços e colaboradoras e eventualmente sessões antigas. Não execute `docker compose down -v`: remove os volumes.

## Arranque na VPS

Na pasta do projeto:

```bash
python3 deploy/check-config.py
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

O Compose carrega o `.env`, ativa o perfil `production`, força cookies seguros e disponibiliza HTTPS através do Caddy. Não é necessário iniciar Maven nem Vite na VPS. O código não contém o antigo atalho de login local.

## Verificação antes de anunciar o site

1. Abra `https://TEU_DOMINIO/entrada` numa janela privada.
2. Entre com `OWNER_EMAIL` e a palavra-passe inicial; confirme a receção e utilização do código por email.
3. Teste recuperação de palavra-passe, logout e recusa de acesso ao painel sem sessão.
4. Confirme catálogo, preços, durações, colaboradoras habilitadas e horários. Teste uma reserva e as notificações com contactos próprios.
5. Teste os convites para novas contas. O papel `OWNER` é verificado no servidor.
6. Execute `bash deploy/backup.sh`, guarde cópias fora da VPS e programe os backups. Teste o restauro numa base separada.

O site ainda não está validado para publicação apenas por compilar: entrega de emails, HTTPS, dados finais e restauro precisam de ser verificados no servidor real.

## Avisos de novas marcações

`MAIL_FROM=geral@centroclinicojulianagoncalves.pt` define o remetente. `NOTIFICATION_EMAIL=centroclinicojuliana@gmail.com` define o único destinatário dos avisos à clínica para marcações no próprio dia (Europe/Lisbon), substituindo o destinatário de fallback. `CONTACT_EMAIL=centroclinicojuliana@gmail.com` define o endereço de resposta. Os avisos não incluem dados do cliente. Esta opção não recebe os códigos de login de outras contas.

Para receber avisos no dispositivo, entre no backoffice e abra **Horários → Receber notificações**. Ative neste dispositivo e aceite a autorização do navegador. As chaves VAPID e `PUSH_ENABLED=true` precisam de estar configurados no servidor. No Windows, permita também as notificações do navegador nas definições do sistema. No iPhone/iPad com iOS/iPadOS 16.4 ou posterior, adicione o site ao ecrã principal, abra pelo ícone, entre na conta e ative os avisos. A permissão é individual por dispositivo; a entrega real deve ser testada após a publicação em HTTPS.
