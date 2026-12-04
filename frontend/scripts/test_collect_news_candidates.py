import unittest
import importlib.util
from pathlib import Path
spec = importlib.util.spec_from_file_location("collect_news_candidates", Path(__file__).with_name("collect-news-candidates.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
parse_rss, canonical = module.parse_rss, module.canonical

SOURCE = {"name":"Audiofanzine","url":"https://fr.audiofanzine.com/news"}

class IntakeTest(unittest.TestCase):
    def test_candidates(self):
        item = """<item><title>Studio gear</title><link>https://fr.audiofanzine.com/a?utm_source=x</link><pubDate>Wed, 01 Jan 2025 12:00:00 GMT</pubDate></item>"""
        result = parse_rss(("<rss><channel>" + item * 2 + "</channel></rss>").encode(), SOURCE)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["source"], "https://fr.audiofanzine.com/a")
        self.assertEqual(result[0]["status"], "pending_review")
        self.assertIsNone(result[0]["summary"])
    def test_host(self):
        for url in ["http://fr.audiofanzine.com/a", "https://example.com/a", "https://fr.audiofanzine.com@example.com/a"]:
            self.assertIsNone(canonical(url,"fr.audiofanzine.com"))
    def test_unsafe(self):
        with self.assertRaises(ValueError):
            parse_rss(b"<!DOCTYPE rss><rss/>",SOURCE)

if __name__ == "__main__":
    unittest.main()
