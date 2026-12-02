from importlib import import_module
import unittest

module = import_module("enrich-local-gpc-tables")


class RequestInventory(unittest.TestCase):
    def test_sources_count_once_and_conflict_stays_unresolved(self):
        section = {"sectionId": 8, "saleOptOut": 1, "sharingOptOut": 1, "gpc": True}
        positive = {"status": "decoded", "applicableSections": [8], "sections": [section]}
        absent = {"status": "not_present", "applicableSections": [], "sections": []}
        rows = [{"networkEvidenceId": eid, "bodyGpp": {"coverage": "inspected", "decoded": positive}}
                for eid in ("body_only", "both", "url_absent")]
        facts = {"collectionReview": {"rows": [{"evidenceId": eid, "qualification": {"gpp": fact}}
                for eid, fact in (("both", positive), ("url_absent", absent))]}}
        inventory = module.gpp_records(facts, rows)
        self.assertEqual(len(inventory), 3)
        for sources in inventory.values():
            self.assertEqual(module.combined_gpp(sources, "inspected"), ("decoded", [section]))
            self.assertEqual(module.combined_gpp(sources, "query_body_disagreement"), ("inventory conflict", []))


if __name__ == "__main__":
    unittest.main()
