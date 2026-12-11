#!/usr/bin/env python3
"""Checker A. Computes every fact in specs/facts.json from data/ and prints {id: value} as JSON.

Standard library only. Rational and polynomial arithmetic is exact (fractions.Fraction).
Run from the repository root:  python3 kernel/kernel_a.py
"""
import hashlib
import json
import math
import os
import sys
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

ROOT = os.environ.get("AVT_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAMMA = 0.5772156649015329


def load(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return json.load(fh)


def rnd(x, digits):
    q = Decimal(1).scaleb(-digits)
    return str(Decimal(x).quantize(q, rounding=ROUND_HALF_UP))


def frac(q):
    q = Fraction(q)
    return str(q.numerator) if q.denominator == 1 else f"{q.numerator}/{q.denominator}"


# ---------- polynomials in x, y, z over the rationals: {(i, j, k): coefficient} ----------

def p_const(c):
    c = Fraction(c)
    return {(0, 0, 0): c} if c else {}


def p_var(i):
    e = [0, 0, 0]
    e[i] = 1
    return {tuple(e): Fraction(1)}


def p_add(a, b, sign=1):
    out = dict(a)
    for m, c in b.items():
        v = out.get(m, 0) + sign * c
        if v:
            out[m] = v
        else:
            out.pop(m, None)
    return out


def p_mul(a, b):
    out = {}
    for m1, c1 in a.items():
        for m2, c2 in b.items():
            m = (m1[0] + m2[0], m1[1] + m2[1], m1[2] + m2[2])
            v = out.get(m, 0) + c1 * c2
            if v:
                out[m] = v
            else:
                out.pop(m, None)
    return out


def p_pow(a, n):
    out = p_const(1)
    for _ in range(n):
        out = p_mul(out, a)
    return out


def p_diff(a, i):
    out = {}
    for m, c in a.items():
        if m[i]:
            e = list(m)
            e[i] -= 1
            out[tuple(e)] = c * m[i]
    return out


def p_eval(a, pt):
    total = Fraction(0)
    for m, c in a.items():
        total += c * pt[0] ** m[0] * pt[1] ** m[1] * pt[2] ** m[2]
    return total


def p_degree(a):
    return max((sum(m) for m in a), default=0)


class Parser:
    """Recursive descent for the grammar stated in data/jacobian.json."""

    def __init__(self, text):
        self.toks = []
        i = 0
        while i < len(text):
            ch = text[i]
            if ch.isspace():
                i += 1
            elif ch.isdigit():
                j = i
                while j < len(text) and text[j].isdigit():
                    j += 1
                self.toks.append(("num", int(text[i:j])))
                i = j
            elif ch in "xyz":
                self.toks.append(("var", "xyz".index(ch)))
                i += 1
            elif ch in "+-*^()":
                self.toks.append((ch, None))
                i += 1
            else:
                raise ValueError(f"unexpected character {ch!r}")
        self.pos = 0

    def peek(self):
        return self.toks[self.pos][0] if self.pos < len(self.toks) else None

    def take(self, kind=None):
        tok = self.toks[self.pos]
        if kind and tok[0] != kind:
            raise ValueError(f"expected {kind}, got {tok[0]}")
        self.pos += 1
        return tok

    def parse(self):
        out = self.expr()
        if self.pos != len(self.toks):
            raise ValueError("trailing input")
        return out

    def expr(self):
        out = self.term()
        while self.peek() in ("+", "-"):
            op = self.take()[0]
            out = p_add(out, self.term(), 1 if op == "+" else -1)
        return out

    def term(self):
        out = self.unary()
        while self.peek() == "*":
            self.take()
            out = p_mul(out, self.unary())
        return out

    def unary(self):
        if self.peek() == "-":
            self.take()
            return p_add({}, self.unary(), -1)
        return self.power()

    def power(self):
        base = self.atom()
        if self.peek() == "^":
            self.take()
            return p_pow(base, self.take("num")[1])
        return base

    def atom(self):
        kind = self.peek()
        if kind == "num":
            return p_const(self.take()[1])
        if kind == "var":
            return p_var(self.take()[1])
        if kind == "(":
            self.take()
            out = self.expr()
            self.take(")")
            return out
        raise ValueError(f"unexpected token {kind}")


def jacobian_facts(out):
    data = load("data/jacobian.json")
    f = [Parser(s).parse() for s in data["map"]]
    J = [[p_diff(f[r], c) for c in range(3)] for r in range(3)]

    def minor(r0, r1, c0, c1):
        return p_add(p_mul(J[r0][c0], J[r1][c1]), p_mul(J[r0][c1], J[r1][c0]), -1)

    det = p_add(
        p_add(p_mul(J[0][0], minor(1, 2, 1, 2)), p_mul(J[0][1], minor(1, 2, 0, 2)), -1),
        p_mul(J[0][2], minor(1, 2, 0, 1)),
    )
    if all(m == (0, 0, 0) for m in det):
        out["jac.det"] = frac(det.get((0, 0, 0), 0))
    else:
        out["jac.det"] = "not constant"
    pts = [[Fraction(v) for v in p] for p in data["points"]]
    out["jac.images"] = [[frac(p_eval(fi, p)) for fi in f] for p in pts]
    out["jac.distinct"] = len({tuple(p) for p in pts}) == len(pts)
    out["jac.degrees"] = [p_degree(fi) for fi in f]

    # the three strands: S(x) = (x, -3/(2x), 13/(2x^2)) and A(x) = (0, 0, -1/(4x^2))
    xs = [Fraction(1, 2), Fraction(2), Fraction(3), Fraction(-5, 3)]
    out["jac.strand_samples"] = [[frac(p_eval(fi, [x, Fraction(-3, 2) / x, Fraction(13, 2) / (x * x)])) for fi in f] for x in xs]
    out["jac.axis_samples"] = [[frac(p_eval(fi, [Fraction(0), Fraction(0), Fraction(-1, 4) / (x * x)])) for fi in f] for x in xs]

    def laurent_in_x(poly, cy, py, cz, pz):
        """Put y = cy * x^py and z = cz * x^pz; collect powers of x (negative allowed)."""
        acc = {}
        for (i, j, k), c in poly.items():
            e = i + j * py + k * pz
            acc[e] = acc.get(e, 0) + c * cy ** j * cz ** k
        return {e: c for e, c in acc.items() if c != 0}

    on_strand = [laurent_in_x(fi, Fraction(-3, 2), -1, Fraction(13, 2), -2) for fi in f]
    out["jac.strand_identity"] = on_strand == [{-2: Fraction(-1, 4)}, {}, {}]
    on_axis = [{k: c for (i, j, k), c in fi.items() if i == 0 and j == 0 and c != 0} for fi in f]
    out["jac.axis_identity"] = on_axis == [{1: 1}, {}, {}]
    wall = {}
    for (i, j, k), c in f[0].items():                      # y = -1/x, z left free
        key = (i - j, k)
        wall[key] = wall.get(key, 0) + c * (-1) ** j
    out["jac.wall_identity"] = all(c == 0 for c in wall.values())
    out["jac.wall_samples"] = [frac(p_eval(f[0], p)) for p in ([Fraction(2), Fraction(-1, 2), Fraction(7)], [Fraction(-3), Fraction(1, 3), Fraction(1, 5)])]


# ---------- the 668 matrix ----------

def build_h():
    d = load("data/hadamard668.json")
    n = d["n"]
    sign = lambda s: [1 if ch == "+" else -1 for ch in s]
    a, b, c, dd = sign(d["a"]), sign(d["b"]), sign(d["c"]), sign(d["d"])
    assert all(len(v) == n for v in (a, b, c, dd))
    rotl = lambda x, i: [x[(j + i) % n] for j in range(n)]
    rotr = lambda x, i: [x[(j - i) % n] for j in range(n)]
    L = lambda x: [rotl(x, i) for i in range(n)]
    R = lambda x: [rotr(x, i) for i in range(n)]
    T = lambda x: [x[(n - 2 - j) % n] for j in range(n)]
    neg = lambda x: [-v for v in x]
    blocks = [
        [R(a), L(b), L(c), L(dd)],
        [L(neg(b)), R(a), L(T(dd)), L(neg(T(c)))],
        [L(neg(c)), L(neg(T(dd))), R(a), L(T(b))],
        [L(neg(dd)), L(T(c)), L(neg(T(b))), R(a)],
    ]
    core = [blocks[I][0][i] + blocks[I][1][i] + blocks[I][2][i] + blocks[I][3][i]
            for I in range(4) for i in range(n)]
    h0 = [list(d["k"][i]) + [v for v in d["tb"][i] for _ in range(n)] for i in range(4)]
    for I in range(4):
        for i in range(n):
            h0.append(list(d["lb"][I]) + core[I * n + i])
    p = []
    for i in range(4):
        p.append(i)
        p.extend(range(4 + i * n, 4 + i * n + n))
    return [[h0[r][c_] for c_ in p] for r in p]


def to_bits(row):
    return sum(1 << j for j, v in enumerate(row) if v == 1)


def bad_pairs(bits, n):
    """Return (count of pairs with non-zero dot, list of those pairs)."""
    bad = []
    for i in range(n):
        bi = bits[i]
        for j in range(i + 1, n):
            # dot = n - 2 * (number of differing positions)
            if 2 * (bi ^ bits[j]).bit_count() != n:
                bad.append((i, j))
    return bad


def hadamard_facts(out):
    H = build_h()
    n = len(H)
    out["had.order"] = n
    out["had.entries_ok"] = all(len(r) == n and all(v in (1, -1) for v in r) for r in H)
    bits = [to_bits(r) for r in H]
    out["had.pairs"] = n * (n - 1) // 2
    out["had.bad_pairs"] = len(bad_pairs(bits, n))
    text = "".join("".join("+" if v == 1 else "-" for v in r) + "\n" for r in H)
    out["had.sha256"] = hashlib.sha256(text.encode("ascii")).hexdigest()

    # the four strings behind the grid, and the level they add up to
    data = load("data/hadamard668.json")
    m = data["n"]
    seqs = [[1 if ch == "+" else -1 for ch in data[name]] for name in "abcd"]

    def paf(v, shift):
        return sum(v[j] * v[(j + shift) % m] for j in range(m))

    def totals(ss):
        return sorted({sum(paf(v, shift) for v in ss) for shift in range(1, m)})

    out["had.seq_sums"] = [sum(v) for v in seqs]
    out["had.paf_shift1"] = [paf(v, 1) for v in seqs]
    base = totals(seqs)
    out["had.paf_totals"] = base
    out["had.level"] = 4 * m - base[0] if len(base) == 1 else None
    out["had.level_zero"] = 4 * m + (m - 1) * base[0] if len(base) == 1 else None
    per_seq = [[paf(v, shift) for shift in range(1, m)] for v in seqs]
    keep = 0
    for which, v in enumerate(seqs):
        others = [sum(per_seq[o][i] for o in range(4) if o != which) for i in range(m - 1)]
        for pos in range(m):
            w = v[:]
            w[pos] = -w[pos]
            if sorted({paf(w, shift) + others[shift - 1] for shift in range(1, m)}) == base:
                keep += 1
    out["had.flips_keeping_level"] = keep

    def power(v, w):
        re = im = 0.0
        for j in range(m):
            ang = 2 * math.pi * j * w / m
            re += v[j] * math.cos(ang)
            im += v[j] * math.sin(ang)
        return re * re + im * im

    spectra = [[power(v, w) for w in range(1, m)] for v in seqs]
    out["had.spectrum_ranges"] = [[rnd(min(p), 1), rnd(max(p), 1)] for p in spectra]
    flipped = seqs[0][:]
    flipped[10] = -flipped[10]
    pf = [power(flipped, w) for w in range(1, m)]
    q = [pf[i] + spectra[1][i] + spectra[2][i] + spectra[3][i] for i in range(m - 1)]
    out["had.flip_example"] = [rnd(min(q), 1), rnd(max(q), 1)]

    mask = (1 << n) - 1
    words = bits + [b ^ mask for b in bits]
    best = n
    for i in range(len(words)):
        wi = words[i]
        for j in range(i + 1, len(words)):
            dist = (wi ^ words[j]).bit_count()
            if dist < best:
                best = dist
    out["had.code_min_distance"] = best

    tests = []
    for r, c in [[0, 0], [1, 5], [333, 444], [667, 667]]:
        mutated = list(bits)
        mutated[r] ^= 1 << c
        bad = bad_pairs(mutated, n)
        common = set(bad[0]) if bad else set()
        for pair in bad:
            common &= set(pair)
        row = common.pop() if len(common) == 1 else -1
        cols = []
        if row >= 0:
            for c2 in range(n):
                trial = mutated[row] ^ (1 << c2)
                if all(2 * (trial ^ mutated[i]).bit_count() == n for i in range(n) if i != row):
                    cols.append(c2)
        tests.append([len(bad), row, cols[0] if len(cols) == 1 else -1])
    out["had.flip_tests"] = tests


# ---------- consequences of the Riemann hypothesis, tested on a finite range ----------

def robin_facts(out):
    N = 1_000_000
    sigma = [0] * (N + 1)
    for d in range(1, N + 1):
        for m in range(d, N + 1, d):
            sigma[m] += d
    eg = math.exp(GAMMA)
    ratio = lambda n: sigma[n] / (eg * n * math.log(math.log(n)))
    exceptions, count_above, best, margin_ok = [], 0, (0, 0.0), True
    for n in range(3, N + 1):
        r = ratio(n)
        if abs(r - 1) <= 1e-6:
            margin_ok = False
        if n <= 5040:
            if r >= 1:
                exceptions.append(n)
        else:
            if r >= 1:
                count_above += 1
            if r > best[1]:
                best = (n, r)
    out["robin.exceptions"] = exceptions
    out["robin.ratio_5040"] = rnd(ratio(5040), 5)
    out["robin.count_above"] = count_above
    out["robin.max_above"] = [best[0], rnd(best[1], 5)]
    out["robin.margin_ok"] = margin_ok


def psi_facts(out):
    N = 1_000_000
    spf = list(range(N + 1))
    for i in range(2, int(N ** 0.5) + 1):
        if spf[i] == i:
            for j in range(i * i, N + 1, i):
                if spf[j] == j:
                    spf[j] = i
    psi, holds, best = 0.0, True, (0, 0.0)
    for x in range(2, N + 1):
        p, m = spf[x], x
        while m % p == 0:
            m //= p
        if m == 1:
            psi += math.log(p)
        if x >= 74:
            B = math.sqrt(x) * math.log(x) ** 2 / (8 * math.pi)
            r = max(abs(psi - x), abs(psi - (x + 1))) / B
            if not r < 1:
                holds = False
            if r > best[1]:
                best = (x, r)
    out["psi.holds"] = holds
    out["psi.max"] = [best[0], rnd(best[1], 4)]
    return spf


def miller(n):
    d, s = n - 1, 0
    while d % 2 == 0:
        d //= 2
        s += 1
    top = min(n - 2, math.floor(2 * math.log(n) ** 2))
    for a in range(2, top + 1):
        x = pow(a, d, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(s - 1):
            x = x * x % n
            if x == n - 1:
                break
        else:
            return "composite"
    return "prime"


def miller_facts(out, spf):
    mismatches, primes = 0, 0
    for n in range(3, 200_002, 2):
        is_prime = spf[n] == n
        primes += is_prime
        if (miller(n) == "prime") != is_prime:
            mismatches += 1
    out["miller.mismatches"] = mismatches
    out["miller.prime_count"] = primes
    samples = [561, 3215031751, 2305843009213693951, 4951760154835678088235319297,
               3825123056546413051, 318665857834031151167461, 3317044064679887385961981,
               618970019642690137449562111, 170141183460469231731687303715884105727]
    out["miller.samples"] = [miller(n) for n in samples]


def scale_facts(out):
    seconds = 17_374_215 * 5
    out["scale.read_seconds"] = seconds
    out["scale.read_years"] = rnd(Fraction(seconds, 31_557_600).numerator / Fraction(seconds, 31_557_600).denominator, 2)
    out["scale.speedup"] = seconds // 1662
    out["age.jacobian"] = 2026 - 1939
    out["age.riemann"] = 2026 - 1859
    left, p, factors = 17_374_215, 2, []
    while p * p <= left:
        while left % p == 0:
            factors.append(p)
            left //= p
        p += 1
    if left > 1:
        factors.append(left)
    out["scale.lines_factors"] = factors


def main():
    out = {}
    jacobian_facts(out)
    hadamard_facts(out)
    robin_facts(out)
    spf = psi_facts(out)
    miller_facts(out, spf)
    scale_facts(out)
    order = [f["id"] for f in load("specs/facts.json")["facts"]]
    assert set(order) == set(out), sorted(set(order) ^ set(out))
    json.dump({k: out[k] for k in order}, sys.stdout, indent=1)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
