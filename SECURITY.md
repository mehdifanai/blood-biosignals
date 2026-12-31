# Security Policy

## Scope & Execution Boundary

`blood-biosignals` comprises six pure-Blood (`v0.0.28`) library packages declaring **`caps: []`** (zero host filesystem, network, process, environment, clock, random, or stdio capabilities) and a freestanding `wasm32-unknown-unknown` build (`blood_biosignals_wasm`) exposing six `@export` C-ABI symbols with **`0` host imports** and **zero native C FFI**.

No package in this workspace calls `std.os.Libc`, `std.os.print`, `std.os.eprint`, or `std.os.exit`.

## Pre-Alpha & Research-Only Disclaimer

- Built on **pre-alpha Blood `v0.0.28`**, where language syntax and compiler internals are subject to breaking changes before `1.0`.
- All calculations (SDC small-cell suppression, clinical biostatistics, BIDS validation, WFDB QRS/HRV analysis, XDF clock synchronization, and C3D gait/tremor kinematics) are **research-only and non-diagnostic**. They are not medical devices and not a substitute for institutional biostatistical, HIPAA, or legal review.
- Every fixture, preset, benchmark, and test in this repository uses **100% synthetic data** (zero PHI/DUA data).
- **`blood_sdc` Differential Privacy PRNG:** Laplace noise in `blood_sdc` uses a deterministic, **non-CSPRNG SplitMix64** generator (`deterministic_uniform`) so the package remains zero-capability (`caps: []`) for reproducible testing and demos. It **must be paired with a CSPRNG layer** for production differential privacy.

## Supported Versions

| Version | Supported |
| --- | --- |
| `0.1.x` | Yes |

## Reporting a Vulnerability or Disclosure Leak

Please do **not** open a public GitHub issue for security vulnerabilities, parser crashes, or statistical disclosure-leak bugs. Report privately via **GitHub Security Advisories** (`https://github.com/mehdifanai/blood-biosignals/security/advisories/new`) using **100% synthetic reproduction payloads** only.
