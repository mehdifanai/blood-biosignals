# Changelog

## v0.1.0 — Initial Multi-Package Release

Initial Blood `v0.0.28` `workspace.blood` suite shipping six pure-Blood `caps: []` packages, a zero-import 6-export WebAssembly module, and a thin native CLI wrapper:

- **`pkg/sdc` (`blood_sdc`)**: Linear single-use `EpsilonBudget` (`budget_new`, `budget_split`, `budget_spend`, `budget_exhaust`), primary `(0, k]` suppression, secondary complementary suppression, `(n, k)`-dominance & `p%`-rule checks, fixed-point algebraic back-calculation leak auditor, and 120-trial `pkg/verify` zero-reconstruction proof.
- **`pkg/biostat` (`blood_biostat`)**: Exact 2x2 Fisher test, Cochran-Mantel-Haenszel stratified OR & Robins-Breslow-Greenland CI, Wilson score & exact Clopper-Pearson binomial CIs, Kaplan-Meier survival curve with Greenwood SE & Mantel-Cox Log-Rank test, Fixed-Effect / DerSimonian-Laird / REML random-effects meta-analysis (`Q`, `I^2`, `tau^2`), and VanderWeele E-values (cross-checked to `0.0` delta against pure-Python reference math).
- **`pkg/bids` (`blood_bids`)**: BIDS validator over pure `FsTreeCap` algebraic effect (`MemFsTree` layer), `dataset_description.json`, canonical entity grammar & ordering across MRI/EEG/iEEG/MEG/Motion, hierarchical JSON sidecar inheritance resolution, and cross-file TSV referential integrity (`participants.tsv`, `events.tsv`, `channels.tsv`, `electrodes.tsv`).
- **`pkg/wfdb` (`blood_wfdb`)**: PhysioNet `.hea` parser, `.dat` Format 16 (LE), Format 212 (packed 12-bit), and Format 61 (BE) codecs, MIT `.atr` annotation bitstream decoder (`SKIP` middle-endian + `AUX`), Pan-Tompkins-style QRS R-peak detector, and time-domain HRV (`mean HR`, `SDNN`, `RMSSD`, `pNN50`).
- **`pkg/xdf` (`blood_xdf`)**: LSL XDF binary chunk parser (`XDF:` magic, variable-length sizes, `FileHeader`, `StreamHeader`, `Samples` across `int8/16/32/64`, `float32/64`, `string`, `ClockOffset`, `Boundary`, `StreamFooter`) and deterministic MAD-filtered piecewise linear clock-offset jitter despiker.
- **`pkg/c3d` (`blood_c3d`)**: C3D binary motion-capture codec (IEEE LE/BE & DEC PDP-11/VAX F-float conversion, parameter sections, 3D marker trajectories, analog force-plate channels), synthetic encoder, and stride/cadence/tremor-peak kinematic metrics.
- **`wasm/` (`blood_biosignals_wasm`)**: Zero-import freestanding WASM C-ABI (`313.6 KiB` raw / `144.8 KiB` gzip / `119.8 KiB` brotli) exporting `sdc_suppress`, `biostat_compute`, `bids_validate`, `wfdb_analyze`, `xdf_inspect`, and `c3d_analyze`.
- **`examples/` (`biosignals_cli`)**: Pure-Blood CLI (`caps: [.Stdio, .Fs, .Env]`, zero `std.os.Libc`) supporting all six subcommands.
