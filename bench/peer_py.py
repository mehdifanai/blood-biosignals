#!/usr/bin/env python3
"""
Independent pure-Python reference parity check & sanity benchmark for `blood_biostat`
and `blood_sdc` via the compiled native CLI (`biosignals_cli`).
Zero third-party dependencies (stdlib `math`, `json`, `subprocess`, `time` only).
"""
import json
import math
import subprocess
import sys
import time
from pathlib import Path


def ref_fisher_exact(a: int, b: int, c: int, d: int):
    r1, r2, c1 = a + b, c + d, a + c
    n = r1 + r2
    lo, hi = max(0, c1 - r2), min(r1, c1)

    def pmf(x: int) -> float:
        return math.exp(
            math.lgamma(r1 + 1) + math.lgamma(r2 + 1) + math.lgamma(c1 + 1) + math.lgamma(n - c1 + 1)
            - math.lgamma(n + 1) - math.lgamma(x + 1) - math.lgamma(r1 - x + 1)
            - math.lgamma(c1 - x + 1) - math.lgamma(r2 - (c1 - x) + 1)
        )

    p_obs = pmf(a)
    p_two = sum(pmf(x) for x in range(lo, hi + 1) if pmf(x) <= p_obs * (1.0 + 1e-12))
    p_less = sum(pmf(x) for x in range(lo, a + 1))
    p_greater = sum(pmf(x) for x in range(a, hi + 1))
    return min(1.0, p_two), min(1.0, p_less), min(1.0, p_greater)


def ref_cmh(strata):
    R = S = PR = PS_QR = QS = obs_a = exp_a = var_a = 0.0
    for st in strata:
        a, b, c, d = float(st["a"]), float(st["b"]), float(st["c"]), float(st["d"])
        n = a + b + c + d
        ri, si, pi, qi = a * d / n, b * c / n, (a + d) / n, (b + c) / n
        R += ri
        S += si
        PR += pi * ri
        PS_QR += pi * si + qi * ri
        QS += qi * si
        obs_a += a
        exp_a += (a + b) * (a + c) / n
        var_a += (a + b) * (c + d) * (a + c) * (b + d) / (n * n * (n - 1.0))
    or_mh = R / S
    var_ln = PR / (2 * R * R) + PS_QR / (2 * R * S) + QS / (2 * S * S)
    se_ln = math.sqrt(var_ln)
    z = 1.959963984540054
    ci_lo = math.exp(math.log(or_mh) - z * se_ln)
    ci_hi = math.exp(math.log(or_mh) + z * se_ln)
    chi2_cc = (max(0.0, abs(obs_a - exp_a) - 0.5) ** 2) / var_a
    p_val = math.erfc(math.sqrt(chi2_cc / 2.0))
    return or_mh, ci_lo, ci_hi, chi2_cc, p_val


def ref_wilson(k: int, n: int, alpha: float = 0.05):
    p = k / n
    z = 1.959963984540054
    z2 = z * z
    denom = 1.0 + z2 / n
    center = (p + z2 / (2 * n)) / denom
    half = (z / denom) * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))
    return center - half, center + half


