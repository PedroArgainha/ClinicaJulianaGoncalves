#!/usr/bin/env python3
"""Análise e plano de revisão: só lê ficheiros e escreve relatórios; nunca liga/escreve na BD."""
import argparse
import collections
import difflib
import hashlib
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AREAS = [
    ('medicina-tradicional-chinesa', 'Medicina Tradicional Chinesa'),
    ('estetica-avancada', 'Estética Avançada'),
    ('depilacao-laser', 'Depilação a laser'),
    ('bronzeamento-natural', 'Bronzeamento Natural'),
    ('terapias-integrativas', 'Terapias Integrativas'),
    ('spa', 'Spa'),
]
IMAGES = {
    'image(20261125-112358).png': 'WhatsApp Image 2026-11-25 at 11.15.55 (3).jpeg',
    'image(20261125-112353).png': 'WhatsApp Image 2026-11-25 at 11.15.55 (2).jpeg; WhatsApp Image 2026-11-25 at 11.15.56.jpeg',
    'image(20261125-112337).png': 'WhatsApp Image 2026-11-25 at 11.15.56 (3).jpeg; WhatsApp Image 2026-11-25 at 11.15.55 (2).jpeg',
    'image(20261125-112346).png': 'WhatsApp Image 2026-11-25 at 11.15.56 (2).jpeg',
    'image(20261125-112407).png': 'WhatsApp Image 2026-11-25 at 11.15.55 (1).jpeg',
    'image(20261125-112414).png': 'WhatsApp Image 2026-11-25 at 11.15.55.jpeg',
    'image(20261125-112347).png': 'WhatsApp Image 2026-11-25 at 11.15.56 (1).jpeg',
}

def normalize(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value).lower() if c.isalnum())

def seed_inventory(path):
    """Referência de código, não retrato da base instalada. Não inventa IDs de entidades."""
    text = path.read_text()
    categories = {'mtc': 'Medicina Tradicional Chinesa e Terapias', 'estetica': 'Estética Avançada', 'rituais': 'Rituais Estéticos'}
    rows = re.findall(r'treatment\((?:owner|ines),\s*(\w+),\s*"([^"]+)",\s*"([^"]*)",\s*(\d+)\)', text)
    return [{'id': None, 'name': name, 'description': description, 'priceCents': 0, 'durationMinutes': int(duration), 'category': categories.get(category), 'catalogKey': None} for category, name, description, duration in rows]

