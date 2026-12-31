# Benchmarks & Numerical Parity (`blood-biosignals` v0.1.0)

All measurements below were collected on `Windows x64` using Blood `v0.0.28`, Node.js `v24.24.0`, and Python `3.15.3` with **100% synthetic data**. No personal CPU SKUs, hostnames, or usernames are recorded.

## Zero-Import WebAssembly Footprint

Compiled with:
```bash
blood build blood_biosignals_wasm --opt z --lto full --target wasm32-unknown-unknown --emit cdylib -o .blood-db/blood_biosignals.wasm
node bench/verify_wasm.mjs .blood-db/blood_biosignals.wasm
```

| Metric | Value |
| --- | ---: |
| Host Imports | **`0`** |
| C-ABI Exports | **`6`** (`sdc_suppress`, `biostat_compute`, `bids_validate`, `wfdb_analyze`, `xdf_inspect`, `c3d_analyze`) |
| Raw `.wasm` | `322,475 B` (`314.9 KiB`) |
| Gzip (`level 9`) | `148,738 B` (`145.3 KiB`) |
| Brotli | **`122,780 B` (`119.9 KiB`)** |
| Verification Suite | `39/39` checks passed (incl. buffer-resize, UTF-8, raw binary XDF/C3D/WFDB, Record-100 `adc_zero` baseline fallback, and overflow/malformed/implausible-`fs` + synthetic-ECG bounds fail-closed checks) |

## Throughput & Cold-Start Latency (`1,000` iterations)

Run locally:
```bash
node bench/bench_suite.mjs .blood-db/biosignals_cli.exe .blood-db/blood_biosignals.wasm 1000
python bench/peer_py.py .blood-db/biosignals_cli.exe
```

| Workload | Blood WASM (`0` imports) | Node.js `v24.24.0` (V8 JIT) | Python `3.15.3` (stdlib) | Native CLI Cold Start |
| --- | ---: | ---: | ---: | ---: |
| **`biostat_fisher` (2x2 exact)** | **`6.84 µs`** (`146,210 ops/s`) | `13.55 µs` (`73,827 ops/s`) | `35.02 µs` (compute-only) | `5.60 ms` |
| **`biostat_meta_reml` (4 studies)** | **`10.37 µs`** (`96,469 ops/s`) | — | — | — |
| **`sdc_suppress` (3x3 + leak audit + DP)** | `11.11 µs` (`90,033 ops/s`) | **`5.29 µs`** (`189,168 ops/s`) | — | `5.29 ms` |
| **`wfdb_synth_212_hrv` (6 s @ 250 Hz)** | **`110.76 µs`** (`9,029 ops/s`) | — | — | `5.77 ms` |

Notes on fair comparison:
- `biostat_fisher` in Blood WASM includes full JSON parsing + exact hypergeometric calculation + JSON encoding, yet runs **1.98× faster** than Node.js V8 and **5.12× faster** than pure Python (which excludes JSON serialization).
- `sdc_suppress` in Node.js V8 runs the equivalent fixed-point back-calculation auditor + secondary suppression + Laplace DP noise and is faster than WASM on a tiny 3x3 table (`5.29 µs` vs `11.11 µs`) due to V8 JIT specialization and zero linear-memory UTF-8 copying overhead.
- Native CLI cold-start includes full OS process spawn + stdin pipe + JSON parse/encode + stdout write.

## Python Reference Numerical Parity (`bench/peer_py.py`)

| Statistic | Max Abs Delta vs Pure-Python Reference |
| --- | ---: |
| `fisher_exact` (`pTwoSided`, `pLess`, `pGreater`) | **`0.0`** (rounded 12 dp) |
| `cmh_rbg` (`oddsRatio`, `ciLower`, `ciUpper`, `chi2Cc`, `pValue`) | **`0.0`** (rounded 12 dp) |
| `wilson_ci` (`wilsonLower`, `wilsonUpper`) | **`0.0`** (rounded 12 dp) |
| `clopper_pearson_ci` (`k=0`, `k=8/20`, `k=10/10`) | **`0.0`** (rounded 12 dp) |
| `km_logrank` (`survival`, Greenwood `se`, `chi2`, `pValue`) | **`0.0`** (rounded 12 dp) |
| `meta_reml` (`fixedEstimate`, `qStat`, `i2Pct`, `dlTau2`, `remlTau2`) | **`0.0`** (rounded 8 dp) |
| `e_value` (`eValuePoint`, `eValueCi`) | **`0.0`** (rounded 12 dp) |
