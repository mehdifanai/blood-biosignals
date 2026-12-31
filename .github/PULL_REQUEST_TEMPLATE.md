## Summary
Briefly describe the package, codec, validator, WASM, or documentation change.

## Verification
- [ ] `blood check --all-errors` passes locally (note `blood --version`)
- [ ] `blood lint` reports zero findings
- [ ] `blood test --release` passes (including `pkg/verify` property proofs)
- [ ] Rebuilt `.blood-db/blood_biosignals.wasm` and ran `node bench/verify_wasm.mjs .blood-db/blood_biosignals.wasm` (if WASM exports changed)
- [ ] Confirmed 100% synthetic test fixtures (ZERO PHI/DUA data)
- [ ] Checked `docs/` in desktop (`1440x900`) and mobile (`390x844`) Light/Dark modes (if UI changed)