def prepare(source, current, origin):
    services = source.get('services')
    if not isinstance(services, list):
        raise ValueError('O catálogo deve conter uma lista services.')
    keys = [s.get('externalKey') for s in services]
    if any(not isinstance(k, str) or not k for k in keys) or len(keys) != len(set(keys)):
        raise ValueError('externalKey ausente ou repetido; resolver antes de preparar o plano.')
    indexed = collections.defaultdict(list)
    by_key = collections.defaultdict(list)
    for row in current:
        indexed[normalize(row['name'])].append(row)
        if row.get('catalogKey'):
            by_key[row['catalogKey']].append(row)
    plans = []
    for original in services:
        item = dict(original)
        key = original['externalKey']
        category = original['categoryKey']
        if category == 'medicina-tradicional-chinesa':
            area, subcategory = category, None
        elif category == 'estetica-avancada':
            area, subcategory = category, 'rosto'
        elif category == 'tratamentos-corporais' and original.get('subcategory') == 'Depilação laser':
            area, subcategory = 'depilacao-laser', None
        elif category == 'rituais-esteticos':
            area, subcategory = 'spa', None
        else:
            raise ValueError(f'Classificação não reconhecida em {key}; confirmar manualmente.')
        price, duration = original.get('priceCents'), original.get('durationMinutes')
        if price is not None and (type(price) is not int or price < 0):
            raise ValueError(f'Preço inválido em {key}')
        if duration is not None and (type(duration) is not int or not 15 <= duration <= 480):
            raise ValueError(f'Duração inválida em {key}')
        notes = [original['reviewNotes']] if original.get('reviewNotes') else []
        if original.get('subcategory') == 'Massagens':
            notes.append('Proposta de navegação: Spa. Confirmar se estas massagens pertencem a Spa ou a Estética Avançada / Corpo.')
        if 'homem-barba' == key.split('laser-diodo-led-')[-1]:
            notes.append('Conflito entre fotografias: uma parece indicar 20 € e a folha mais recente 30 €. Não confirmar automaticamente o preço do JSON.')
        if key.endswith('mulher-meia-perna-buco'):
            notes.append('As fotografias parecem dizer «meia perna + braço», enquanto o JSON diz «buço». Confirmar nome e composição; conservar a chave original.')
        if original.get('subcategory') == 'SPA':
            notes.append('Ritual completo com hidromassagem; não confundir nem fundir com a massagem de nome semelhante.')
        contact = bool(original.get('requiresContact'))
        if key.endswith('ritual-4-hands') or key.endswith('especial-romance'):
            contact = True
            notes.append('Confirmar participantes e recursos necessários; manter contacto prévio até validar a capacidade do ritual.')
        candidates = by_key.get(key) or indexed.get(normalize(original['name']), [])
        status = 'catalog_key_match' if by_key.get(key) else 'name_match_requires_mapping' if candidates else 'new_or_possible_duplicate'
        similar = []
        if not candidates:
            for row in current:
                ratio = difflib.SequenceMatcher(None, normalize(original['name']), normalize(row['name'])).ratio()
                if ratio >= .57:
                    similar.append({'id': row.get('id'), 'name': row['name'], 'similarity': round(ratio, 3), 'priceCents':row.get('priceCents'), 'durationMinutes':row.get('durationMinutes')})
            similar.sort(key=lambda c: c['similarity'], reverse=True)
        differences = []
        for candidate in candidates:
            for field in ['priceCents', 'durationMinutes']:
                if candidate.get(field) != original.get(field):
                    differences.append({'id': candidate.get('id'), 'field': field, 'current': candidate.get(field), 'draft': original.get(field)})
        missing = [field for field in ['descriptionShort', 'imageUrl', 'qualifiedStaffKeys', 'durationMinutes'] if not original.get(field)]
        item.update({'active': False, 'navigationCategory': area, 'subcategory': subcategory, 'sourceCategoryKey': category, 'categoryKey': area,
                     'sourceImageOriginal': original.get('sourceImage'), 'sourceImage': IMAGES.get(original.get('sourceImage'), original.get('sourceImage')),
                     'requiresContact': contact, 'reviewNotes': ' '.join(notes) or None,
                     'needsReview': bool(original.get('needsReview')) or bool(missing) or bool(notes)})
        # O plano nunca escolhe um ID por nome, nem uma colaboradora automaticamente.
        plans.append({'externalKey': key, 'proposed': item, 'comparison': {'status': status, 'candidates': candidates,
                      'possibleDuplicates': similar[:3], 'differences': differences, 'missingFields': missing},
                      'approvedTreatmentId': None, 'approvedCategoryId': None, 'approvedStaffIds': [], 'approved': False})
    return {'schemaVersion': 1, 'mode': 'review_only_no_database_writes', 'inventorySource': origin,
            'categories': [{'key': key, 'name': name} for key, name in AREAS], 'currentServices': current, 'items': plans}

