# Backups e restauro da base de dados

Este guia explica:

1. como são feitos os backups na VPS;
2. como chegam ao PC;
3. como confirmar que estão a funcionar;
4. como repor a base de dados (rollback) se algo correr mal ou se o site for atacado.

Todos os comandos na VPS correm **dentro da pasta do projeto**, `/opt/clinica/ClinicaJulianaGoncalves/clinica`. Na VPS, o Docker só funciona com `sudo`, por isso os comandos `docker` e o backup levam `sudo`.

Para entrar na VPS (só pelo Tailscale):

```bash
ssh -p 2222 pedroargainha@100.66.66.14
```

## O que é guardado

O backup é um `pg_dump` completo da base de dados PostgreSQL. Inclui:

- marcações e dados dos clientes;
- contas da equipa (com as palavras-passe em hash);
- serviços, categorias, campanhas e horários;
- imagens carregadas no backoffice, que também estão guardadas na base de dados.

**Não** inclui:

- o `.env`, com as chaves e palavras-passe do servidor. Guarda uma cópia num gestor de palavras-passe;
- o código, que está no Git;
- as imagens fixas do site (`frontend/public/images`), que também estão no Git.

Os backups têm dados pessoais de clientes. Guarda-os só em sítios cifrados.

## 1. Backups na VPS

O script [`deploy/backup.sh`](backup.sh):

- cria `backups/clinica-AAAA-MM-DD.sql.gz` (um ficheiro por dia; se correr duas vezes no mesmo dia, substitui o desse dia);
- grava o ficheiro só com permissões para o teu utilizador;
- mantém os últimos 14 backups e apaga os mais antigos.

O script só corre quando é chamado. Como o Docker precisa de `sudo`, o backup diário fica no agendador do `root`. Abre-o com:

```bash
sudo crontab -e
```

E acrescenta esta linha, que faz o backup todos os dias à meia-noite (hora do servidor; em UTC, corresponde à 01:00 de Lisboa no verão). O `chown` no fim devolve os ficheiros ao teu utilizador, para o PC os conseguir copiar:

```
0 0 * * * cd /opt/clinica/ClinicaJulianaGoncalves/clinica && bash deploy/backup.sh >> backups/backup.log 2>&1; chown -R pedroargainha:pedroargainha /opt/clinica/ClinicaJulianaGoncalves/clinica/backups
```

Para fazer um backup à mão, por exemplo antes de uma alteração arriscada:

```bash
sudo bash deploy/backup.sh && sudo chown -R pedroargainha:pedroargainha backups
```

## 2. Cópia automática para o PC

Uma cópia que só existe na VPS desaparece se alguém apagar ou estragar a VPS. Por isso o PC vai buscar os backups de hora a hora:

- a chave SSH do PC só consegue **ler** a pasta `backups/` da VPS;
- um backup já copiado nunca é substituído, mesmo que alguém o altere na VPS;
- se a cópia falhar, se um ficheiro estiver corrompido ou se o backup mais recente tiver mais de 2 dias, aparece uma notificação no PC;
- as cópias ficam em `~/backups-clinica/` (90 dias, nunca menos de 14).

A instalação está explicada passo a passo em [`deploy/pc/README.md`](pc/README.md).

## 3. Confirmar que os backups estão a funcionar

Na VPS, confirma que o cron está configurado:

```bash
sudo crontab -l | grep backup
```

Na VPS, lista os backups mais recentes:

```bash
ls -lh backups/ | tail
```

Na VPS, vê o registo das últimas execuções:

```bash
tail -5 backups/backup.log
```

No PC, vê a última cópia:

```bash
journalctl --user -u puxar-backups -n 5 --no-pager
```

No PC, lista as cópias guardadas:

```bash
ls -lh ~/backups-clinica/ | tail
```

Um backup que nunca foi restaurado pode estar inutilizável. Testa o restauro de vez em quando, numa base separada (secção 5).

## 4. Rollback: repor a base de dados

