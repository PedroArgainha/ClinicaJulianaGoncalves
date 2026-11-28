#!/usr/bin/env python3
"""Importação explicitamente autorizada para a BD local. Sem --apply só apresenta o plano."""
import argparse
import datetime
import json
import os
import subprocess
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
CONNECTION=['-h','localhost','-p','5433','-U','clinica','-d','clinica']
AREAS=[('medicina-tradicional-chinesa','Medicina Tradicional Chinesa'),('estetica-avancada','Estética Avançada'),('depilacao-laser','Depilação a laser'),('bronzeamento-natural','Bronzeamento Natural'),('terapias-integrativas','Terapias Integrativas'),('spa','Spa')]
EXISTING_AREAS={'Massagem relaxante':('spa',None),'Shiatsu':('medicina-tradicional-chinesa',None),'Reflexologia podal':('medicina-tradicional-chinesa',None),'Pilates individual':('terapias-integrativas',None),'Drenagem linfática':('estetica-avancada','corpo')}
CONFLICTS={'tratamentos-corporais-laser-diodo-led-homem-barba','tratamentos-corporais-laser-diodo-led-mulher-meia-perna-buco'}

def literal(value):
    if value is None:return 'NULL'
    if isinstance(value,bool):return 'true' if value else 'false'
    if isinstance(value,int):return str(value)
    if '\0' in value:raise ValueError('Texto inválido.')
    return "'"+value.replace("'","''")+"'"

def query(sql):
    result=subprocess.run(['psql',*CONNECTION,'-X','-v','ON_ERROR_STOP=1','-At','-c',sql],capture_output=True,text=True,check=True)
    return json.loads(result.stdout)