def report(plan):
    items = plan['items']
    summary = collections.Counter(i['comparison']['status'] for i in items)
    lines = ['# Revisão do catálogo da Juliana', '', f'Fonte de comparação: **{plan["inventorySource"]}**.', '',
             '**Este relatório não importa nem publica serviços.** IDs encontrados por nome são candidatos, nunca atualizações automáticas.', '',
             f'- {len(items)} serviços no rascunho; todos propostos como inativos e sem aprovação.',
             '- Os nomes, preços e durações de possíveis duplicados são apresentados apenas para revisão, sem afirmar que são o mesmo serviço.',
             f'- {summary["catalog_key_match"]} correspondências por chave estável.',
             f'- {summary["name_match_requires_mapping"]} correspondências de nome a validar.',
             f'- {summary["new_or_possible_duplicate"]} novos serviços ou possíveis duplicados.',
             f'- {sum(bool(i["comparison"]["differences"]) for i in items)} correspondências exatas com preços/durações diferentes; os candidatos aproximados estão na tabela.',
             f'- {sum(i["proposed"]["durationMinutes"] is None for i in items)} durações em falta.',
             '- Todos os serviços precisam de associação explícita a colaboradoras habilitadas e de validação editorial.', '',
             '## Comparação serviço a serviço', '', '| Serviço | Área proposta | Correspondência | Diferenças | Dados em falta |', '|---|---|---|---|---|']
    for item in items:
        draft, comparison = item['proposed'], item['comparison']
        candidates = ', '.join(f'{r["name"]} (ID {r.get("id") or "não disponível"})' for r in comparison['candidates'])
        if not candidates:
            candidates = 'Novo / rever: '+(', '.join(f"{c['name']} (ID {c['id']}; {c['priceCents']} cêntimos / {c['durationMinutes']} min)" for c in comparison['possibleDuplicates']) or 'sem semelhante')
        differences = '; '.join(f'{d["field"]}: {d["current"]} → {d["draft"]}' for d in comparison['differences']) or ('Preço/duração do rascunho: '+str(draft['priceCents'])+' cêntimos / '+str(draft['durationMinutes'])+' min' if comparison['possibleDuplicates'] else '—')
        values = [draft['name'], draft['navigationCategory'], candidates, differences, ', '.join(comparison['missingFields'])]
        lines.append('| '+' | '.join(str(v).replace('|', '/') for v in values)+' |')
    lines += ['', '## Serviços atuais preservados', '', '| ID | Nome atual | Preço em cêntimos | Duração | Categoria atual |', '|---|---|---|---|---|']
    for row in plan['currentServices']:
        lines.append('| '+' | '.join(str(value).replace('|','/') for value in [row.get('id') or 'não disponível', row['name'], row.get('priceCents'), row.get('durationMinutes'), row.get('category') or 'não atribuída'])+' |')
    lines += ['', '## Confirmações necessárias', '',
              '- Sete durações ausentes: HIFU, Massagem Pedras Vital e cinco rituais Spa. Não inventar duração para satisfazer a entidade JPA.',
              '- Preço da barba masculina: 20 € no JSON / numa imagem e aparente 30 € noutra. Confirmar.',
              '- Meia perna com braço ou buço: confirmar a composição; não alterar a chave com base numa leitura incerta.',
              '- Confirmar preço 69,90 € do corpo inteiro feminino e duração de 50 min da combinação meia perna + virilha + axila.',
              '- Bronzeamento Natural e Terapias Integrativas não têm novos itens neste JSON. Não criar serviços fictícios para preencher categorias.',
              '- Os dados faciais foram propostos em Estética Avançada / Rosto; a atribuição das seis massagens a Spa ou Corpo continua por aprovar.',
              '- Ritual 4 Hands e Especial Romance exigem confirmação de recursos/participantes; a capacidade atual não representa automaticamente dois profissionais ou duas pessoas na mesma reserva.',
              '- Não confundir Massagem Pleno Relaxamento (39 €) com Ritual Pleno Relaxamento (75 €): são ofertas distintas.',
              '- Imagens dos documentos são evidência de transcrição, nunca fotografias promocionais.',
              '- Os textos ilustrativos das referências visuais e os dados de exemplo do seed não são conteúdo clínico validado.', '']
    return '\n'.join(lines)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--draft', type=Path, default=ROOT/'catalog/juliana-source-draft.json')
    parser.add_argument('--current', type=Path, help='Exportação autorizada dos serviços atuais, com IDs, priceCents, durationMinutes e catalogKey se existir.')
    parser.add_argument('--output', type=Path, default=ROOT/'catalog/review')
    args = parser.parse_args()
    source = json.loads(args.draft.read_text())
    if args.current:
        current = json.loads(args.current.read_text())
        if not isinstance(current, list):
            raise ValueError('--current deve ser uma lista JSON de serviços, não uma resposta de erro.')
        origin = str(args.current)
    else:
        current = seed_inventory(ROOT/'backend/src/main/java/com/clinica/booking/seed/DataSeeder.java')
        origin = 'DataSeeder.java (referência de demonstração; NÃO é uma leitura da base de dados instalada)'
    plan = prepare(source, current, origin)
    plan['sourceSha256'] = hashlib.sha256(args.draft.read_bytes()).hexdigest()
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output/'import-review-plan.json').write_text(json.dumps(plan, ensure_ascii=False, indent=2)+'\n')
    (args.output/'comparison.md').write_text(report(plan))
    print(f'Preparado plano de revisão com {len(plan["items"])} serviços. Nenhuma operação de base de dados foi executada.')

if __name__ == '__main__':
    main()
