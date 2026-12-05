"""What a push to a browser needs: the key pair of the workspace (VAPID, RFC 8292) that signs who sends it, and
the payload sealed for the one browser that subscribed (RFC 8291, aes128gcm). A push service carries it without
reading it. Needs the package 'cryptography', as the vault does."""
from __future__ import annotations

import base64
import json
import os
import struct
import time
from dataclasses import dataclass
from urllib.parse import urlsplit

from root import RootError
from vault import NEEDS

RECORD = 4096   # the size of a record; a call's payload is far below it
VALID = 12 * 3600  # how long a signature holds; a push service refuses more than a day


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _ec():
    try:
        from cryptography.hazmat.primitives.asymmetric import ec
    except ImportError:
        raise RootError(NEEDS) from None
    return ec


def _point(public) -> bytes:
    from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
    return public.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)


@dataclass(frozen=True)
class KeyPair:
    """The workspace's key for pushes. `private` goes to the vault, `public` to the browsers."""
    private: str
    public: str

    @classmethod
    def made(cls) -> "KeyPair":
        return cls.of(_ec().generate_private_key(_ec().SECP256R1()))

    @classmethod
    def of(cls, key) -> "KeyPair":
        return cls(b64(key.private_numbers().private_value.to_bytes(32, "big")), b64(_point(key.public_key())))

    def key(self):
        return _ec().derive_private_key(int.from_bytes(unb64(self.private), "big"), _ec().SECP256R1())


def vapid(endpoint: str, keys: KeyPair, subject: str, moment: float | None = None) -> str:
    """The Authorization header for one push service: a JWT signed with ES256, and the public key."""
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
    address = urlsplit(endpoint)
    claims = {"aud": f"{address.scheme}://{address.netloc}", "exp": int((moment or time.time()) + VALID), "sub": subject}
    signed = ".".join(b64(json.dumps(part, separators=(",", ":")).encode()) for part in ({"typ": "JWT", "alg": "ES256"}, claims))
    r, s = decode_dss_signature(keys.key().sign(signed.encode("ascii"), _ec().ECDSA(hashes.SHA256())))
    return f"vapid t={signed}.{b64(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}, k={keys.public}"


def _hkdf(salt: bytes, secret: bytes, info: bytes, length: int) -> bytes:
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    return HKDF(algorithm=hashes.SHA256(), length=length, salt=salt, info=info).derive(secret)


def sealed(payload: bytes, p256dh: str, auth: str, salt: bytes | None = None) -> bytes:
    """The body of a push: readable only with the browser's private key and its secret `auth`."""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    ec = _ec()
    browser = unb64(p256dh)
    own = ec.generate_private_key(ec.SECP256R1())
    shared = own.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), browser))
    sender, salt = _point(own.public_key()), salt or os.urandom(16)
    secret = _hkdf(unb64(auth), shared, b"WebPush: info\x00" + browser + sender, 32)
    key = _hkdf(salt, secret, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _hkdf(salt, secret, b"Content-Encoding: nonce\x00", 12)
    head = salt + struct.pack("!IB", RECORD, len(sender)) + sender
    return head + AESGCM(key).encrypt(nonce, payload + b"\x02", None)