def compile_import(plan,staff,current):
    juliana=[s for s in staff if s['name'].strip().casefold()=='juliana' and s['active'] and not s['invitation_pending']]
    others=[s for s in staff if s['role']=='STAFF' and s['active'] and not s['invitation_pending'] and s not in juliana]
    if len(juliana)!=1 or len(others)!=1:raise ValueError('Confirmar as contas Juliana e colaboradora; seleção não é unívoca.')
    providers=[juliana[0],others[0]];ids=[s['id'] for s in providers]
    categories=dict(AREAS)
    statements=['BEGIN;',"SET LOCAL statement_timeout='30s';",'SELECT id FROM staff ORDER BY id FOR UPDATE;', 'LOCK TABLE categories,treatments,treatment_qualified_staff IN SHARE ROW EXCLUSIVE MODE;']
    statements.append(f"DO $$ BEGIN IF (SELECT count(*) FROM staff WHERE id IN ({','.join(map(str,ids))}) AND active AND NOT invitation_pending)<>2 THEN RAISE EXCEPTION 'Contas alteradas; importação cancelada'; END IF; END $$;")
    for index,(key,name) in enumerate(AREAS,1):
        statements.append(f'INSERT INTO categories(name,sort_order) SELECT {literal(name)},{index} WHERE NOT EXISTS (SELECT 1 FROM categories WHERE lower(name)=lower({literal(name)}));')
    def category_id(area):return f'(SELECT id FROM categories WHERE lower(name)=lower({literal(categories[area])}) ORDER BY id LIMIT 1)'
    targets=[];existing_by_name={row['name']:row for row in current}
    for name,(area,sub) in EXISTING_AREAS.items():
        if name not in existing_by_name:continue
        row=existing_by_name[name];targets.append(row['id'])
        statements.append(f'UPDATE treatments SET category_id={category_id(area)},navigation_category={literal(area)},subcategory={literal(sub)} WHERE id={row["id"]};')
    pending=[];keys=[];imported=[]
    for item in plan['items']:
        service=item['proposed'];key=item['externalKey'];duration=service['durationMinutes']
        if duration is None:
            pending.append({'externalKey':key,'name':service['name'],'reason':'Duração não indicada/legível; nenhum valor foi inventado.'});continue
        if not isinstance(duration,int) or not 15<=duration<=480:raise ValueError('Duração inválida: '+key)
        area=service['navigationCategory'];keys.append(key)
        # Equivalência expressamente escolhida nesta operação; não fundir outros nomes aproximados.
        if key=='medicina-tradicional-chinesa-reflexologia' and 'Reflexologia podal' in existing_by_name:
            row=existing_by_name['Reflexologia podal']
            if row.get('catalog_key') not in (None,key):raise ValueError('Chave já atribuída à Reflexologia existente.')
            statements.append(f'UPDATE treatments SET catalog_key={literal(key)} WHERE id={row["id"]};')
            imported.append({'externalKey':key,'name':row['name'],'reusedId':row['id'],'pricePreservedCents':row['price_cents']});continue
        name_matches=[row for row in current if row['name'].casefold()==service['name'].casefold() and row.get('catalog_key')!=key]
        if name_matches:raise ValueError('Nome existente sem mapeamento aprovado: '+service['name'])
        active=key not in CONFLICTS
        values=[service['name'],service.get('descriptionShort'),duration,service['priceCents'],active,ids[0],service.get('imageUrl'),area,service.get('subcategory'),service.get('requiresContact',False),key]
        rendered=[literal(value) for value in values];rendered.insert(6,category_id(area))
        statements.append('INSERT INTO treatments(name,description,duration_minutes,price_cents,active,staff_id,category_id,image_url,navigation_category,subcategory,requires_contact,catalog_key) VALUES ('+','.join(rendered)+') ON CONFLICT (catalog_key) DO NOTHING;')
        imported.append({'externalKey':key,'name':service['name'],'active':active,'requiresContact':service.get('requiresContact',False)})
    scope='t.catalog_key IN ('+','.join(literal(k) for k in keys)+')'
    if targets:scope+=' OR t.id IN ('+','.join(map(str,targets))+')'
    statements.append(f'DELETE FROM treatment_qualified_staff WHERE treatment_id IN (SELECT t.id FROM treatments t WHERE {scope}) AND staff_id NOT IN ({",".join(map(str,ids))});')
    statements.append(f'INSERT INTO treatment_qualified_staff(treatment_id,staff_id) SELECT t.id,s.id FROM treatments t CROSS JOIN staff s WHERE ({scope}) AND s.id IN ({",".join(map(str,ids))}) ON CONFLICT DO NOTHING;')
    statements.append('COMMIT;')
    return '\n'.join(statements),{'providers':[{'id':s['id'],'name':s['name']} for s in providers],'catalogItemsProcessed':len(imported),'pendingMissingDuration':pending,'items':imported,'existingServicesCategorized':targets,'inactiveConflictingKeys':sorted(CONFLICTS)}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    staff=query("select coalesce(json_agg(row_to_json(s)),'[]') from (select id,name,role,active,invitation_pending from staff order by id) s")
    current=query("select coalesce(json_agg(row_to_json(t)),'[]') from (select id,name,price_cents,catalog_key from treatments order by id) t")
    plan=json.loads((ROOT/'catalog/review/import-review-plan.json').read_text())
    sql,report=compile_import(plan,staff,current)
    if not args.apply:print(json.dumps(report,ensure_ascii=False,indent=2));return
    directory=Path.home()/'.local/state/clinica/backups';directory.mkdir(parents=True,exist_ok=True,mode=0o700)
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S');backup=directory/f'before-catalog-{stamp}.dump'
    with backup.open('xb') as output:
        os.chmod(backup,0o600)
        subprocess.run(['pg_dump',*CONNECTION,'--format=custom'],stdout=output,check=True)
    subprocess.run(['pg_restore','--list',str(backup)],stdout=subprocess.DEVNULL,check=True)
    subprocess.run(['psql',*CONNECTION,'-X','-v','ON_ERROR_STOP=1','-q'],input=sql,text=True,check=True,stdout=subprocess.DEVNULL)
    report.update({'backup':str(backup),'appliedAt':datetime.datetime.now().astimezone().isoformat(),'database':'localhost:5433/clinica'})
    (ROOT/'catalog/review/local-import-result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print('Importação local concluída numa transação; cópia de segurança:',backup)
    print('Itens do catálogo processados:',len(report['items']),'| Pendentes sem duração:',len(report['pendingMissingDuration']))
if __name__=='__main__':main()
