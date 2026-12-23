import tempfile
import unittest
from pathlib import Path

from intel.clock import parse_iso
from intel.db import add_fact, connect, upsert_entity, upsert_signal
from intel.geo import normalize_country, parse_wkt_point
from intel.scoring import score_entity, signal_is_open
from intel.nlp import handle_command
from intel.outreach import generate_draft
from intel.query import catalog_counts, get_entity
from intel.recommend import daily_recommendations
from intel.sources.ted import _pick_text, clean_buyer_name


class IntelUnitTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / "test.sqlite"
        self.conn = connect(self.db)

    def tearDown(self):
        self.conn.close()
        self.tmp.cleanup()

    def test_empty_state_has_no_fabricated_recommendations(self):
        counts = catalog_counts(self.conn)
        self.assertEqual(counts["entities"], 0)
        recs = daily_recommendations(self.conn)
        self.assertEqual(recs["items"], [])
        self.assertIn("暂无数据", recs["empty_reason"])

    def test_country_and_point_parsing(self):
        self.assertEqual(normalize_country("DEU"), "DE")
        self.assertEqual(normalize_country("gb"), "GB")
        point = parse_wkt_point("Point(-0.1384 51.5083)")
        self.assertAlmostEqual(point["lat"], 51.5083)
        self.assertAlmostEqual(point["lng"], -0.1384)

    def test_date_and_open_signal_rules(self):
        parsed = parse_iso("2026-11-06+02:00")
        self.assertIsNotNone(parsed)
        self.assertFalse(
            signal_is_open(
                {"deadline_at": "2026-11-06+02:00", "published_at": "2026-10-02+02:00"}
            )
        )
        self.assertFalse(
            signal_is_open({"deadline_at": None, "published_at": "2026-10-02+02:00"})
        )

    def test_ted_text_prefers_english(self):
        text = _pick_text({"hun": "匈牙利标题", "eng": "English title"})
        self.assertEqual(text, "English title")

    def test_clean_buyer_name_drops_translation_suffix(self):
        name = clean_buyer_name(
            "Kreatívny inštitút Trenčín,n.o. Anglická verzia názvu je: Creative Institute Trenčín, n.o."
        )
        self.assertEqual(name, "Kreatívny inštitút Trenčín,n.o.")

    def test_outreach_refuses_without_hook(self):
        upsert_entity(
            self.conn,
            {
                "id": "wikidata:Q1",
                "kind": "company",
                "name": "Hookless Retail",
                "country_code": "DE",
                "country_name": "Germany",
                "website": "https://example.invalid",
                "lat": 51.0,
                "lng": 9.0,
                "location_precision": "country",
                "location_source_url": "https://www.wikidata.org/wiki/Q1",
            },
        )
        self.conn.commit()
        result = generate_draft(self.conn, "wikidata:Q1")
        self.assertFalse(result["ok"])
        self.assertIn("钩子", result["error"])

    def test_recommendation_requires_evidence_and_separates_inference(self):
        upsert_entity(
            self.conn,
            {
                "id": "ted-buyer:LT:school",
                "kind": "public_buyer",
                "name": "Public School Buyer",
                "country_code": "LT",
                "country_name": "Lithuania",
                "website": None,
                "lat": 55.1,
                "lng": 23.9,
                "location_precision": "country",
                "location_source_url": "https://www.naturalearthdata.com/",
            },
        )
        add_fact(
            self.conn,
            {
                "entity_id": "ted-buyer:LT:school",
                "field": "public_buyer_name",
                "value": "Public School Buyer",
                "kind": "fact",
                "source_name": "TED",
                "source_url": "https://ted.europa.eu/en/notice/1-2026",
                "published_at": "2026-12-01",
                "fetched_at": "2026-12-23T00:00:00Z",
            },
        )
        upsert_signal(
            self.conn,
            {
                "id": "ted:1-2026",
                "entity_id": "ted-buyer:LT:school",
                "signal_type": "public_tender",
                "title": "Supply of headphones",
                "summary": "TED notice",
                "source_name": "TED",
                "source_url": "https://ted.europa.eu/en/notice/1-2026",
                "published_at": "2026-12-01",
                "deadline_at": "2027-01-15",
                "fetched_at": "2026-12-23T00:00:00Z",
                "extra": {"cpv": ["32342100"]},
            },
        )
        self.conn.commit()
        detail = get_entity(self.conn, "ted-buyer:LT:school")
        self.assertEqual(detail["score"]["kind"], "inference")
        recs = daily_recommendations(self.conn)
        self.assertEqual(len(recs["items"]), 1)
        self.assertTrue(recs["items"][0]["evidence"])
        self.assertTrue(all(item.get("source_url") for item in recs["items"][0]["evidence"]))
        draft = generate_draft(self.conn, "ted-buyer:LT:school")
        self.assertTrue(draft["ok"])
        self.assertIn("Supply of headphones", draft["body"])
        self.assertIn("Consumer audio", draft["subject"])

    def test_command_help_and_empty_recommend(self):
        help_result = handle_command(self.conn, "帮助")
        self.assertTrue(help_result["ok"])
        rec = handle_command(self.conn, "今日推荐")
        self.assertIn("暂无数据", rec["reply"])

    def test_score_does_not_claim_earbuds_without_evidence(self):
        entity = {"kind": "company", "website": "https://example.invalid", "country_code": "DE"}
        scored = score_entity(entity, [], [])
        self.assertEqual(scored["kind"], "inference")
        self.assertTrue(any("不许" in line or "未确认" in line for line in scored["basis"]))


if __name__ == "__main__":
    unittest.main()
