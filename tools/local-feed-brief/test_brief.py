import unittest
from brief import select

class TestDigest(unittest.TestCase):
    def test_filter_and_deduplication(self):
        self.assertEqual(len(list(select(["sample.xml"] * 2, ""))), 2)
        self.assertEqual(list(select(["sample.xml"], "RETRIEVAL"))[0]["url"], "https://example.org/search")
        self.assertEqual(list(select(["sample.xml"], "missing")), [])
