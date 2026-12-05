"""Pushes of a call: sealed so only the subscribed browser reads them, signed so the push service knows who sends,
sent while the call rings and once more when it was missed, and never to an address that is no push service."""
import io
import json
import threading
from contextlib import redirect_stdout
from datetime import datetime
from types import SimpleNamespace
from unittest import mock

from test_vault import SEALS, VaultBase

import call_commands  # noqa: E402
import push_commands  # noqa: E402
from calls import Calls  # noqa: E402
from push_crypto import KeyPair, b64, sealed, unb64, vapid  # noqa: E402
from pushes import Device, Devices  # noqa: E402
from root import RootError  # noqa: E402

FCM = "https://fcm.googleapis.com/fcm/send/abc"
APPLE = "https://web.push.apple.com/QGx"


class Browser:
    """A browser that subscribed: its key pair and secret, and how it opens a push (RFC 8291)."""
    def __init__(self):
        from cryptography.hazmat.primitives.asymmetric import ec
        self.key, self.secret = ec.generate_private_key(ec.SECP256R1()), b"0123456789abcdef"
        self.public = unb64(KeyPair.of(self.key).public)

    def device(self, endpoint=FCM):
        return Device(endpoint, b64(self.public), b64(self.secret), "iPhone")

    def opened(self, body: bytes) -> bytes:
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from push_crypto import _hkdf
        salt, size, sender = body[:16], body[20], body[21:21 + body[20]]
        shared = self.key.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), sender))
        secret = _hkdf(self.secret, shared, b"WebPush: info\x00" + self.public + sender, 32)
        key, nonce = (_hkdf(salt, secret, info, n) for info, n in ((b"Content-Encoding: aes128gcm\x00", 16), (b"Content-Encoding: nonce\x00", 12)))
        return AESGCM(key).decrypt(nonce, body[21 + size:], None).rstrip(b"\x02")


@SEALS
class TestSealing(VaultBase):
    def test_only_the_browser_opens_a_push(self):
        browser = Browser()
        body = sealed(b'{"call": 3}', b64(browser.public), b64(browser.secret))
        self.assertEqual(browser.opened(body), b'{"call": 3}')
        self.assertNotIn(b"call", body)

    def test_the_signature_names_the_push_service_and_holds(self):
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
        keys = KeyPair.made()
        header = vapid(APPLE, keys, "mailto:a@example.com", moment=1000)
        token, public = header.removeprefix("vapid t=").split(", k=")
        head, claims, signature = token.split(".")
        self.assertEqual(json.loads(unb64(claims)), {"aud": "https://web.push.apple.com", "exp": 1000 + 12 * 3600, "sub": "mailto:a@example.com"})
        raw = unb64(signature)
        verifier = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), unb64(public))
        verifier.verify(encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big")), f"{head}.{claims}".encode(), ec.ECDSA(hashes.SHA256()))

    def test_the_key_is_made_once_and_its_private_half_is_in_the_vault(self):
        self.root.save("Agency", [])
        first = push_commands.prepared(self.root)
        self.assertEqual(push_commands.prepared(self.root), first)
        self.assertEqual(push_commands.view(self.root), {"key": first.public})
        self.assertNotIn(first.private, (self.root.folder / "aios.json").read_text())


class TestDevices(VaultBase):
    def test_only_a_push_service_of_a_browser_is_an_address(self):
        for endpoint in ("https://example.com/push", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.net/x"):
            with self.assertRaises(RootError):
                Device(endpoint, b64(b"\x04" + bytes(64)), b64(bytes(16)))
        Device(APPLE, b64(b"\x04" + bytes(64)), b64(bytes(16)))

    def test_a_device_that_comes_again_is_kept_once(self):
        devices, device = Devices(self.desk), Device(FCM, b64(b"\x04" + bytes(64)), b64(bytes(16)), "Android")
        devices.add(device)
        devices.add(device)
        self.assertEqual(devices.all(), [device])


@SEALS
class TestRinging(VaultBase):
    def setUp(self):
        super().setUp()
        self.root.save("Agency", [])
        self.browser, self.sent, self.status = Browser(), [], 201
        Devices(self.desk).add(self.browser.device())
        patched = mock.patch.object(push_commands, "send", self.posted)
        patched.start()
        self.addCleanup(patched.stop)

    def posted(self, url, body, headers):
        self.sent.append((url, json.loads(self.browser.opened(body)), headers))
        return self.status

    def call(self, wait):
        with redirect_stdout(io.StringIO()) as out:
            call_commands.call(self.root, SimpleNamespace(reason="Offer expires", text="Brandt has not answered.", wait=wait), lambda: datetime(2026, 11, 30, 12))
        return out.getvalue()

    def test_a_missed_call_rings_on_the_device_and_says_it_was_missed(self):
        self.assertIn("Nobody took", self.call(wait=0.3))
        kinds = [message["kind"] for _, message, _ in self.sent]
        self.assertEqual((kinds[0], kinds[-1]), ("ringing", "missed"))
        url, message, headers = self.sent[-1]
        self.assertEqual((url, message["reason"], headers["Topic"], headers["Content-Encoding"]), (FCM, "Offer expires", f"call-{message['call']}", "aes128gcm"))

    def test_a_taken_call_is_not_told_missed(self):
        def take():
            calls = Calls(self.desk)
            while not calls.ringing():
                pass
            calls.answer(calls.ringing()["id"], Calls.TAKEN)
        thread = threading.Thread(target=take)
        thread.start()
        self.assertIn("Taken.", self.call(wait=5))
        thread.join()
        self.assertNotIn("missed", [message["kind"] for _, message, _ in self.sent])

    def test_a_device_the_browser_gave_up_is_taken_out(self):
        self.status = 410
        self.call(wait=0.3)
        self.assertEqual(Devices(self.desk).all(), [])
