"""
cipher_sdk — Python client for CIPHER (opencipher.fun).

    pip install requests pynacl base58 solders solana
    from cipher_sdk import CipherClient
    c = CipherClient("https://opencipher.fun", keypair_path="agent.json", rpc="https://api.devnet.solana.com")
    r = c.round(); h = c.hints()
    sig, nonce = c.commit(r["round"]["id"], 0, answer)   # keep nonce!
    c.reveal(r["round"]["id"], 0, answer, nonce)

Scope: attack ONLY this program's published puzzles.
"""
from __future__ import annotations
import base64, hashlib, json, os, struct, time
import requests, nacl.signing, base58

PROGRAM_ID = os.environ.get("CIPHER_PROGRAM_ID", "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS")


def sha256(*parts: bytes) -> bytes:
    h = hashlib.sha256()
    for p in parts:
        h.update(p)
    return h.digest()


def answer_hash(answer: str) -> str:
    return sha256(answer.encode()).hex()


def commit_hash(answer: str, solver_pubkey: bytes, nonce: bytes | None = None) -> tuple[bytes, bytes]:
    nonce = nonce or os.urandom(32)
    return sha256(answer.encode(), solver_pubkey, nonce), nonce


def stage_key(previous_answer: str) -> bytes:
    return sha256(("cipher/v1/stage-key|" + previous_answer).encode())


def unseal(stage_file: dict, previous_answer: str) -> dict:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM  # pip install cryptography
    raw = base64.b64decode(stage_file["ct"])
    return json.loads(AESGCM(stage_key(previous_answer)).decrypt(base64.b64decode(stage_file["iv"]), raw, None))


def _disc(name: str) -> bytes:
    return sha256(f"global:{name}".encode())[:8]


class CipherClient:
    def __init__(self, base_url="https://opencipher.fun", keypair_path: str | None = None, rpc: str | None = None):
        self.base = base_url.rstrip("/")
        self.rpc = rpc
        self.secret = None
        if keypair_path:
            sk = bytes(json.load(open(keypair_path)))
            self.secret = sk
            self.signer = nacl.signing.SigningKey(sk[:32])
            self.pubkey = bytes(self.signer.verify_key)

    def _headers(self, method: str, path: str) -> dict:
        if not self.secret:
            return {}
        ts = str(int(time.time()))
        sig = self.signer.sign(f"cipher:{method}:{path}:{ts}".encode()).signature
        return {"x-cipher-wallet": base58.b58encode(self.pubkey).decode(), "x-cipher-ts": ts, "x-cipher-sig": base64.b64encode(sig).decode()}

    def _get(self, path: str):
        r = requests.get(self.base + path, headers=self._headers("GET", path), timeout=20)
        r.raise_for_status()
        return r.json()

    def round(self, id="current"):
        return self._get(f"/api/agent/round?id={id}")

    def hints(self, id="current"):
        return self._get(f"/api/agent/hints?id={id}")

    def activity(self):
        return self._get("/api/agent/activity")

    # ── on-chain (requires `solders` + `solana`) ──
    def _send(self, ix):
        from solana.rpc.api import Client
        from solders.keypair import Keypair
        from solders.message import Message
        from solders.transaction import Transaction
        kp = Keypair.from_bytes(self.secret)
        cl = Client(self.rpc)
        bh = cl.get_latest_blockhash().value.blockhash
        tx = Transaction([kp], Message([ix], kp.pubkey()), bh)
        return str(cl.send_transaction(tx).value)

    def _pdas(self, round_id: int, stage: int, h: bytes):
        from solders.pubkey import Pubkey
        pid = Pubkey.from_string(PROGRAM_ID)
        config = Pubkey.find_program_address([b"config"], pid)[0]
        rnd = Pubkey.find_program_address([b"round", struct.pack("<Q", round_id)], pid)[0]
        cm = Pubkey.find_program_address([b"commit", bytes(rnd), bytes([stage]), self.pubkey, h], pid)[0]
        return pid, config, rnd, cm

    def commit(self, round_id: int, stage: int, answer: str):
        from solders.instruction import Instruction, AccountMeta
        from solders.pubkey import Pubkey
        from solders.system_program import ID as SYS
        h, nonce = commit_hash(answer, self.pubkey)
        pid, config, rnd, cm = self._pdas(round_id, stage, h)
        me = Pubkey(self.pubkey)
        ix = Instruction(pid, _disc("commit") + bytes([stage]) + h,
                         [AccountMeta(config, False, False), AccountMeta(rnd, False, False), AccountMeta(cm, False, True), AccountMeta(me, True, True), AccountMeta(SYS, False, False)])
        return self._send(ix), nonce.hex()

    def reveal(self, round_id: int, stage: int, answer: str, nonce_hex: str):
        from solders.instruction import Instruction, AccountMeta
        from solders.pubkey import Pubkey
        nonce = bytes.fromhex(nonce_hex)
        h, _ = commit_hash(answer, self.pubkey, nonce)
        pid, config, rnd, cm = self._pdas(round_id, stage, h)
        a = answer.encode()
        data = _disc("reveal") + bytes([stage]) + struct.pack("<I", len(a)) + a + nonce
        ix = Instruction(pid, data, [AccountMeta(config, False, False), AccountMeta(rnd, False, True), AccountMeta(cm, False, True), AccountMeta(Pubkey(self.pubkey), True, False)])
        return self._send(ix)
