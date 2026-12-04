import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from import_datacamp import merge, normalize, validate


class CatalogueImportTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = json.loads((ROOT / 'data/datacamp-catalog.json').read_text(encoding='utf-8'))
        self.data = json.loads((ROOT / 'courses.json').read_text(encoding='utf-8'))

    def test_complete_idempotent_import(self):
        self.assertEqual(merge(copy.deepcopy(self.data), self.snapshot), self.data)
        courses = [c for c in self.data['courses'] if c.get('catalog') == 'datacamp']
        self.assertEqual(len(courses), 795)
        self.assertEqual(len({c['url'] for c in courses}), 795)
        self.assertEqual(len(self.data['courses']), 992)
        self.assertEqual(sum(c['level'] == 'unspecified' for c in courses), 2)

    def test_existing_ids_and_paths_preserved(self):
        expected = {'p2b','p2c','p2d','p3a','p4c','p4d','p6b'}
        self.assertEqual({c['id'] for c in self.data['courses'] if c.get('catalog') == 'datacamp' and not c['id'].startswith('dc-')}, expected)
        fde = [c for c in self.data['courses'] if 'fde' in c['tracks']]
        self.assertEqual(len(fde), 12)
        self.assertTrue(all(c.get('catalog') != 'datacamp' for c in fde))

    def test_older_snapshot_preserves_newer_catalogue_date(self):
        self.data['updated'] = '2026-12-04'
        result = merge(self.data, self.snapshot)
        self.assertEqual(result['updated'], '2026-12-04')
        self.assertEqual(result['catalogs']['datacamp']['checked_on'], '2026-12-03')

    def test_partial_response_rejected(self):
        with self.assertRaises(ValueError):
            normalize({'hits': [], 'nbHits': 795, 'exhaustiveNbHits': True}, '2026-12-03')

    def test_missing_and_duplicate_records_rejected(self):
        bad = copy.deepcopy(self.snapshot)
        bad['courses'].pop()
        with self.assertRaises(ValueError): validate(bad)
        bad = copy.deepcopy(self.snapshot)
        bad['courses'][-1] = bad['courses'][0]
        with self.assertRaises(ValueError): validate(bad)

    def test_removed_courses_require_review(self):
        self.snapshot['courses'].pop()
        self.snapshot['expected_count'] -= 1
        with self.assertRaisesRegex(ValueError, 'Review removed source IDs'):
            merge(self.data, self.snapshot)

    def test_unexpected_url_rejected(self):
        self.snapshot['courses'][0]['url'] = 'https://example.com/private'
        with self.assertRaises(ValueError): validate(self.snapshot)

    def test_snapshot_contains_only_public_facts(self):
        fields = {'id','name','url','technologies','topics','level','minutes','ai_tutor_minutes','paid'}
        self.assertTrue(all(set(c) == fields for c in self.snapshot['courses']))
        self.assertTrue(all(c['cost'] == 'sub' for c in self.data['courses'] if c.get('catalog') == 'datacamp' and c['datacamp_id'] in {r['id'] for r in self.snapshot['courses'] if r['paid']}))


if __name__ == '__main__':
    unittest.main()
