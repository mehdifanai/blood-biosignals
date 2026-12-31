# Contributing to `blood-biosignals`

Thank you for contributing to `blood-biosignals`.

## Strict Zero-PHI & Synthetic-Only Policy

Every test fixture, example, benchmark, issue, and pull request **must use 100% synthetic data**. Never commit or paste real patient records, clinical files, or DUA-restricted datasets.

## Workspace Invariants

1. **Zero host capabilities on libraries & WASM (`caps: []`):** Every `pkg/*/package.blood` and `wasm/package.blood` must keep `caps: []` with zero native C FFI (`allow_ffi` prohibited).
2. **Zero `std.os.Libc`:** Never use `std.os.Libc`, `std.os.print`, `std.os.eprint`, or `std.os.exit` anywhere, including `examples/`.
3. **No committed binaries:** Do not commit `*.wasm`, `.blood-db/`, `_site/`, or compiled executables. CI and Pages rebuild `.wasm` freshly from source.
4. **Green verification gate:** Before opening a PR, run:

```bash
blood check --all-errors
blood lint
blood test --release
blood build blood_biosignals_wasm --opt z --lto full --target wasm32-unknown-unknown --emit cdylib -o .blood-db/blood_biosignals.wasm
node bench/verify_wasm.mjs .blood-db/blood_biosignals.wasm
```

## Pull Request Workflow

Branch from `main`, include unit or `pkg/verify` property tests covering your change, and open a PR targeting `main` with exact verification output.
