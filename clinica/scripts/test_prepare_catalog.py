import copy
import json
import unittest
from pathlib import Path
from prepare_catalog import ROOT, prepare, seed_inventory

class CatalogPreparationTest(unittest.TestCase):
    def setUp(self):
        self.source=json.loads((ROOT/'catalog/juliana-source-draft.json').read_text())
        self.current=seed_inventory(ROOT/'backend/src/main/java/com/clinica/booking/seed/DataSeeder.java')
    def test_draft_never_becomes_approved_or_active_and_does_not_mutate_source(self):
        original=copy.deepcopy(self.source)
        plan=prepare(self.source,self.current,'test')
        self.assertEqual(self.source,original)
        self.assertEqual(len(plan['items']),49)
        self.assertTrue(all(not x['approved'] and not x['proposed']['active'] and x['approvedTreatmentId'] is None and not x['approvedStaffIds'] for x in plan['items']))
        self.assertEqual(len(plan['categories']),6)
        self.assertEqual(sum(x['proposed']['durationMinutes'] is None for x in plan['items']),7)
    def test_explicit_keys_match_before_names_and_duplicates_are_rejected(self):
        service=self.source['services'][0]
        current=[{'id':123,'catalogKey':service['externalKey'],'name':'Nome alterado','priceCents':1,'durationMinutes':99}]
        item=prepare(self.source,current,'test')['items'][0]
        self.assertEqual(item['comparison']['status'],'catalog_key_match')
        self.assertIsNone(item['approvedTreatmentId'])
        self.source['services'].append(copy.deepcopy(service))
        with self.assertRaises(ValueError):prepare(self.source,current,'test')
    def test_laser_is_own_area_and_no_duration_or_price_is_invented(self):
        plan=prepare(self.source,self.current,'test')
        for original,item in zip(self.source['services'],plan['items']):
            self.assertEqual(original['priceCents'],item['proposed']['priceCents'])
            self.assertEqual(original['durationMinutes'],item['proposed']['durationMinutes'])
            if original.get('subcategory')=='Depilação laser':self.assertEqual(item['proposed']['navigationCategory'],'depilacao-laser')
        hifu=next(x for x in plan['items'] if x['proposed']['name'].startswith('HIFU'))
        self.assertTrue(hifu['proposed']['requiresContact'])
        self.assertIsNone(hifu['proposed']['durationMinutes'])

if __name__=='__main__':unittest.main()
