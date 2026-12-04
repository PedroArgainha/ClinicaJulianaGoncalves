#!/usr/bin/env python3
"""Create a clean production dump in a temporary local database, never modifying the source."""
import argparse
import datetime
import json
import os
from pathlib import Path
import secrets
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[1]
COMPOSE = ['docker', 'compose', 'exec', '-T', 'db']


def run(args, **kwargs):
    result = subprocess.run(args, cwd=ROOT, stderr=subprocess.PIPE, **kwargs)
    if result.returncode:
        # PostgreSQL errors may echo SQL containing credentials: never print stderr.
        raise RuntimeError('Operação PostgreSQL falhou. Nenhum detalhe sensível foi escrito no terminal.')
    return result


def sql(database, text):
    return run(COMPOSE + ['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'clinica', '-d', database],
               input=text, text=True, stdout=subprocess.PIPE).stdout


def literal(value):
    if value is None:
        return 'NULL'
    return "'" + str(value).replace("'", "''") + "'"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--juliana-email', required=True)
    parser.add_argument('--colleague-email', default='colaboradora@example.invalid')
    args = parser.parse_args()
    import bcrypt
    result = subprocess.run(['docker', 'compose', '-f', 'docker-compose.prod.yml', 'config', '--format', 'json'],
                            cwd=ROOT, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError('Verifique a configuração de produção antes de preparar a base.')
    env = json.loads(result.stdout)['services']['backend']['environment']
    password = env['OWNER_PASSWORD']
    if len(password) < 12 or len(password.encode()) > 72:
        raise RuntimeError('OWNER_PASSWORD deve ter pelo menos 12 caracteres e até 72 bytes.')
    people = json.loads(sql('clinica', "SELECT json_agg(row_to_json(s)) FROM (SELECT id,name,email,role FROM staff ORDER BY id) s;"))
    owner = [s for s in people if s['email'].casefold() == env['OWNER_EMAIL'].casefold() and s['role'] == 'OWNER']
    juliana = [s for s in people if s['name'].strip().casefold() == 'juliana' and s['role'] == 'STAFF']
    colleague = [s for s in people if s['role'] == 'STAFF' and s not in juliana]
    if len(owner) != 1 or len(juliana) != 1 or len(colleague) != 1:
        raise RuntimeError('As três contas de origem não são unívocas. Rever antes de exportar.')
    emails = [env['OWNER_EMAIL'], args.juliana_email, args.colleague_email]
    if len(set(e.casefold() for e in emails)) != 3 or any('@' not in e or any(c.isspace() for c in e) for e in emails):
        raise RuntimeError('Indique três emails distintos e válidos.')
    target = 'production_prepare_' + uuid.uuid4().hex[:12]
    output = ROOT / 'backups' / ('production-bootstrap-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S') + '.dump')
    output.parent.mkdir(mode=0o700, exist_ok=True)
    old_umask = os.umask(0o077)
    try:
        run(COMPOSE + ['createdb', '-U', 'clinica', '-T', 'template0', target], stdout=subprocess.DEVNULL)
        schema = run(COMPOSE + ['pg_dump', '-U', 'clinica', '-d', 'clinica', '--schema-only', '--no-owner', '--no-privileges'], stdout=subprocess.PIPE).stdout
        run(COMPOSE + ['psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'clinica', '-d', target], input=schema, stdout=subprocess.DEVNULL)
        statements = ['BEGIN;', 'SET standard_conforming_strings=on;']
        for person, email in zip([owner[0], juliana[0], colleague[0]], emails):
            is_owner = person['role'] == 'OWNER'
            hashed = bcrypt.hashpw((password if is_owner else secrets.token_urlsafe(32)).encode(), bcrypt.gensalt(rounds=10)).decode()
            name = env.get('OWNER_NAME', 'Administração') if is_owner else person['name']
            statements.append('INSERT INTO staff(id,name,email,password_hash,role,active,token_version,invitation_pending) VALUES ('
                              + ','.join([str(person['id']), literal(name), literal(email.lower()), literal(hashed),
                                          literal(person['role']), 'true' if is_owner else 'false', '1',
                                          'false' if is_owner else 'true']) + ');')
        statements.append('COMMIT;')
        sql(target, '\n'.join(statements))
        tables = ['flyway_schema_history', 'campaign_publication_lock', 'categories', 'image_assets', 'treatments', 'treatment_qualified_staff', 'availability']
        data_args = [arg for table in tables for arg in ['--table', table]]
        data = run(COMPOSE + ['pg_dump', '-U', 'clinica', '-d', 'clinica', '--data-only', '--no-owner', '--no-privileges', *data_args], stdout=subprocess.PIPE).stdout
        run(COMPOSE + ['psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'clinica', '-d', target], input=data, stdout=subprocess.DEVNULL)
        for table in ('staff', 'categories', 'treatments', 'availability'):
            sql(target, f"SELECT setval(pg_get_serial_sequence('{table}','id'), COALESCE(max(id),0)+1,false) FROM {table};")
        # A purely administrative owner must not contribute service capacity.
        sql(target, f"DELETE FROM availability WHERE staff_id={owner[0]['id']};")
        counts = json.loads(sql(target, "SELECT json_build_object('categories',(SELECT count(*) FROM categories),'services',(SELECT count(*) FROM treatments),'qualifications',(SELECT count(*) FROM treatment_qualified_staff),'bookings',(SELECT count(*) FROM bookings),'credentials',(SELECT count(*) FROM auth_credentials),'pendingProviders',(SELECT count(*) FROM staff WHERE invitation_pending));"))
        if counts['bookings'] or counts['credentials'] or counts['pendingProviders'] != 2:
            raise RuntimeError('A cópia não passou na validação de dados.')
        with output.open('xb') as file:
            run(COMPOSE + ['pg_dump', '-U', 'clinica', '-d', target, '--format=custom', '--no-owner', '--no-privileges'], stdout=file)
        run(COMPOSE + ['pg_restore', '--list'], input=output.read_bytes(), stdout=subprocess.DEVNULL)
        print('Cópia preparada:', output)
        print('Validação:', json.dumps(counts))
        print('Os dois perfis de prestação aguardam convite e não contam para a capacidade até serem ativados.')
    finally:
        os.umask(old_umask)
        run(COMPOSE + ['dropdb', '-U', 'clinica', '--if-exists', target], stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        raise SystemExit('Não foi possível preparar a cópia. Verifique a configuração, as contas de origem e a disponibilidade do PostgreSQL. Não publique um ficheiro incompleto.')
