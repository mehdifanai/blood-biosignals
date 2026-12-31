# Architecture (`blood-biosignals` v0.1.0)

`blood-biosignals` is a Blood `v0.0.28` multi-package workspace isolating six pure scientific-computing and clinical-informatics engines from all host I/O using Blood's manifest capability system (`caps: []`), linear types, and algebraic effects.

## 1. Workspace & Capability Matrix

| Member | Manifest | `caps` | Native C FFI | Role |
| --- | --- | --- | --- | --- |
| `blood_sdc` | `pkg/sdc/package.blood` | `[]` | None | Linear `EpsilonBudget`, `(0, k]` primary & complementary suppression, dominance/`p%`, leak auditor |
| `blood_biostat` | `pkg/biostat/package.blood` | `[]` | None | Fisher exact, CMH + RBG CI, Wilson/Clopper-Pearson, KM + Log-Rank, DL/REML meta, E-values |
| `blood_bids` | `pkg/bids/package.blood` | `[]` | None | `FsTreeCap` effect, entity grammar/order, sidecar inheritance, TSV cross-file integrity |
| `blood_wfdb` | `pkg/wfdb/package.blood` | `[]` | None | `.hea`/`.dat` (16/212/61)/`.atr` codecs, Pan-Tompkins-style QRS R-peak & HRV |
| `blood_xdf` | `pkg/xdf/package.blood` | `[]` | None | LSL XDF chunk parser (`int8..64`, `float32/64`, `string`), MAD piecewise linear despiker |
| `blood_c3d` | `pkg/c3d/package.blood` | `[]` | None | C3D IEEE LE/BE & DEC PDP-11 float codec, marker/analog decoding, gait/tremor kinematics |
| `blood_biosignals_wasm` | `wasm/package.blood` | `[]` | 6 `@export` C-ABI symbols only | Freestanding `wasm32-unknown-unknown` bridge (`0` host imports) |
| `biosignals_cli` | `examples/package.blood` | `[.Stdio, .Fs, .Env]` | None | Thin CLI wrapper (`std.os.args()` requires `.Env`; zero `std.os.Libc`) |

## 2. Key Language Guarantees

- **Linear Privacy Budgeting (`pkg/sdc`):** `pub linear struct EpsilonBudget` cannot be copied, reused, or silently dropped. Every transaction consumes the token via `budget_split`, `budget_spend`, or `budget_exhaust`, returning an explicit unconsumed token inside `.Rejected` if validation or budget checks fail.
- **Pure Effect Virtualization (`pkg/bids`):** `service FsTreeCap` abstracts directory listing and file reads with zero `std.sys.Fs` capability. `MemFsTree` runs identically inside unit tests, native CLI, and zero-import WASM.
- **Zero-Import Linear-Memory WASM ABI (`wasm/`):** Each exported entrypoint has signature `(input: [u8], mut out: [u8]) -> i32`, writing UTF-8 JSON into `out` and returning `-required_len` when `out` is too small so callers retry safely without truncation.
- **Pure-Blood Special Functions (`pkg/biostat/math_ext.blood`):** Implements Lanczos `lgamma`, Acklam+Newton `normal_inv`, Lentz continued-fraction `betainc`, series/continued-fraction `gammaincc`, and exact `chi2_sf` without external math libraries.

## 3. Verification Strategy

1. **`blood check --all-errors`** verifies types, ownership, linearity, and `caps: []` isolation across all 8 members.
2. **`blood lint`** enforces zero warnings/errors across the workspace.
3. **`blood test --release`** executes `41` unit + randomized `pkg/verify` property tests (zero-reconstruction SDC proof, Fisher symmetry & Wilson bounds, E-value monotonicity, large-scale & homogeneous meta-analysis, canonical BIDS rank ordering, null/NaN BIDS rejection, WFDB Format 212 round-trip, huge-count, baseline-overflow, `i64::MIN`/`i64::MAX` baseline, `adc_zero` fallback, malformed-baseline, & implausible-`fs` guards, XDF despiked timestamp monotonicity & overflow/cross-chunk guards, DEC F-float round-trip, and truncated/invalid-ratio C3D safety).
4. **`bench/verify_wasm.mjs`** asserts `0` WASM host imports, runs `39/39` checks across all 6 exports (buffer-resize retry, UTF-8 metadata, raw binary XDF/C3D/WFDB, Record-100 `adc_zero` baseline parity, and malformed/overflow/implausible-`fs` + synthetic-ECG bounds fail-closed paths), and reports raw/gzip/brotli sizes.
5. **`bench/peer_py.py`** cross-checks `blood_biostat` numerical outputs against independent pure-Python reference formulas (`0.0` error at 8–12 decimal places across Fisher, CMH/RBG, Wilson, Clopper-Pearson, KM/Log-Rank, REML, and E-values).