Usa isto se os dados ficarem estragados: por exemplo, um ataque, um script que correu mal ou dados apagados por engano. Este procedimento foi testado: apagou e alterou dados numa base de teste, com uma ligação aberta como se fosse o backend, e a cópia reposta ficou igual ao original.

**Perdes tudo o que foi gravado depois do backup escolhido**, incluindo marcações feitas desde então.

### 4.1 Escolher o backup

Escolhe uma cópia **anterior** ao problema. Se não sabes quando começou, recua mais um dia.

Se a cópia estiver só no PC, envia-a primeiro para a VPS. Troca a data pela da cópia escolhida:

```bash
scp -P 2222 ~/backups-clinica/clinica-2026-12-20.sql.gz pedroargainha@100.66.66.14:/opt/clinica/ClinicaJulianaGoncalves/clinica/backups/
```

### 4.2 Repor

Na VPS, dentro da pasta do projeto:

1. Para o site e a API, para ninguém escrever na base durante o restauro:

   ```bash
   sudo docker compose -f docker-compose.prod.yml stop web backend
   ```

2. Guarda o estado atual, mesmo que esteja estragado, para o poderes analisar mais tarde. O nome é diferente dos backups diários, para não substituir nenhum:

   ```bash
   sudo docker compose -f docker-compose.prod.yml exec -T db pg_dump -U clinica clinica | gzip > backups/estado-antes-do-restauro-$(date +%F-%H%M).sql.gz
   ```

3. Apaga a base e cria-a vazia:

   ```bash
   sudo docker compose -f docker-compose.prod.yml exec -T db psql -U clinica -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE clinica WITH (FORCE);" -c "CREATE DATABASE clinica OWNER clinica;"
   ```

4. Repõe o backup escolhido (troca a data):

   ```bash
   gunzip -c backups/clinica-2026-12-20.sql.gz | sudo docker compose -f docker-compose.prod.yml exec -T db psql -U clinica -d clinica -v ON_ERROR_STOP=1
   ```

   Se aparecer um erro, **não** voltes a ligar o site. Repete o passo 3 e tenta com outra cópia.

5. Volta a ligar tudo:

   ```bash
   sudo docker compose -f docker-compose.prod.yml up -d
   ```

6. Confirma no site e no backoffice que os serviços, as contas e as marcações estão como esperado.

Nunca uses `docker compose down -v`: o `-v` apaga o volume da base de dados.

## 5. Testar o restauro sem tocar na produção

No PC, com Docker, podes confirmar que um backup está bom sem mexer na VPS. Troca a data pela da cópia que queres testar:

```bash
docker run -d --rm --name teste-restauro -e POSTGRES_USER=clinica -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=clinica postgres:16.16-alpine
```

Espera uns segundos e repõe a cópia:

```bash
gunzip -c ~/backups-clinica/clinica-2026-12-20.sql.gz | docker exec -i teste-restauro psql -U clinica -d clinica -q -v ON_ERROR_STOP=1
```

Confirma que os dados lá estão:

```bash
docker exec teste-restauro psql -U clinica -d clinica -c "select (select count(*) from treatments) as servicos, (select count(*) from staff) as contas, (select count(*) from bookings) as marcacoes;"
```

No fim, apaga a base de teste:

```bash
docker stop teste-restauro
```

## 6. Depois de um ataque

Repor a base não chega se alguém entrou na VPS:

1. **Descobre por onde entraram**, por exemplo pelo SSH, por uma conta do backoffice ou por uma falha da aplicação. Sem isso, podem voltar a entrar.
2. **Se tiveram acesso de administrador (root), não confies no servidor.** Cria uma VPS nova, instala o projeto e restaura lá uma cópia do PC, anterior ao ataque.
3. **Muda os segredos do `.env`**: `JWT_SECRET`, chave SMTP e chave API do Brevo, e chaves VAPID. Muda também `POSTGRES_PASSWORD`, se a base for criada de novo.
4. **Muda as palavras-passe** das contas do backoffice e do utilizador da VPS.
5. **Avalia a notificação à CNPD.** Se dados de clientes ficaram expostos, o RGPD pode obrigar a notificá-la no prazo de 72 horas.
