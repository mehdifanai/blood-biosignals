<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/logo-light.svg" />
  <img src="docs/assets/logo-dark.svg" alt="blood-biosignals" width="440" />
</picture>

A pure-[Blood](https://blood-lang.org) (`v0.0.28`) multi-package workspace shipping **six zero-capability (`caps: []`)** biosignal, neuroimaging, motion-capture, biostatistics, and statistical disclosure control packages — compiled to a single **`0`-import WebAssembly module (`119.7 KiB` Brotli, `6` C-ABI exports)** and a native CLI with zero `std.os.Libc` dependencies.

[Live WASM Studio](https://mehdifanai.github.io/blood-biosignals/) · [Packages](#packages) · [Benchmarks](#benchmarks) · [Quick Start](#quick-start) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Release-v0.1.0-c81634" alt="Release v0.1.0" /></a>
  <a href="https://blood-lang.org"><img src="https://img.shields.io/badge/Blood-0.0.28-c81634" alt="Blood 0.0.28" /></a>
  <a href="https://github.com/mehdifanai/blood-biosignals/actions/workflows/ci.yml"><img src="https://github.com/mehdifanai/blood-biosignals/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="https://github.com/mehdifanai/blood-biosignals/actions/workflows/blood-scan.yml"><img src="https://github.com/mehdifanai/blood-biosignals/actions/workflows/blood-scan.yml/badge.svg?branch=main" alt="Blood Scan" /></a>
  <a href="docs/ARCHITECTURE.md"><img src="https://img.shields.io/badge/WASM-0_host_imports-141312?labelColor=c81634" alt="Zero-import WASM" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-141312" alt="MIT License" /></a>
</p>

</div>

> [!NOTE]
> **Pre-alpha (`v0.1.0` on Blood `v0.0.28`).** All packages, tests, benchmarks, and interactive studio presets use **100% synthetic data (zero PHI/DUA data)**. Statistical, ECG/HRV, BIDS, XDF, and C3D outputs are **research-only and non-diagnostic** — not medical devices and not a substitute for institutional biostatistical, HIPAA, or legal review. `blood_sdc` Laplace noise uses deterministic **non-CSPRNG SplitMix64** for reproducible testing and demos and must be paired with a CSPRNG layer for production differential privacy.

---

## Packages

Every library package declares `caps: []` (zero host filesystem, network, process, environment, clock, random, or stdio capabilities), zero native C FFI, and includes `pkg/verify` property tests.

| Package | Path | Key Capabilities | Install |
| --- | --- | --- | --- |
| **`blood_sdc`** | `pkg/sdc` | `linear struct EpsilonBudget` (compile-time single-use DP budget), primary `(0, k]` & complementary suppression, `(n, k)`-dominance & `p%`-rule, fixed-point algebraic back-calculation leak auditor, 120-trial zero-reconstruction proof, deterministic non-CSPRNG SplitMix64 Laplace noise (pair with CSPRNG for production DP) | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/sdc` |
| **`blood_biostat`** | `pkg/biostat` | Exact 2x2 Fisher test, CMH stratified OR & Robins-Breslow-Greenland CI, Wilson & exact Clopper-Pearson binomial CIs, Kaplan-Meier + Greenwood SE + Mantel-Cox Log-Rank, Fixed / DerSimonian-Laird / REML meta-analysis (`Q`, `I^2`, `tau^2`), VanderWeele E-values | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/biostat` |
| **`blood_bids`** | `pkg/bids` | `FsTreeCap` algebraic effect (`MemFsTree` layer), `dataset_description.json`, entity grammar & canonical ordering (MRI/EEG/iEEG/MEG/Motion), hierarchical JSON sidecar inheritance, cross-file TSV integrity (`participants`/`events`/`channels`/`electrodes`) | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/bids` |
| **`blood_wfdb`** | `pkg/wfdb` | `.hea` header parser, `.dat` Format 16 (LE), Format 212 (packed 12-bit), Format 61 (BE) codecs, MIT `.atr` annotation decoder (`SKIP` + `AUX`), Pan-Tompkins-style QRS R-peak detector, HRV (`HR`, `SDNN`, `RMSSD`, `pNN50`) | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/wfdb` |
| **`blood_xdf`** | `pkg/xdf` | LSL XDF binary chunk parser (`XDF:` magic, variable-length sizes, `int8..64`, `float32/64`, `string`, `ClockOffset`, `Boundary`, `StreamFooter`), deterministic MAD-filtered piecewise linear clock-offset jitter despiker | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/xdf` |
| **`blood_c3d`** | `pkg/c3d` | C3D 3D optical motion-capture & force-plate binary codec (IEEE LE/BE & DEC PDP-11 F-float), parameter sections, marker trajectories, analog channels, stride/cadence/tremor-peak kinematics | `blood pkg add github:mehdifanai/blood-biosignals@v0.1.0 --path pkg/c3d` |

Workspace siblings:
- **`wasm/` (`blood_biosignals_wasm`)** — `caps: []`, freestanding `wasm32-unknown-unknown` build exporting `sdc_suppress`, `biostat_compute`, `bids_validate`, `wfdb_analyze`, `xdf_inspect`, and `c3d_analyze` with `0` host imports.
- **`examples/` (`biosignals_cli`)** — `caps: [.Stdio, .Fs, .Env]` (`.Env` required by Blood's `std.os.args()`), zero `std.os.Libc`, reading stdin or file paths for all 6 subcommands.

---

## Benchmarks

Measured on `Windows x64` (Blood `v0.0.28`, Node.js `v24.24.0`, Python `3.15.3`, `1,000` iterations, synthetic payloads). Full details and scripts live in [bench/README.md](bench/README.md).

- **Zero-import WASM size:** `321,189 B` raw (`313.7 KiB`) · `148,410 B` gzip (`144.9 KiB`) · **`122,579 B` Brotli (`119.7 KiB`)** across all 6 packages (`35/35` `verify_wasm.mjs` checks passed).
- **Numerical parity (`bench/peer_py.py`):** **`0.0` max absolute delta** across `fisher_exact`, `cmh_rbg`, `wilson_ci`, `clopper_pearson_ci`, `km_logrank`, `meta_reml`, and `e_value` vs independent pure-Python reference math.

| Workload | Blood WASM (`0` imports) | Node.js `v24.24.0` (V8 JIT) | Python `3.15.3` (stdlib) | Native CLI Cold Start |
| --- | ---: | ---: | ---: | ---: |
| **`biostat_fisher` (2x2 exact)** | **`6.84 µs`** (`146,210 ops/s`) | `13.55 µs` (`73,827 ops/s`) | `35.02 µs` (compute-only) | `5.60 ms` |
| **`biostat_meta_reml` (4 studies)** | **`10.37 µs`** (`96,469 ops/s`) | — | — | — |
| **`sdc_suppress` (3x3 + leak audit + DP)** | `11.11 µs` (`90,033 ops/s`) | **`5.29 µs`** (`189,168 ops/s`) | — | `5.29 ms` |
| **`wfdb_synth_212_hrv` (6 s @ 250 Hz)** | **`110.76 µs`** (`9,029 ops/s`) | — | — | `5.77 ms` |

---

## Quick Start

```bash
# 1. Check, lint, and run all 38 unit + pkg/verify property tests
blood --db .blood-db check --all-errors
blood --db .blood-db lint
blood --db .blood-db test --release

# 2. Build & verify the zero-import 6-export WebAssembly module
blood --db .blood-db build blood_biosignals_wasm --opt z --lto full --target wasm32-unknown-unknown --emit cdylib -o .blood-db/blood_biosignals.wasm
node bench/verify_wasm.mjs .blood-db/blood_biosignals.wasm

# 3. Build & smoke-test the native CLI
blood --db .blood-db build biosignals_cli.main --release --opt 3 --lto full -o .blood-db/biosignals_cli
node bench/smoke_cli.mjs .blood-db/biosignals_cli

# 4. Run benchmarks & Python biostat parity verification
node bench/bench_suite.mjs .blood-db/biosignals_cli .blood-db/blood_biosignals.wasm 1000
python3 bench/peer_py.py .blood-db/biosignals_cli
```

No `.wasm` binaries are committed to Git; GitHub Actions (`pages.yml` and `release.yml`) compile `blood_biosignals.wasm` freshly from source.

---

## Ecosystem

Pure-Blood (`v0.0.28`) zero-capability libraries & zero-import WebAssembly tools by `mehdifanai`:

- [blood-acp](https://github.com/mehdifanai/blood-acp) — Agent Client Protocol (ACP v1) SDK & PathJail sandbox
- [blood-a2a](https://github.com/mehdifanai/blood-a2a) — Agent-to-Agent (A2A) protocol engine
- [blood-fhir](https://github.com/mehdifanai/blood-fhir) — HL7 FHIR R4 validator & HIPAA Safe Harbor de-identifier
- [blood-edf](https://github.com/mehdifanai/blood-edf) — EDF/EDF+/BDF binary codec & Welch PSD engine
- [blood-lsp](https://github.com/mehdifanai/blood-lsp) — Language Server Protocol framing & tooling
- [blood-policy](https://github.com/mehdifanai/blood-policy) — Pure-Blood policy evaluation engine
- [blood-agent-suite](https://github.com/mehdifanai/blood-agent-suite) — 6-package agent, capability, statechart & supply-chain suite
- [blood-dev-engines](https://github.com/mehdifanai/blood-dev-engines) — 6-package DAG layout, SARIF, ReDoS, PubGrub, WASM & doctor suite
- [blood-science-kit](https://github.com/mehdifanai/blood-science-kit) — 6-package cheminformatics, genomics, CDISC, citation & clinical-units suite
- **[blood-biosignals](https://github.com/mehdifanai/blood-biosignals)** — SDC, Biostatistics, BIDS, WFDB, XDF & C3D workspace suite

---

## License

MIT License &copy; 2026 Mehdi Fanai. See [LICENSE](LICENSE).