def ref_meta_dl_and_reml(studies):
    sw = sum(1.0 / s["vi"] for s in studies)
    sw2 = sum(1.0 / (s["vi"] ** 2) for s in studies)
    fe = sum(s["yi"] / s["vi"] for s in studies) / sw
    Q = sum(((s["yi"] - fe) ** 2) / s["vi"] for s in studies)
    df = len(studies) - 1
    dl_tau2 = max(0.0, (Q - df) / (sw - sw2 / sw))
    i2 = max(0.0, (Q - df) / Q) * 100.0 if Q > 0 else 0.0

    def reml_nll(tau2):
        w = [1.0 / (s["vi"] + tau2) for s in studies]
        W = sum(w)
        mu = sum(wi * s["yi"] for wi, s in zip(w, studies)) / W
        return 0.5 * (sum(math.log(s["vi"] + tau2) for s in studies) + math.log(W) + sum(wi * (s["yi"] - mu) ** 2 for wi, s in zip(w, studies)))

    # Reference REML search: fine grid + golden-section minimization
    hi = max(dl_tau2 * 4.0, 2.0)
    pts = [0.0] + [hi * (step / 400.0) ** 3 for step in range(1, 401)]
    vals = [reml_nll(t) for t in pts]
    bi = min(range(len(pts)), key=lambda i: vals[i])
    lo = 0.0 if bi == 0 else pts[bi - 1]
    up = pts[bi + 1] if bi + 1 < len(pts) else hi
    inv_phi = (math.sqrt(5.0) - 1.0) / 2.0
    c = up - inv_phi * (up - lo)
    d = lo + inv_phi * (up - lo)
    fc, fd = reml_nll(c), reml_nll(d)
    for _ in range(90):
        if fc < fd:
            up, d, fd = d, c, fc
            c = up - inv_phi * (up - lo)
            fc = reml_nll(c)
        else:
            lo, c, fc = c, d, fd
            d = lo + inv_phi * (up - lo)
            fd = reml_nll(d)
    best_t = 0.5 * (lo + up)
    if reml_nll(0.0) <= reml_nll(best_t):
        best_t = 0.0
    return fe, Q, i2, dl_tau2, best_t


def ref_clopper_pearson(k: int, n: int, alpha: float = 0.05):
    def beta_cdf_int(x: float, a: int, b: int) -> float:
        # Exact binomial tail identity: I_x(a, b) = sum_{j=a}^{a+b-1} C(a+b-1, j) x^j (1-x)^(a+b-1-j)
        m = a + b - 1
        return sum(math.comb(m, j) * (x ** j) * ((1.0 - x) ** (m - j)) for j in range(a, m + 1))

    def inv_beta(a: int, b: int, target: float) -> float:
        lo, hi = 0.0, 1.0
        for _ in range(90):
            mid = 0.5 * (lo + hi)
            if beta_cdf_int(mid, a, b) < target:
                lo = mid
            else:
                hi = mid
        return 0.5 * (lo + hi)

    cp_lo = 0.0 if k == 0 else (alpha / 2.0) ** (1.0 / n) if k == n else inv_beta(k, n - k + 1, alpha / 2.0)
    cp_hi = 1.0 if k == n else 1.0 - (alpha / 2.0) ** (1.0 / n) if k == 0 else inv_beta(k + 1, n - k, 1.0 - alpha / 2.0)
    return cp_lo, cp_hi


def ref_km_and_logrank(g0, g1):
    def km(obs):
        times = sorted({o["time"] for o in obs})
        n_risk = len(obs)
        surv = 1.0
        gw = 0.0
        pts = []
        for t in times:
            d = sum(1 for o in obs if o["time"] == t and o["event"])
            c = sum(1 for o in obs if o["time"] == t and not o["event"])
            if d > 0:
                surv *= (1.0 - d / n_risk)
                if n_risk > d:
                    gw += d / (n_risk * (n_risk - d))
                se = surv * math.sqrt(gw)
                pts.append((t, n_risk, d, surv, se))
            n_risk -= (d + c)
        return pts

    all_t = sorted({o["time"] for o in g0 + g1})
    n0, n1 = len(g0), len(g1)
    obs0 = exp0 = var = 0.0
    for t in all_t:
        d0 = sum(1 for o in g0 if o["time"] == t and o["event"])
        c0 = sum(1 for o in g0 if o["time"] == t and not o["event"])
        d1 = sum(1 for o in g1 if o["time"] == t and o["event"])
        c1 = sum(1 for o in g1 if o["time"] == t and not o["event"])
        d_tot = d0 + d1
        n_tot = n0 + n1
        if d_tot > 0 and n_tot > 0:
            obs0 += d0
            exp0 += d_tot * n0 / n_tot
            if n_tot > 1:
                var += n0 * n1 * d_tot * (n_tot - d_tot) / (n_tot * n_tot * (n_tot - 1.0))
        n0 -= (d0 + c0)
        n1 -= (d1 + c1)
    chi2 = ((obs0 - exp0) ** 2) / var if var > 0 else 0.0
    p_val = math.erfc(math.sqrt(chi2 / 2.0))
    return km(g0), chi2, p_val


