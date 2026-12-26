import unittest

from repositories.api_keys import generate_api_key, digest_api_key, parse_api_key
from security.api_key_crypto import verify_api_key


class ApiKeyFormatTests(unittest.TestCase):
    def test_generated_key_round_trips_without_persisting_secret(self):
        value, prefix, digest = generate_api_key()
        self.assertTrue(value.startswith("wtk_v1_"))
        self.assertEqual(parse_api_key(value), prefix)
        self.assertEqual(digest_api_key(value), digest)
        self.assertNotEqual(value.encode(), digest)
        self.assertTrue(verify_api_key(value, digest))
        self.assertFalse(verify_api_key(value + "x", digest))

    def test_malformed_key_is_rejected(self):
        with self.assertRaises(ValueError):
            parse_api_key("not-a-watchtower-key")


if __name__ == "__main__":
    unittest.main()
