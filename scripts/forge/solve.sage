# Reference solver for THE FORGE rounds — for the puzzle setter's red-team pass ONLY.
# Never ship this alongside a live round. Usage:
#   sage scripts/forge/solve.sage forge-out/round-7/public
# It solves stage 1, prints the key for stage 2, unseals it, and so on.
import json, sys, hashlib, base64, os
from math import gcd, isqrt
from Crypto.Cipher import AES   # pip install pycryptodome (inside sage: sage -pip install pycryptodome)

D = sys.argv[1]
load_stage = lambda k: json.load(open(os.path.join(D, f"stage-{k}.json")))
def unseal(f, prev):
    key = hashlib.sha256(("cipher/v1/stage-key|" + prev).encode()).digest()
    raw = base64.b64decode(f["ct"]); iv = base64.b64decode(f["iv"])
    return json.loads(AES.new(key, AES.MODE_GCM, nonce=iv).decrypt_and_verify(raw[:-16], raw[-16:]))
ascii_of = lambda m: int(m).to_bytes((int(m).bit_length() + 7) // 8, "big").decode()

def s1(P):
    N, e, c = Integer(P["N"]), Integer(P["e"]), Integer(P["c"])
    for a in range(1, 1300):
        for b in range(1, 1300):
            if gcd(a, b) != 1: continue
            M = 4 * a * b * N; x = isqrt(int(M)); x += (x * x < M)
            for _ in range(3):
                y2 = x * x - M
                if y2 >= 0 and is_square(y2):
                    g = gcd(int(x - isqrt(int(y2))), int(N))
                    if 1 < g < N:
                        p, q = Integer(g), N // g
                        return ascii_of(pow(c, inverse_mod(e, (p - 1) * (q - 1)), N))
                x += 1
    raise Exception("stage 1 failed")

def s2(P):
    N, e, c = Integer(P["N"]), Integer(P["e"]), Integer(P["c"])
    k = Integer(P["p_low_bits"]); low = Integer(int(P["p_low"], 16))
    R.<x> = PolynomialRing(Zmod(N))
    f = (x * 2^k + low) * inverse_mod(2^k, N)       # monic
    for r in f.small_roots(X=2^(512 - k), beta=0.5, epsilon=0.02):
        p = gcd(int(Integer(r) * 2^k + low), int(N))
        if 1 < p < N:
            p = Integer(p); q = N // p
            return ascii_of(pow(c, inverse_mod(e, (p - 1) * (q - 1)), N))
    raise Exception("stage 2 failed")

def s3(P):
    l = Integer(P["l"]); K = Integer(P["k_bits"]); S = P["samples"]; n = len(S)
    t = [Integer(s["t"]) for s in S]; cc = [((2 * Integer(s["u"]) + 1) * l) / 2^(K + 1) for s in S]
    B = l / 2^(K + 1)
    M = matrix(QQ, n + 2, n + 2)
    for i in range(n): M[i, i] = l
    for i in range(n): M[n, i] = t[i]; M[n + 1, i] = cc[i]
    M[n, n] = B / l; M[n + 1, n + 1] = B
    for row in M.LLL():
        if abs(row[n + 1]) == B:
            alpha = Integer(round(row[n] * l / B * (-1 if row[n + 1] == B else 1))) % l
            for a in (alpha, (-alpha) % l):
                if all(((a * t[i]) % l) * 2^K // l == Integer(S[i]["u"]) for i in range(n)):
                    return hashlib.sha256(int(a).to_bytes(32, "big")).hexdigest()[:32]
    raise Exception("stage 3 failed (try BKZ)")

def ss(w, s):
    n = len(w); Nn = ceil(sqrt(n)) * 2^10
    M = matrix(ZZ, n + 1, n + 1)
    for i in range(n): M[i, i] = 2; M[i, n] = Nn * w[i]
    for i in range(n): M[n, i] = 1
    M[n, n] = Nn * s
    for L in (M.LLL(), M.BKZ(block_size=20)):
        for row in L:
            if row[n] == 0 and all(abs(v) == 1 for v in row[:n]):
                for sign in (1, -1):
                    bits = [(1 - sign * v) // 2 for v in row[:n]]
                    if sum(b * wi for b, wi in zip(bits, w)) == s: return bits
    raise Exception("subset-sum failed")

def s4(P):
    out = []
    for L in P["ledgers"]: out += ss([Integer(x) for x in L["weights"]], Integer(L["target"]))
    return "%032x" % int("".join(map(str, out)), 2)

f = load_stage(1); body = f["body"]; prev = None
for k, solver in enumerate([s1, s2, s3, s4], start=1):
    if k > 1: body = unseal(load_stage(k), prev)
    ans = solver(body["params"]); prev = ans
    print(f"stage {k} ({body['title']}): {ans}  sha256={hashlib.sha256(ans.encode()).hexdigest()}")
