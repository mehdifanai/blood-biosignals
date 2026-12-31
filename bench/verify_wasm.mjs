#!/usr/bin/env node
/**
 * Verifies the zero-import WASM module (`blood_biosignals.wasm`) exports all 6
 * C-ABI entrypoints (`sdc_suppress`, `biostat_compute`, `bids_validate`,
 * `wfdb_analyze`, `xdf_inspect`, `c3d_analyze`), passes valid / error / UTF-8 /
 * buffer-resize checks, and prints raw / gzip / brotli sizes.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const wasmPath = path.resolve(process.argv[2] || ".blood-db/blood_biosignals.wasm");
const bytes = fs.readFileSync(wasmPath);
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
if (imports.length !== 0) {
  throw new Error(`Expected 0 WASM host imports, got ${imports.length}: ${JSON.stringify(imports)}`);
}

const inst = await WebAssembly.instantiate(mod, {});
inst.exports.__wasm_call_ctors?.();
const { memory, blood_alloc, blood_free } = inst.exports;
const requiredExports = [
  "sdc_suppress",
  "biostat_compute",
  "bids_validate",
  "wfdb_analyze",
  "xdf_inspect",
  "c3d_analyze",
];
for (const name of requiredExports) {
  if (typeof inst.exports[name] !== "function") {
    throw new Error(`Missing required WASM export: ${name}`);
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function callJson(fnName, payload, initialOutCap = 4096) {
  const fn = inst.exports[fnName];
  const inBytes = payload instanceof Uint8Array
    ? payload
    : enc.encode(typeof payload === "string" ? payload : JSON.stringify(payload));
  const inPtr = blood_alloc(inBytes.length || 1, 16) >>> 0;
  let outCap = initialOutCap;
  let outPtr = blood_alloc(outCap, 16) >>> 0;
  new Uint8Array(memory.buffer).set(inBytes, inPtr);
  let n = fn(inPtr, inBytes.length, outPtr, outCap);
  let resized = false;
  if (n < 0) {
    resized = true;
    blood_free(outPtr, outCap);
    outCap = -n + 64;
    outPtr = blood_alloc(outCap, 16) >>> 0;
    n = fn(inPtr, inBytes.length, outPtr, outCap);
  }
  const text = n > 0 ? dec.decode(new Uint8Array(memory.buffer, outPtr, n)) : "";
  blood_free(inPtr, inBytes.length || 1);
  blood_free(outPtr, outCap);
  return { data: JSON.parse(text), bytes: n, resized };
}

// 1. SDC checks (valid + buffer-resize + audit-only leak + malformed)
const sdcRes = callJson(
  "sdc_suppress",
  {
    table: [[12, 3, 25], [30, 18, 4], [15, 22, 19]],
    k: 5,
    epsilon: 1.0,
    spend_epsilon: 0.4,
    sensitivity: 1.0,
    seed: 42,
    contributors: [85, 10, 5],
    dominance_n: 1,
    dominance_pct: 80,
    p_rule: 20,
  },
  16 // force negative-length buffer resize path!
);
const sdcLeak = callJson("sdc_suppress", {
  table: [[3, 20], [18, 25]],
  k: 5,
  audit_only: true,
  suppressed_mask: [[true, false], [false, false]],
});
const sdcBad = callJson("sdc_suppress", "{bad-json");

// 2. Biostat checks
const bioFisher = callJson("biostat_compute", { op: "fisher", a: 3, b: 1, c: 1, d: 3 });
const bioCmh = callJson("biostat_compute", {
  op: "cmh",
  strata: [
    { a: 10, b: 12, c: 4, d: 18 },
    { a: 15, b: 8, c: 6, d: 16 },
  ],
  alpha: 0.05,
});
const bioBin = callJson("biostat_compute", { op: "binomial", k: 8, n: 20, alpha: 0.05 });
const bioSurv = callJson("biostat_compute", {
  op: "survival",
  group0: [
    { time: 2, event: true },
    { time: 4, event: true },
    { time: 6, event: false },
    { time: 8, event: true },
    { time: 10, event: true },
  ],
  group1: [
    { time: 1, event: true },
    { time: 2, event: true },
    { time: 3, event: true },
    { time: 4, event: true },
    { time: 5, event: false },
  ],
});
const bioMeta = callJson("biostat_compute", {
  op: "meta",
  studies: [
    { yi: 0.1, vi: 0.04 },
    { yi: 0.85, vi: 0.05 },
    { yi: 0.45, vi: 0.03 },
    { yi: 1.2, vi: 0.06 },
  ],
});
const bioEval = callJson("biostat_compute", { op: "evalue", estimate: 2.0, ci_bound: 1.5 });
const bioBad = callJson("biostat_compute", { op: "nope" });

// 3. BIDS checks (incl. UTF-8 subject/task metadata in JSON)
const bidsOk = callJson("bids_validate", {
  files: {
    "dataset_description.json": JSON.stringify({ Name: "Synthetic Étude EEG", BIDSVersion: "1.9.0", DatasetType: "raw" }),
    "participants.tsv": "participant_id\tage_group\nsub-01\t60-69\n",
    "task-rest_eeg.json": JSON.stringify({ TaskName: "rest", SamplingFrequency: 256, PowerLineFrequency: 60 }),
    "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_eeg.json": JSON.stringify({ SamplingFrequency: 512, EEGReference: "Cz" }),
    "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_eeg.edf": "",
    "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_events.tsv": "onset\tduration\ttrial_type\n0.0\t2.0\trest\n",
    "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_channels.tsv": "name\ttype\tunits\nC3\tEEG\tuV\n",
    "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_electrodes.tsv": "name\tx\ty\tz\nC3\t-0.05\t0.0\t0.07\n",
  },
});
const bidsBad = callJson("bids_validate", {
  files: {
    "dataset_description.json": JSON.stringify({ Name: "Bad", BIDSVersion: "1.9.0" }),
    "sub-01/ses-01/func/sub-01_task-motor_ses-01_bold.nii.gz": "",
  },
});

// 4. WFDB checks (Format 212 synthetic ECG + error path)
const wfdbOk = callJson("wfdb_analyze", { preset: "synth_ecg", fs: 250, duration_sec: 10, bpm: 72, format: 212 });
const wfdbBad = callJson("wfdb_analyze", { hea: "bad", dat_b64: "!!!" });

// 5. XDF checks (synthetic LSL + clock spike + bad magic raw binary)
const xdfOk = callJson("xdf_inspect", { preset: "synth_lsl", inject_spike: true });
const xdfBad = callJson("xdf_inspect", new Uint8Array([0x00, 0x01, 0x02, 0x03]));

// 6. C3D checks (IEEE LE + DEC PDP-11 float + truncated error)
const c3dIeee = callJson("c3d_analyze", { preset: "synth_gait", frame_rate: 60, duration_sec: 4, cadence_spm: 112, tremor_hz: 5.0, dec_float: false });
const c3dDec = callJson("c3d_analyze", { preset: "synth_gait", frame_rate: 60, duration_sec: 4, cadence_spm: 108, tremor_hz: 6.0, dec_float: true });
const c3dBad = callJson("c3d_analyze", new Uint8Array(64));

// 7. Binary & fail-closed regression checks (malicious lengths, bad JSON types, raw XDF/C3D/WFDB)
const sdcNegK = callJson("sdc_suppress", { table: [[3, 20], [18, 25]], k: -1 });
const sdcBadSpend = callJson("sdc_suppress", { table: [[10, 20], [30, 40]], k: 5, epsilon: 1.0, spend_epsilon: "bad" });
const bioBadK = callJson("biostat_compute", { op: "binomial", k: "oops", n: 10 });
const bioBigMeta = callJson("biostat_compute", { op: "meta", studies: [{ yi: 0, vi: 1 }, { yi: 100, vi: 1 }] });
const bidsNull = callJson("bids_validate", { files: { "dataset_description.json": "null", "sub-01/eeg/sub-01_task-r_events.tsv": "onset\tduration\n0\tNaN\n" } });
const wfdbHuge = callJson("wfdb_analyze", { hea: "h 1 250 18446744073709551615\nh.dat 212 400/mV\n", dat_b64: "AAAA" });
const wfdbBaseOvf = callJson("wfdb_analyze", { hea: "ovf 1 250 1\novf.dat 16 400(99999999999999999999)/mV\n", dat_b64: "AAAA" });
const wfdbBaseMin = callJson("wfdb_analyze", { hea: "min 1 250 1\nmin.dat 16 400(-9223372036854775808)/mV\n", dat_b64: "AAAA" });
const wfdbBaseMalformed = callJson("wfdb_analyze", { hea: "bad 1 250 40\nbad.dat 212 200(abc)/mV 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbBaseUnclosed = callJson("wfdb_analyze", { hea: "bad 1 250 40\nbad.dat 212 200(1024 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbBaseStrayRparen = callJson("wfdb_analyze", { hea: "bad 1 250 40\nbad.dat 212 200)/mV 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbBaseStrayRparenNum = callJson("wfdb_analyze", { hea: "bad 1 250 40\nbad.dat 212 200)1024/mV 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbFs1e21 = callJson("wfdb_analyze", { hea: "fs 1 1e21 40\nfs.dat 212 200 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbFs1e100 = callJson("wfdb_analyze", { hea: "fs 1 1e100 40\nfs.dat 212 200 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbFsOverMax = callJson("wfdb_analyze", { hea: "fs 1 1000000.1 40\nfs.dat 212 200 11 1024\n", dat_b64: "40MAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAyDScAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQAAEQA" });
const wfdbSynthFs1e21 = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":1e21,"duration_sec":2}');
const wfdbSynthFsU64Max = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":18446744073709551615,"duration_sec":2}');
const wfdbSynthFs10M = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":10000000,"duration_sec":2}');
const wfdbSynthDurU64Max = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":250,"duration_sec":18446744073709551615}');
const wfdbSynthFsFrac = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":250.5,"duration_sec":2}');
const wfdbSynthTooMany = callJson("wfdb_analyze", '{"preset":"synth_ecg","fs":500000,"duration_sec":1000}');
const wfdbR100B64 = (() => {
  const s = Array(40).fill(1024);
  s[0] = 995; s[20] = 1224; s[21] = 924;
  const b = [];
  for (let p = 0; p < s.length; p += 2) {
    const s0 = s[p] & 0x0fff;
    const s1 = s[p + 1] & 0x0fff;
    b.push(s0 & 0xff, ((s0 >> 8) & 0x0f) | (((s1 >> 8) & 0x0f) << 4), s1 & 0xff);
  }
  return Buffer.from(b).toString("base64");
})();
const wfdbR100Implicit = callJson("wfdb_analyze", { hea: "100 1 360 40\n100.dat 212 200 11 1024 995 -22131 0 MLII\n", dat_b64: wfdbR100B64 });
const wfdbR100Explicit = callJson("wfdb_analyze", { hea: "100 1 360 40\n100.dat 212 200(1024)/mV 11 1024 995 -22131 0 MLII\n", dat_b64: wfdbR100B64 });
const wfdbR100ZeroOverride = callJson("wfdb_analyze", { hea: "100 1 360 40\n100.dat 212 200(0)/mV 11 1024 995 -22131 0 MLII\n", dat_b64: wfdbR100B64 });
const xdfEvilLen = callJson("xdf_inspect", new Uint8Array([0x58, 0x44, 0x46, 0x3a, 8, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 1, 0]));
const xdfEvilTag2 = callJson("xdf_inspect", new Uint8Array([0x58, 0x44, 0x46, 0x3a, 1, 4, 2, 0, 1, 0, 1, 2, 5, 0]));
const xdfEvilStrLen = callJson("xdf_inspect", (() => {
  const sh = Buffer.concat([Buffer.from([2, 0, 0, 0]), Buffer.from("<info><name>S</name><type>M</type><channel_count>1</channel_count><nominal_srate>0</nominal_srate><channel_format>string</channel_format></info>")]);
  const c2 = Buffer.concat([Buffer.from([1, sh.length + 2, 2, 0]), sh]);
  const sc = Buffer.from([2, 0, 0, 0, 1, 1, 0, 8, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]);
  const c3 = Buffer.concat([Buffer.from([1, sc.length + 2, 3, 0]), sc]);
  return new Uint8Array(Buffer.concat([Buffer.from("XDF:"), c2, c3]));
})());
const xdfRawAll = (() => {
  const mkChunk = (tag, payload) => {
    const clen = payload.length + 2;
    const h = clen <= 255 ? Buffer.from([1, clen]) : Buffer.from([4, 0, 0, 0, 0]);
    if (clen > 255) h.writeUInt32LE(clen, 1);
    const t = Buffer.alloc(2); t.writeUInt16LE(tag, 0);
    return Buffer.concat([h, t, payload]);
  };
  const parts = [Buffer.from("XDF:"), mkChunk(1, Buffer.from('<info version="1.0"/>'))];
  const fmts = [
    ["int8", 1, (b, v) => b.writeInt8(v)],
    ["int16", 2, (b, v) => b.writeInt16LE(v)],
    ["int32", 4, (b, v) => b.writeInt32LE(v)],
    ["int64", 8, (b, v) => b.writeBigInt64LE(BigInt(v))],
    ["double64", 8, (b, v) => b.writeDoubleLE(v)],
  ];
  fmts.forEach(([fmt, sz, wr], idx) => {
    const sid = idx + 1;
    const sh = Buffer.alloc(4); sh.writeUInt32LE(sid, 0);
    parts.push(mkChunk(2, Buffer.concat([sh, Buffer.from(`<info><name>S_${fmt}</name><type>T</type><channel_count>1</channel_count><nominal_srate>100</nominal_srate><channel_format>${fmt}</channel_format></info>`)])));
    const sb = Buffer.alloc(4 + 2 + (1 + 8 + sz) + (1 + sz));
    sb.writeUInt32LE(sid, 0); sb[4] = 1; sb[5] = 2;
    let p = 6; sb[p++] = 8; sb.writeDoubleLE(10.0, p); p += 8; wr(sb.subarray(p, p + sz), 42); p += sz;
    sb[p++] = 0; wr(sb.subarray(p, p + sz), 43);
    parts.push(mkChunk(3, sb));
  });
  return new Uint8Array(Buffer.concat(parts));
})();
const xdfRawOk = callJson("xdf_inspect", xdfRawAll);
const xdfB64Ok = callJson("xdf_inspect", { xdf_b64: Buffer.from(xdfRawAll).toString("base64") });
const c3dBadFps = callJson("c3d_analyze", { preset: "synth_gait", frame_rate: -10 });
const c3dHugeDur = callJson("c3d_analyze", { preset: "synth_gait", frame_rate: 100, duration_sec: 10000 });
const c3dRawInt = (() => {
  const b = Buffer.alloc(1024 + 20 * 12, 0);
  b[0] = 2; b[1] = 0x50;
  b.writeUInt16LE(1, 2); b.writeUInt16LE(2, 4); b.writeUInt16LE(1, 6); b.writeUInt16LE(20, 8);
  b.writeFloatLE(0.5, 12); b.writeUInt16LE(3, 16); b.writeUInt16LE(2, 18); b.writeFloatLE(60, 20);
  b[512] = 1; b[513] = 80; b[514] = 1; b[515] = 84;
  b.writeInt16LE(500, 1024 + 8);
  return new Uint8Array(b);
})();
const c3dIntOk = callJson("c3d_analyze", c3dRawInt);
const c3dB64Ok = callJson("c3d_analyze", { c3d_b64: Buffer.from(c3dRawInt).toString("base64") });
const c3dMipsOk = callJson("c3d_analyze", (() => {
  const b = Buffer.alloc(1024 + 20 * 16, 0);
  b[0] = 2; b[1] = 0x50;
  b.writeUInt16BE(1, 2); b.writeUInt16BE(0, 4); b.writeUInt16BE(1, 6); b.writeUInt16BE(20, 8);
  b.writeFloatBE(-1, 12); b.writeUInt16BE(3, 16); b.writeUInt16BE(0, 18); b.writeFloatBE(50, 20);
  b[512] = 1; b[513] = 80; b[514] = 1; b[515] = 86;
  for (let f = 0; f < 20; f++) b.writeFloatBE(100 + 15 * Math.sin(2 * Math.PI * 5 * f / 50), 1024 + f * 16 + 8);
  return new Uint8Array(b);
})());
const wfdbMulti212 = (() => {
  const all = [];
  for (let i = 0; i < 60; i++) {
    all.push(i % 20 === 5 ? 800 : 0);
    all.push(i % 20 === 8 ? 600 : -5);
  }
  const b = [];
  for (let p = 0; p < all.length; p += 2) {
    const s0 = all[p] & 0x0fff;
    const s1 = all[p + 1] & 0x0fff;
    b.push(s0 & 0xff, ((s0 >> 8) & 0x0f) | (((s1 >> 8) & 0x0f) << 4), s1 & 0xff);
  }
  return callJson("wfdb_analyze", {
    hea: "multi 2 100 60\nmulti.dat 212 400(0)/mV 12 0 0 0 0 CH0\nmulti.dat 212 400(0)/mV 12 0 0 0 0 CH1\n",
    dat_b64: Buffer.from(b).toString("base64"),
    atr_b64: Buffer.from([10, 4, 0, 0]).toString("base64"),
    channel: 1,
  });
})();

const checks = [
  ["zero_wasm_imports", imports.length === 0],
  ["sdc_buffer_resize_triggered", sdcRes.resized === true && sdcRes.data.ok === true],
  ["sdc_audit_clean_and_dp_spent", sdcRes.data.auditClean === true && sdcRes.data.dpBudget?.accepted === true && sdcRes.data.concentration?.dominanceSensitive === true],
  ["sdc_audit_only_catches_exact_leak", sdcLeak.data.ok === true && sdcLeak.data.auditClean === false && sdcLeak.data.leaks?.[0]?.exact === true],
  ["sdc_malformed_fails_closed", sdcBad.data.ok === false],
  ["sdc_negative_k_fails_closed", sdcNegK.data.ok === false],
  ["sdc_bad_spend_eps_rejected", sdcBadSpend.data.dpBudget?.accepted === false],
  ["biostat_fisher_tea_exact", bioFisher.data.ok === true && Math.abs(bioFisher.data.pTwoSided - 34 / 70) < 1e-8],
  ["biostat_cmh_valid_ci", bioCmh.data.ok === true && bioCmh.data.ciLower < bioCmh.data.oddsRatio && bioCmh.data.oddsRatio < bioCmh.data.ciUpper],
  ["biostat_binomial_wilson_and_cp", bioBin.data.ok === true && bioBin.data.clopperPearsonLower < bioBin.data.wilsonLower && bioBin.data.wilsonUpper < bioBin.data.clopperPearsonUpper],
  ["biostat_binomial_bad_k_rejected", bioBadK.data.ok === false],
  ["biostat_survival_km_and_logrank", bioSurv.data.ok === true && bioSurv.data.group0?.medianSurvival === 8 && bioSurv.data.logRank?.chi2 > 0],
  ["biostat_meta_dl_and_reml_positive_tau2", bioMeta.data.ok === true && bioMeta.data.dlTau2 > 0 && bioMeta.data.remlTau2 > 0],
  ["biostat_meta_large_scale_uncapped", bioBigMeta.data.ok === true && Math.abs(bioBigMeta.data.dlTau2 - 4999) < 1e-4 && bioBigMeta.data.remlTau2 > 1500],
  ["biostat_evalue_exact", bioEval.data.ok === true && Math.abs(bioEval.data.eValuePoint - (2 + Math.sqrt(2))) < 1e-8],
  ["biostat_bad_op_fails_closed", bioBad.data.ok === false],
  ["bids_valid_utf8_and_sidecar_override", bidsOk.data.ok === true && bidsOk.data.valid === true && bidsOk.data.inheritedSidecar.some((f) => f.key === "SamplingFrequency" && f.value === "512")],
  ["bids_invalid_entity_order_caught", bidsBad.data.ok === true && bidsBad.data.valid === false && bidsBad.data.issues.some((i) => i.code === "ENTITY_ORDER_INVALID")],
  ["bids_null_desc_and_nan_events_caught", bidsNull.data.ok === true && bidsNull.data.valid === false && bidsNull.data.issues.some((i) => i.code === "JSON_INVALID") && bidsNull.data.issues.some((i) => i.code === "EVENTS_NON_NUMERIC")],
  ["wfdb_synth_ecg_format212_hrv", wfdbOk.data.ok === true && wfdbOk.data.format === 212 && wfdbOk.data.meanHrBpm > 62 && wfdbOk.data.meanHrBpm < 82 && wfdbOk.data.previewMv.length > 50],
  ["wfdb_multich_212_and_atr", wfdbMulti212.data.ok === true && wfdbMulti212.data.numSignals === 2 && wfdbMulti212.data.annotations?.[0]?.symbol === "N"],
  ["wfdb_huge_num_samples_no_trap", wfdbHuge.data.ok === false],
  ["wfdb_baseline_overflow_and_i64_min_no_trap", wfdbBaseOvf.data.ok === false && /baseline overflow/i.test(wfdbBaseOvf.data.error || "") && wfdbBaseMin.data.ok === false && /at least 32 samples/i.test(wfdbBaseMin.data.error || "")],
  ["wfdb_record100_adc_zero_matches_explicit_baseline", wfdbR100Implicit.data.ok === true && wfdbR100Explicit.data.ok === true && JSON.stringify(wfdbR100Implicit.data.previewMv) === JSON.stringify(wfdbR100Explicit.data.previewMv) && Math.abs(wfdbR100Implicit.data.previewMv[0] - (-0.145)) < 1e-12 && Math.abs(wfdbR100Implicit.data.previewMv[20] - 1.0) < 1e-12 && wfdbR100ZeroOverride.data.ok === true && Math.abs(wfdbR100ZeroOverride.data.previewMv[0] - 4.975) < 1e-12],
  ["wfdb_malformed_baseline_fails_closed", wfdbBaseMalformed.data.ok === false && /invalid baseline/i.test(wfdbBaseMalformed.data.error || "") && wfdbBaseUnclosed.data.ok === false && /unclosed baseline/i.test(wfdbBaseUnclosed.data.error || "") && wfdbBaseStrayRparen.data.ok === false && /invalid baseline/i.test(wfdbBaseStrayRparen.data.error || "") && wfdbBaseStrayRparenNum.data.ok === false && /invalid baseline/i.test(wfdbBaseStrayRparenNum.data.error || "")],
  ["wfdb_implausible_fs_no_trap", wfdbFs1e21.data.ok === false && /sampling frequency/i.test(wfdbFs1e21.data.error || "") && wfdbFs1e100.data.ok === false && /sampling frequency/i.test(wfdbFs1e100.data.error || "") && wfdbFsOverMax.data.ok === false && /sampling frequency/i.test(wfdbFsOverMax.data.error || "")],
  ["wfdb_synth_ecg_bad_fs_or_dur_no_trap", wfdbSynthFs1e21.data.ok === false && wfdbSynthFsU64Max.data.ok === false && wfdbSynthFs10M.data.ok === false && wfdbSynthDurU64Max.data.ok === false && wfdbSynthFsFrac.data.ok === false && wfdbSynthTooMany.data.ok === false],
  ["wfdb_bad_input_fails_closed", wfdbBad.data.ok === false],
  ["xdf_synth_lsl_despiked_monotonic", xdfOk.data.ok === true && xdfOk.data.streams?.length === 2 && xdfOk.data.streams[0].clockOutliersRemoved === 1 && xdfOk.data.streams[0].monotonicAfterSync === true],
  ["xdf_raw_all_numeric_and_b64", xdfRawOk.data.ok === true && xdfRawOk.data.streams.length === 5 && xdfB64Ok.data.ok === true && xdfRawOk.data.streams.every((s) => s.sampleCount === 2 && Math.abs(s.lastTimestamp - 10.01) < 1e-9)],
  ["xdf_varlen_u64max_no_trap", xdfEvilLen.data.ok === false],
  ["xdf_tag2_cross_chunk_no_trap", xdfEvilTag2.data.ok === false],
  ["xdf_str_slen_u64max_no_trap", xdfEvilStrLen.data.ok === false],
  ["xdf_bad_magic_fails_closed", xdfBad.data.ok === false],
  ["c3d_ieee_le_labels_and_tremor", c3dIeee.data.ok === true && c3dIeee.data.markerLabels[0] === "RHEE" && c3dIeee.data.kinematics.tremorPeakHz > 4.5 && c3dIeee.data.kinematics.tremorPeakHz < 5.5],
  ["c3d_dec_pdp11_tremor", c3dDec.data.ok === true && c3dDec.data.processor === "dec_pdp11" && c3dDec.data.kinematics.tremorPeakHz > 5.4 && c3dDec.data.kinematics.tremorPeakHz < 6.6],
  ["c3d_raw_int_b64_and_mips_be", c3dIntOk.data.ok === true && c3dIntOk.data.floatMode === false && c3dB64Ok.data.ok === true && c3dMipsOk.data.ok === true && c3dMipsOk.data.processor === "mips_ieee_be"],
  ["c3d_bad_synth_params_rejected", c3dBadFps.data.ok === false && c3dHugeDur.data.ok === false],
  ["c3d_truncated_fails_closed", c3dBad.data.ok === false],
];

const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failed.length > 0) {
  console.error(`[FAIL] WASM verification failed (${failed.length}): ${failed.join(", ")}`);
  console.error({ sdcRes, sdcLeak, bioFisher, bioCmh, bioBin, bioSurv, bioMeta, bioEval, bidsOk, bidsBad, wfdbOk, xdfOk, c3dIeee, c3dDec });
  process.exit(1);
}

const gz = zlib.gzipSync(bytes, { level: 9 }).length;
const br = zlib.brotliCompressSync(bytes).length;
console.log(
  `[PASS] verify_wasm: ${checks.length}/${checks.length} checks passed | imports=0 | exports=${requiredExports.length} | raw=${bytes.length} B (${(bytes.length / 1024).toFixed(1)} KiB) | gzip=${gz} B (${(gz / 1024).toFixed(1)} KiB) | brotli=${br} B (${(br / 1024).toFixed(1)} KiB)`
);
