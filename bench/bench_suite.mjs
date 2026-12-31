#!/usr/bin/env node
/**
 * Fair peer benchmark comparing Blood Native CLI (process-amortized or per-call),
 * Blood zero-import WASM (`blood_biosignals.wasm`), and pure Node.js V8 peers
 * across SDC suppression, Biostat Fisher exact, and WFDB Format-212 analysis.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const cliPath = path.resolve(process.argv[2] || ".blood-db/biosignals_cli.exe");
const wasmPath = path.resolve(process.argv[3] || ".blood-db/blood_biosignals.wasm");
const iters = Number(process.argv[4] || 1000);

const sdcPayload = JSON.stringify({
  table: [[12, 3, 25], [30, 18, 4], [15, 22, 19]],
  k: 5,
  epsilon: 1.0,
  spend_epsilon: 0.4,
  sensitivity: 1.0,
  seed: 42,
});
const fisherPayload = JSON.stringify({ op: "fisher", a: 12, b: 8, c: 5, d: 19 });
const metaPayload = JSON.stringify({
  op: "meta",
  studies: [
    { yi: 0.1, vi: 0.04 },
    { yi: 0.85, vi: 0.05 },
    { yi: 0.45, vi: 0.03 },
    { yi: 1.2, vi: 0.06 },
  ],
});
const wfdbPayload = JSON.stringify({ preset: "synth_ecg", fs: 250, duration_sec: 6, bpm: 72, format: 212 });

const wasmBytes = fs.readFileSync(wasmPath);
const mod = await WebAssembly.compile(wasmBytes);
const inst = await WebAssembly.instantiate(mod, {});
inst.exports.__wasm_call_ctors?.();
const { memory, blood_alloc, blood_free } = inst.exports;
const enc = new TextEncoder();

function benchWasm(fnName, payload, n) {
  const fn = inst.exports[fnName];
  const inBytes = enc.encode(payload);
  const inPtr = blood_alloc(inBytes.length, 16) >>> 0;
  let outCap = 16384;
  let outPtr = blood_alloc(outCap, 16) >>> 0;
  new Uint8Array(memory.buffer).set(inBytes, inPtr);
  // Warmup
  for (let i = 0; i < 40; i++) {
    const r = fn(inPtr, inBytes.length, outPtr, outCap);
    if (r < 0) throw new Error(`buffer too small: ${-r}`);
  }
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const r = fn(inPtr, inBytes.length, outPtr, outCap);
    if (r <= 0) throw new Error(`WASM call ${fnName} failed: ${r}`);
  }
  const ms = performance.now() - t0;
  blood_free(inPtr, inBytes.length);
  blood_free(outPtr, outCap);
  const us = (ms * 1000) / n;
  return { us, ops: Math.round(n / (ms / 1000)) };
}

// Node.js V8 peers (same math/algorithm)
function logFact(n) {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}
function nodeFisher(payload) {
  const { a, b, c, d } = JSON.parse(payload);
  const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2;
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1);
  const lpmf = (x) =>
    logFact(r1) + logFact(r2) + logFact(c1) + logFact(n - c1) -
    logFact(n) - logFact(x) - logFact(r1 - x) - logFact(c1 - x) - logFact(r2 - (c1 - x));
  const pObs = Math.exp(lpmf(a));
  let pTwo = 0;
  for (let x = lo; x <= hi; x++) {
    const px = Math.exp(lpmf(x));
    if (px <= pObs * (1 + 1e-12)) pTwo += px;
  }
  return JSON.stringify({ ok: true, pTwoSided: Math.min(1, pTwo) });
}
function nodeAudit(tbl, states, k) {
  const rows = tbl.length, cols = tbl[0].length;
  const lo = tbl.map((r, ri) => r.map((v, ci) => (states[ri][ci] ? 0 : v)));
  const rowRem = new Array(rows).fill(0), colRem = new Array(cols).fill(0);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (states[r][c]) { rowRem[r] += tbl[r][c]; colRem[c] += tbl[r][c]; }
  const hi = tbl.map((r, ri) => r.map((v, ci) => (states[ri][ci] ? Math.min(rowRem[ri], colRem[ci]) : v)));
  let changed = true, it = 0;
  while (changed && it++ < 64) {
    changed = false;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!states[r][c]) continue;
      let rlo = 0, rhi = 0, clo = 0, chi = 0;
      for (let cc = 0; cc < cols; cc++) if (cc !== c && states[r][cc]) { rlo += lo[r][cc]; rhi += hi[r][cc]; }
      for (let rr = 0; rr < rows; rr++) if (rr !== r && states[rr][c]) { clo += lo[rr][c]; chi += hi[rr][c]; }
      let nl = Math.max(lo[r][c], rowRem[r] - rhi, colRem[c] - chi);
      let nh = Math.min(hi[r][c], rowRem[r] - rlo, colRem[c] - clo);
      if (nl !== lo[r][c] || nh !== hi[r][c]) { lo[r][c] = nl; hi[r][c] = nh; changed = true; }
    }
  }
  const leaks = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!states[r][c]) continue;
    if (lo[r][c] === hi[r][c] || (lo[r][c] > 0 && hi[r][c] <= k)) leaks.push([r, c]);
  }
  return { clean: leaks.length === 0, leaks, lo, hi };
}
function nodeSdc(payload) {
  const req = JSON.parse(payload);
  const tbl = req.table, k = req.k, rows = tbl.length, cols = tbl[0].length;
  const states = tbl.map((r) => r.map((v) => (v > 0 && v <= k ? 1 : 0)));
  let audit = nodeAudit(tbl, states, k);
  let round = 0;
  const hasSing = () => {
    for (let r = 0; r < rows; r++) if (states[r].filter(Boolean).length === 1 && cols > 1) return true;
    for (let c = 0; c < cols; c++) { let n = 0; for (let r = 0; r < rows; r++) if (states[r][c]) n++; if (n === 1 && rows > 1) return true; }
    return false;
  };
  while ((!audit.clean || hasSing()) && round++ < rows * cols + 4) {
    const rs = new Array(rows).fill(0), cs = new Array(cols).fill(0);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (states[r][c]) { rs[r]++; cs[c]++; }
    const rl = new Array(rows).fill(false), cl = new Array(cols).fill(false);
    for (const [r, c] of audit.leaks) { rl[r] = true; cl[c] = true; }
    let br = -1, bc = -1, bs = Infinity;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (states[r][c]) continue;
      const rn = (rs[r] === 1 && cols > 1) || rl[r], cn = (cs[c] === 1 && rows > 1) || cl[c];
      if (!rn && !cn) continue;
      const sc = (rn && cn ? 0 : 1e9) + (tbl[r][c] === 0 ? 1e7 : 0) + tbl[r][c];
      if (sc < bs) { bs = sc; br = r; bc = c; }
    }
    if (br < 0) break;
    states[br][bc] = 2;
    audit = nodeAudit(tbl, states, k);
  }
  const total = tbl.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);
  const u = 0.371;
  const noise = -(req.sensitivity / req.spend_epsilon) * Math.sign(u - 0.5) * Math.log(1 - 2 * Math.abs(u - 0.5));
  return JSON.stringify({ ok: true, rows, cols, clean: audit.clean, noisyTotal: total + noise, states });
}
function benchNode(fn, payload, n) {
  for (let i = 0; i < 40; i++) fn(payload);
  const t0 = performance.now();
  for (let i = 0; i < n; i++) fn(payload);
  const ms = performance.now() - t0;
  return { us: (ms * 1000) / n, ops: Math.round(n / (ms / 1000)) };
}
function benchCliCold(subcmd, payload, runs = 15) {
  // Warmup
  spawnSync(cliPath, [subcmd], { input: payload, encoding: "utf8" });
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    const res = spawnSync(cliPath, [subcmd], { input: payload, encoding: "utf8" });
    const dt = performance.now() - t0;
    if (res.status !== 0) throw new Error(`CLI ${subcmd} failed: ${res.stderr}`);
    times.push(dt);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)];
}

const results = {
  iters,
  wasm: {
    sdc_suppress: benchWasm("sdc_suppress", sdcPayload, iters),
    biostat_fisher: benchWasm("biostat_compute", fisherPayload, iters),
    biostat_meta_reml: benchWasm("biostat_compute", metaPayload, Math.max(200, Math.floor(iters / 4))),
    wfdb_synth_212_hrv: benchWasm("wfdb_analyze", wfdbPayload, Math.max(100, Math.floor(iters / 5))),
  },
  node_v8: {
    sdc_full: benchNode(nodeSdc, sdcPayload, iters),
    biostat_fisher: benchNode(nodeFisher, fisherPayload, iters),
  },
  cli_cold_start_ms: {
    sdc: benchCliCold("sdc", sdcPayload),
    biostat_fisher: benchCliCold("biostat", fisherPayload),
    wfdb_synth_212_hrv: benchCliCold("wfdb", wfdbPayload),
  },
};

console.log(JSON.stringify(results, null, 2));