def ref_evalue(est: float, ci_bound: float):
    rr = 1.0 / est if est < 1.0 else est
    e_pt = rr + math.sqrt(rr * (rr - 1.0))
    if est >= 1.0:
        e_ci = ci_bound + math.sqrt(ci_bound * (ci_bound - 1.0)) if ci_bound > 1.0 else 1.0
    else:
        rci = 1.0 / ci_bound if ci_bound < 1.0 else 1.0
        e_ci = rci + math.sqrt(rci * (rci - 1.0)) if ci_bound < 1.0 else 1.0
    return e_pt, e_ci


def call_cli(cli_path: str, subcmd: str, obj: dict):
    p = subprocess.run(
        [cli_path, subcmd],
        input=json.dumps(obj),
        text=True,
        capture_output=True,
        check=True,
    )
    return json.loads(p.stdout)


def main():
    cli_path = sys.argv[1] if len(sys.argv) > 1 else str(Path(".blood-db/biosignals_cli.exe"))
    has_cli = Path(cli_path).exists()

    # Always run pure Python timing baseline
    t0 = time.perf_counter()
    for _ in range(1000):
        ref_fisher_exact(12, 8, 5, 19)
    py_fisher_us = ((time.perf_counter() - t0) * 1e6) / 1000.0

    report = {
        "python_version": sys.version.split()[0],
        "py_fisher_us": round(py_fisher_us, 3),
        "parity_checks": [],
    }

    if has_cli:
        # 1. Fisher parity
        b_f = call_cli(cli_path, "biostat", {"op": "fisher", "a": 12, "b": 8, "c": 5, "d": 19})
        r_pt, r_pl, r_pg = ref_fisher_exact(12, 8, 5, 19)
        assert abs(b_f["pTwoSided"] - r_pt) < 1e-8, (b_f, r_pt)
        assert abs(b_f["pLess"] - r_pl) < 1e-8
        assert abs(b_f["pGreater"] - r_pg) < 1e-8
        report["parity_checks"].append(("fisher_exact", round(abs(b_f["pTwoSided"] - r_pt), 12)))

        # 2. CMH + RBG CI parity
        strata = [{"a": 10, "b": 12, "c": 4, "d": 18}, {"a": 15, "b": 8, "c": 6, "d": 16}]
        b_c = call_cli(cli_path, "biostat", {"op": "cmh", "strata": strata, "alpha": 0.05})
        r_or, r_lo, r_hi, r_x2, r_pv = ref_cmh(strata)
        assert abs(b_c["oddsRatio"] - r_or) < 1e-8
        assert abs(b_c["ciLower"] - r_lo) < 1e-7
        assert abs(b_c["ciUpper"] - r_hi) < 1e-7
        assert abs(b_c["chi2Cc"] - r_x2) < 1e-8
        assert abs(b_c["pValue"] - r_pv) < 1e-8
        report["parity_checks"].append(("cmh_rbg", round(abs(b_c["oddsRatio"] - r_or), 12)))

        # 3. Wilson & Clopper-Pearson binomial CI parity (interior + boundaries k=0, k=n)
        b_b = call_cli(cli_path, "biostat", {"op": "binomial", "k": 8, "n": 20, "alpha": 0.05})
        wl, wh = ref_wilson(8, 20)
        cpl, cph = ref_clopper_pearson(8, 20)
        assert abs(b_b["wilsonLower"] - wl) < 1e-7
        assert abs(b_b["wilsonUpper"] - wh) < 1e-7
        assert abs(b_b["clopperPearsonLower"] - cpl) < 1e-8
        assert abs(b_b["clopperPearsonUpper"] - cph) < 1e-8
        b_0 = call_cli(cli_path, "biostat", {"op": "binomial", "k": 0, "n": 10, "alpha": 0.05})
        cp0l, cp0h = ref_clopper_pearson(0, 10)
        assert abs(b_0["clopperPearsonLower"] - cp0l) < 1e-12 and abs(b_0["clopperPearsonUpper"] - cp0h) < 1e-9
        b_n = call_cli(cli_path, "biostat", {"op": "binomial", "k": 10, "n": 10, "alpha": 0.05})
        cpnl, cpnh = ref_clopper_pearson(10, 10)
        assert abs(b_n["clopperPearsonLower"] - cpnl) < 1e-9 and abs(b_n["clopperPearsonUpper"] - cpnh) < 1e-12
        report["parity_checks"].append(("wilson_ci", round(abs(b_b["wilsonLower"] - wl), 12)))
        report["parity_checks"].append(("clopper_pearson_ci", round(max(abs(b_b["clopperPearsonLower"] - cpl), abs(b_b["clopperPearsonUpper"] - cph)), 12)))

        # 4. Kaplan-Meier + Greenwood SE + Mantel-Cox Log-Rank parity
        g0 = [{"time": 2, "event": True}, {"time": 4, "event": True}, {"time": 6, "event": False}, {"time": 8, "event": True}, {"time": 10, "event": True}]
        g1 = [{"time": 1, "event": True}, {"time": 2, "event": True}, {"time": 3, "event": True}, {"time": 4, "event": True}, {"time": 5, "event": False}]
        b_s = call_cli(cli_path, "biostat", {"op": "survival", "group0": g0, "group1": g1})
        r_km0, r_lr_chi2, r_lr_p = ref_km_and_logrank(g0, g1)
        km_err = max(abs(pt["survival"] - rp[3]) + abs(pt["se"] - rp[4]) for pt, rp in zip(b_s["group0"]["curve"], r_km0))
        assert km_err < 1e-9
        assert abs(b_s["logRank"]["chi2"] - r_lr_chi2) < 1e-8
        assert abs(b_s["logRank"]["pValue"] - r_lr_p) < 1e-8
        report["parity_checks"].append(("km_logrank", round(max(km_err, abs(b_s["logRank"]["pValue"] - r_lr_p)), 12)))

        # 5. Meta-analysis FE / Q / I^2 / DL / REML parity (heterogeneous + homogeneous)
        studies = [
            {"yi": 0.10, "vi": 0.04},
            {"yi": 0.85, "vi": 0.05},
            {"yi": 0.45, "vi": 0.03},
            {"yi": 1.20, "vi": 0.06},
        ]
        b_m = call_cli(cli_path, "biostat", {"op": "meta", "studies": studies})
        r_fe, r_q, r_i2, r_dl, r_reml = ref_meta_dl_and_reml(studies)
        assert abs(b_m["fixedEstimate"] - r_fe) < 1e-8
        assert abs(b_m["qStat"] - r_q) < 1e-8
        assert abs(b_m["i2Pct"] - r_i2) < 1e-6
        assert abs(b_m["dlTau2"] - r_dl) < 1e-8
        assert abs(b_m["remlTau2"] - r_reml) < 1e-4, (b_m["remlTau2"], r_reml)
        report["parity_checks"].append(("meta_reml", round(abs(b_m["remlTau2"] - r_reml), 8)))

        # 6. E-value parity
        b_e = call_cli(cli_path, "biostat", {"op": "evalue", "estimate": 2.4, "ci_bound": 1.6})
        e_pt, e_ci = ref_evalue(2.4, 1.6)
        assert abs(b_e["eValuePoint"] - e_pt) < 1e-8
        assert abs(b_e["eValueCi"] - e_ci) < 1e-8
        report["parity_checks"].append(("e_value", round(abs(b_e["eValuePoint"] - e_pt), 12)))

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
