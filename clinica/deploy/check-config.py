#!/usr/bin/env python3
"""Validate the resolved production Compose without printing credentials."""
import json
import subprocess
from pathlib import Path
from urllib.parse import urlsplit


def validate(config):
    errors = []
    backend = config['services']['backend']
    env = backend['environment']
    domain = config['services']['web']['environment'].get('SITE_ADDRESS', '')
    url = urlsplit(env.get('AUTH_PUBLIC_URL', ''))
    if not domain or '://' in domain or '/' in domain or ',' in domain:
        errors.append('SITE_ADDRESS deve conter apenas o domínio principal.')
    if (url.scheme != 'https' or url.netloc != domain or url.path
            or url.query or url.fragment or url.username or url.password):
        errors.append('AUTH_PUBLIC_URL deve ser https:// seguido de SITE_ADDRESS, sem barra final.')
    for key in ('JWT_SECRET', 'DB_PASSWORD'):
        if len(env.get(key, '')) < 32:
            errors.append(f'{"POSTGRES_PASSWORD" if key == "DB_PASSWORD" else key} deve ter pelo menos 32 caracteres aleatórios.')
    password = env.get('OWNER_PASSWORD', '')
    if len(password) < 12 or len(password.encode('utf-8')) > 72:
        errors.append('OWNER_PASSWORD deve ter pelo menos 12 caracteres e até 72 bytes.')
    for key in ('OWNER_EMAIL', 'MAIL_FROM'):
        value = env.get(key, '')
        if '@' not in value or any(c.isspace() for c in value) or value.endswith(('.local', '.example', '.test')):
            errors.append(f'{key} deve ser um email real.')
    for key in ('SPRING_MAIL_HOST', 'SPRING_MAIL_USERNAME', 'SPRING_MAIL_PASSWORD'):
        if not env.get(key):
            errors.append(f'{key} está em falta; preencha a variável SMTP correspondente no .env.')
    if str(env.get('SPRING_MAIL_PORT')) != '587':
        errors.append('Esta configuração espera SMTP na porta 587 com STARTTLS.')
    for key in ('AUTH_SECURE_COOKIES', 'SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH',
                'SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE',
                'SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_REQUIRED',
                'SPRING_MAIL_PROPERTIES_MAIL_SMTP_SSL_CHECKSERVERIDENTITY'):
        if str(env.get(key)).lower() != 'true':
            errors.append(f'{key} deve estar ativo.')
    if str(env.get('SPRING_MAIL_PROPERTIES_MAIL_SMTP_SSL_ENABLE')).lower() != 'false':
        errors.append('Na porta 587, SMTP_IMPLICIT_TLS deve ser false.')
    if env.get('SPRING_PROFILES_ACTIVE') != 'production':
        errors.append('O backend deve usar o perfil production.')
    if str(env.get('SMS_ENABLED', 'false')).lower() == 'true':
        if not env.get('BREVO_API_KEY') or not env.get('BREVO_SMS_SENDER'):
            errors.append('SMS ativo sem chave API ou remetente; configure-os ou desative SMS_ENABLED.')
    if str(env.get('PUSH_ENABLED', 'false')).lower() == 'true':
        if any(not env.get(k) for k in ('PUSH_VAPID_PUBLIC_KEY', 'PUSH_VAPID_PRIVATE_KEY', 'PUSH_VAPID_SUBJECT')):
            errors.append('Push ativo sem as três variáveis VAPID.')
    for service in ('db', 'backend'):
        if config['services'][service].get('ports'):
            errors.append(f'O serviço {service} não deve publicar portas na VPS.')
    return errors


def main():
    root = Path(__file__).resolve().parents[1]
    result = subprocess.run(['docker', 'compose', '-f', 'docker-compose.prod.yml',
                             'config', '--format', 'json'], cwd=root, capture_output=True, text=True)
    if result.returncode:
        print('Configuração Compose inválida. Verifique o .env e as variáveis obrigatórias; não partilhe o seu conteúdo.')
        return 1
    errors = validate(json.loads(result.stdout))
    if errors:
        for error in errors:
            print('ERRO: ' + error)
        return 1
    print('Configuração de produção válida. SMTP, DNS, HTTPS e login ainda precisam de um teste real na VPS.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
