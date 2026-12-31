"use strict";

const TABS = {
  sdc: {
    fn: "sdc_suppress",
    vizTitle: "Suppressed Matrix & Leak Bounds",
    presets: [
      {
        id: "sdc_clean",
        label: "3x3 Auto-Suppress + DP",
        payload: {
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
      },
      {
        id: "sdc_leak",
        label: "Audit Singleton Leak",
        payload: {
          table: [[3, 20], [18, 25]],
          k: 5,
          audit_only: true,
          suppressed_mask: [[true, false], [false, false]],
        },
      },
      {
        id: "sdc_overspend",
        label: "DP Overspend Reject",
        payload: {
          table: [[10, 2, 14], [16, 11, 20], [19, 15, 12]],
          k: 5,
          epsilon: 0.5,
          spend_epsilon: 0.9,
          sensitivity: 1.0,
          seed: 7,
        },
      },
    ],
  },
  biostat: {
    fn: "biostat_compute",
    vizTitle: "Clinical Inference & Plot",
    presets: [
      {
        id: "bio_survival",
        label: "KM + Log-Rank",
        payload: {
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
        },
      },
      {
        id: "bio_meta",
        label: "Meta (DL + REML)",
        payload: {
          op: "meta",
          studies: [
            { yi: 0.1, vi: 0.04 },
            { yi: 0.85, vi: 0.05 },
            { yi: 0.45, vi: 0.03 },
            { yi: 1.2, vi: 0.06 },
          ],
        },
      },
      {
        id: "bio_fisher",
        label: "Fisher Exact",
        payload: { op: "fisher", a: 12, b: 8, c: 5, d: 19 },
      },
      {
        id: "bio_cmh",
        label: "CMH + RBG CI",
        payload: {
          op: "cmh",
          strata: [
            { a: 10, b: 12, c: 4, d: 18 },
            { a: 15, b: 8, c: 6, d: 16 },
          ],
          alpha: 0.05,
        },
      },
      {
        id: "bio_binomial",
        label: "Binomial CI",
        payload: { op: "binomial", k: 8, n: 20, alpha: 0.05 },
      },
      {
        id: "bio_evalue",
        label: "E-Value",
        payload: { op: "evalue", estimate: 2.4, ci_bound: 1.6 },
      },
    ],
  },
  bids: {
    fn: "bids_validate",
    vizTitle: "BIDS Tree & Sidecar Inheritance",
    presets: [
      {
        id: "bids_valid",
        label: "Valid EEG Dataset",
        payload: {
          files: {
            "dataset_description.json": "{\"Name\":\"Synthetic Tremor EEG\",\"BIDSVersion\":\"1.9.0\",\"DatasetType\":\"raw\"}",
            "participants.tsv": "participant_id\tage_group\nsub-01\t60-69\n",
            "task-rest_eeg.json": "{\"TaskName\":\"rest\",\"SamplingFrequency\":256,\"PowerLineFrequency\":60}",
            "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_eeg.json": "{\"SamplingFrequency\":512,\"EEGReference\":\"Cz\"}",
            "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_eeg.edf": "",
            "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_events.tsv": "onset\tduration\ttrial_type\n0.0\t2.5\trest\n",
            "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_channels.tsv": "name\ttype\tunits\nC3\tEEG\tuV\nCz\tEEG\tuV\n",
            "sub-01/ses-01/eeg/sub-01_ses-01_task-rest_run-01_electrodes.tsv": "name\tx\ty\tz\nC3\t-0.05\t0.0\t0.07\nCz\t0.0\t0.0\t0.09\n",
          },
        },
      },
      {
        id: "bids_invalid",
        label: "Entity Order + TSV Errors",
        payload: {
          files: {
            "dataset_description.json": "{\"Name\":\"Bad Demo\",\"BIDSVersion\":\"1.9.0\",\"DatasetType\":\"raw\"}",
            "participants.tsv": "participant_id\nsub-99\n",
            "sub-01/ses-01/func/sub-01_task-motor_ses-01_bold.nii.gz": "",
            "sub-01/ses-01/func/sub-01_ses-01_task-motor_events.tsv": "onset\ttrial_type\n1.0\tgo\n",
          },
        },
      },
    ],
  },
  wfdb: {
    fn: "wfdb_analyze",
    vizTitle: "ECG Waveform, R-Peaks & HRV",
    presets: [
      {
        id: "wfdb_212",
        label: "Format 212 (72 BPM)",
        payload: { preset: "synth_ecg", fs: 250, duration_sec: 8, bpm: 72, format: 212 },
      },
      {
        id: "wfdb_16",
        label: "Format 16 (60 BPM)",
        payload: { preset: "synth_ecg", fs: 250, duration_sec: 8, bpm: 60, format: 16 },
      },
    ],
  },
  xdf: {
    fn: "xdf_inspect",
    vizTitle: "LSL Stream & Clock Despike",
    presets: [
      {
        id: "xdf_spike",
        label: "EEG + Markers (Spike)",
        payload: { preset: "synth_lsl", inject_spike: true },
      },
      {
        id: "xdf_clean",
        label: "EEG + Markers (Clean)",
        payload: { preset: "synth_lsl", inject_spike: false },
      },
    ],
  },
  c3d: {
    fn: "c3d_analyze",
    vizTitle: "Gait Cycle & Tremor Kinematics",
    presets: [
      {
        id: "c3d_ieee",
        label: "IEEE LE (5.0 Hz Tremor)",
        payload: { preset: "synth_gait", frame_rate: 60, duration_sec: 4, cadence_spm: 112, tremor_hz: 5.0, dec_float: false },
      },
      {
        id: "c3d_dec",
        label: "DEC PDP-11 (6.0 Hz)",
        payload: { preset: "synth_gait", frame_rate: 60, duration_sec: 4, cadence_spm: 108, tremor_hz: 6.0, dec_float: true },
      },
    ],
  },
};

const SVG_NS = "http://www.w3.org/2000/svg";
const enc = new TextEncoder();
const dec = new TextDecoder();

let wasmExports = null;
let currentTab = "sdc";
let currentPresetId = "sdc_clean";

function el(tag, attrs = {}, text = "") {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== "") node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}, text = "") {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== "") node.textContent = text;
  return node;
}

function metricStrip(items) {
  const strip = el("div", { class: "metric-strip" });
  for (const [k, v] of items) {
    const cell = el("div", { class: "metric-cell" });
    cell.append(el("div", { class: "metric-key" }, k));
    cell.append(el("div", { class: "metric-val" }, String(v)));
    strip.append(cell);
  }
  return strip;
}

function makeChartSvg(title, seriesList, markers = []) {
  const W = 560;
  const H = 190;
  const padL = 42;
  const padR = 14;
  const padT = 26;
  const padB = 22;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const svg = svgEl("svg", { class: "svg-chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": title });
  svg.append(svgEl("text", { x: padL, y: 16, class: "svg-title" }, title));

  let minY = Infinity;
  let maxY = -Infinity;
  let maxX = 1;
  for (const s of seriesList) {
    if (s.pts.length > maxX) maxX = s.pts.length - 1;
    for (const y of s.pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    minY = 0;
    maxY = 1;
  }
  if (Math.abs(maxY - minY) < 1e-9) {
    minY -= 1;
    maxY += 1;
  }

  for (let g = 0; g <= 2; g++) {
    const y = padT + (ph * g) / 2;
    const val = maxY - ((maxY - minY) * g) / 2;
    svg.append(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, class: "grid-line" }));
    svg.append(svgEl("text", { x: padL - 6, y: y + 4, "text-anchor": "end", class: "svg-text" }, val.toFixed(1)));
  }

  const mapX = (idx) => padL + (idx / Math.max(1, maxX)) * pw;
  const mapY = (val) => padT + ph - ((val - minY) / (maxY - minY)) * ph;

  for (const s of seriesList) {
    if (s.pts.length === 0) continue;
    const d = s.pts
      .map((y, i) => `${i === 0 ? "M" : "L"}${mapX(i).toFixed(1)},${mapY(y).toFixed(1)}`)
      .join(" ");
    svg.append(svgEl("path", { d, class: s.cls }));
  }

  for (const m of markers) {
    if (m.idx >= 0 && m.idx <= maxX) {
      svg.append(svgEl("circle", { cx: mapX(m.idx).toFixed(1), cy: mapY(m.y).toFixed(1), r: 3.5, class: "dot-peak" }));
    }
  }
  return svg;
}

function renderSdc(container, data) {
  const pill = el(
    "span",
    { class: `pill ${data.auditClean ? "pill-ok" : "pill-err"}` },
    data.auditClean ? "Zero-reconstruction audit: CLEAN" : `Leak detected (${data.leakCount})`
  );
  container.append(pill);
  container.append(metricStrip([
    ["Primary (*)", data.primaryCount],
    ["Secondary (**)", data.secondaryCount],
    ["Grand Total", data.grandTotal],
    ["DP Budget", data.dpBudget ? (data.dpBudget.accepted ? `Spent ${data.dpBudget.epsilonSpent}` : "Rejected") : "—"],
  ]));

  const wrap = el("div", { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "Suppressed contingency table with feasibility bounds" });
  const tbl = el("table", { class: "data-table" });
  const tbody = el("tbody");
  for (let r = 0; r < data.maskedTable.length; r++) {
    const tr = el("tr");
    for (let c = 0; c < data.maskedTable[r].length; c++) {
      const cell = data.maskedTable[r][c];
      const [lo, hi] = data.bounds[r][c];
      const cls = cell === "*" ? "cell-primary num mono tabular" : cell === "**" ? "cell-secondary num mono tabular" : "num mono tabular";
      const txt = cell === "*" || cell === "**" ? `${cell} [${lo}, ${hi}]` : String(cell);
      tr.append(el("td", { class: cls }, txt));
    }
    tr.append(el("td", { class: "num mono tabular muted" }, `Σ ${data.rowTotals[r]}`));
    tbody.append(tr);
  }
  const foot = el("tr");
  for (let c = 0; c < data.colTotals.length; c++) {
    foot.append(el("td", { class: "num mono tabular muted" }, `Σ ${data.colTotals[c]}`));
  }
  foot.append(el("td", { class: "num mono tabular" }, `Σ ${data.grandTotal}`));
  tbody.append(foot);
  tbl.append(tbody);
  wrap.append(tbl);
  container.append(wrap);
}

function renderKmSvg(g0, g1) {
  const W = 560;
  const H = 190;
  const padL = 42;
  const padR = 14;
  const padT = 26;
  const padB = 24;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const maxT = Math.max(
    1,
    ...(g0.curve || []).map((p) => p.time),
    ...(g1?.curve || []).map((p) => p.time)
  );
  const svg = svgEl("svg", { class: "svg-chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Kaplan-Meier survival curves" });
  svg.append(svgEl("text", { x: padL, y: 16, class: "svg-title" }, "Kaplan-Meier Survival (Group 0 crimson · Group 1 blue)"));
  for (let g = 0; g <= 2; g++) {
    const y = padT + (ph * g) / 2;
    svg.append(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, class: "grid-line" }));
    svg.append(svgEl("text", { x: padL - 6, y: y + 4, "text-anchor": "end", class: "svg-text" }, (1 - g * 0.5).toFixed(1)));
  }
  const buildStep = (curve) => {
    let d = `M${padL},${padT}`;
    let curY = padT;
    for (const pt of curve) {
      const x = padL + (pt.time / maxT) * pw;
      const ny = padT + ph - pt.survival * ph;
      d += ` L${x.toFixed(1)},${curY.toFixed(1)} L${x.toFixed(1)},${ny.toFixed(1)}`;
      curY = ny;
    }
    return d;
  };
  svg.append(svgEl("path", { d: buildStep(g0.curve), class: "trace-a" }));
  if (g1?.curve) svg.append(svgEl("path", { d: buildStep(g1.curve), class: "trace-b" }));
  return svg;
}

function renderBiostat(container, data) {
  if (data.op === "survival") {
    container.append(metricStrip([
      ["G0 Median", data.group0.medianSurvival ?? "NR"],
      ["G1 Median", data.group1?.medianSurvival ?? "NR"],
      ["Log-Rank χ²", data.logRank ? data.logRank.chi2.toFixed(3) : "—"],
      ["p-value", data.logRank ? data.logRank.pValue.toFixed(4) : "—"],
    ]));
    container.append(renderKmSvg(data.group0, data.group1));
  } else if (data.op === "meta") {
    container.append(metricStrip([
      ["REML Est", `${data.remlEstimate.toFixed(3)}`],
      ["DL Est", `${data.dlEstimate.toFixed(3)}`],
      ["I² (%)", `${data.i2Pct.toFixed(1)}%`],
      ["REML τ²", `${data.remlTau2.toFixed(4)}`],
    ]));
    const W = 560;
    const H = 140;
    const svg = svgEl("svg", { class: "svg-chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Meta-analysis pooled estimates" });
    const rows = [
      ["Fixed", data.fixedEstimate, data.fixedCiLower, data.fixedCiUpper, "trace-b"],
      ["DL", data.dlEstimate, data.dlCiLower, data.dlCiUpper, "trace-b"],
      ["REML", data.remlEstimate, data.remlCiLower, data.remlCiUpper, "trace-a"],
    ];
    const minX = Math.min(0, ...rows.map((r) => r[2])) - 0.1;
    const maxX = Math.max(1, ...rows.map((r) => r[3])) + 0.1;
    const mapX = (v) => 90 + ((v - minX) / (maxX - minX)) * (W - 120);
    svg.append(svgEl("line", { x1: mapX(0), y1: 16, x2: mapX(0), y2: H - 16, class: "grid-line" }));
    rows.forEach(([label, est, lo, hi, cls], i) => {
      const y = 36 + i * 34;
      svg.append(svgEl("text", { x: 16, y: y + 4, class: "svg-title" }, label));
      svg.append(svgEl("line", { x1: mapX(lo), y1: y, x2: mapX(hi), y2: y, class: cls }));
      svg.append(svgEl("circle", { cx: mapX(est), cy: y, r: 4.5, class: "dot-peak" }));
      svg.append(svgEl("text", { x: mapX(hi) + 8, y: y + 4, class: "svg-text" }, est.toFixed(3)));
    });
    container.append(svg);
  } else if (data.op === "fisher") {
    container.append(metricStrip([
      ["p (two-sided)", data.pTwoSided.toFixed(6)],
      ["p (less)", data.pLess.toFixed(6)],
      ["p (greater)", data.pGreater.toFixed(6)],
      ["Odds Ratio", data.oddsRatio.toFixed(4)],
    ]));
  } else if (data.op === "cmh") {
    container.append(metricStrip([
      ["CMH OR", data.oddsRatio.toFixed(4)],
      ["95% CI", `${data.ciLower.toFixed(3)}–${data.ciUpper.toFixed(3)}`],
      ["χ² (CC)", data.chi2Cc.toFixed(3)],
      ["p-value", data.pValue.toFixed(5)],
    ]));
  } else if (data.op === "binomial") {
    container.append(metricStrip([
      ["Proportion", data.proportion.toFixed(4)],
      ["Wilson 95%", `${data.wilsonLower.toFixed(3)}–${data.wilsonUpper.toFixed(3)}`],
      ["Clopper-Pearson", `${data.clopperPearsonLower.toFixed(3)}–${data.clopperPearsonUpper.toFixed(3)}`],
    ]));
  } else if (data.op === "evalue") {
    container.append(metricStrip([
      ["Normalized RR", data.normalizedRr.toFixed(3)],
      ["E-value (pt)", data.eValuePoint.toFixed(3)],
      ["E-value (CI)", data.eValueCi.toFixed(3)],
    ]));
  }
}

function renderBids(container, data) {
  container.append(
    el("span", { class: `pill ${data.valid ? "pill-ok" : "pill-err"}` }, data.valid ? "BIDS dataset VALID" : `INVALID (${data.errorCount} errors)`)
  );
  container.append(metricStrip([
    ["Files", data.fileCount],
    ["Subjects", data.subjects.length],
    ["Errors", data.errorCount],
    ["Warnings", data.warningCount],
  ]));
  const list = el("ul", { class: "ledger-list" });
  if (data.issues.length > 0) {
    for (const iss of data.issues) {
      const li = el("li", { class: "ledger-item" });
      li.append(el("span", { class: `pill ${iss.severity === "error" ? "pill-err" : "pill-warn"}` }, iss.code));
      li.append(el("span", { class: "mono" }, iss.path));
      li.append(el("span", { class: "muted" }, iss.message));
      list.append(li);
    }
  } else {
    for (const f of data.inheritedSidecar || []) {
      const li = el("li", { class: "ledger-item" });
      li.append(el("span", { class: "pill pill-ok" }, f.key));
      li.append(el("span", { class: "mono" }, f.value));
      li.append(el("span", { class: "muted" }, `from ${f.source}`));
      list.append(li);
    }
  }
  container.append(list);
}

function renderWfdb(container, data) {
  container.append(metricStrip([
    ["Format", data.format],
    ["Beats", data.beatCount],
    ["Mean HR", `${data.meanHrBpm.toFixed(1)} bpm`],
    ["SDNN", `${data.sdnnMs.toFixed(1)} ms`],
    ["RMSSD", `${data.rmssdMs.toFixed(1)} ms`],
  ]));
  const step = data.previewStep || 1;
  const markers = (data.rPeaks || []).map((idx) => {
    const pIdx = Math.min(Math.floor(idx / step), (data.previewMv?.length || 1) - 1);
    return { idx: pIdx, y: data.previewMv[pIdx] ?? 0 };
  });
  container.append(makeChartSvg("ECG Lead MLII Preview with Detected R-Peaks (mV)", [{ pts: data.previewMv || [], cls: "trace-a" }], markers));
}

function renderXdf(container, data) {
  const s0 = data.streams?.[0];
  container.append(metricStrip([
    ["Chunks", data.totalChunks],
    ["Streams", data.streams?.length || 0],
    ["Outliers Dropped", s0?.clockOutliersRemoved ?? 0],
    ["Monotonic Sync", s0?.monotonicAfterSync ? "Yes" : "No"],
  ]));
  if (s0?.previewCh0?.length) {
    container.append(makeChartSvg(`${s0.name} (${s0.format}) Channel 0 Preview`, [{ pts: s0.previewCh0, cls: "trace-b" }]));
  }
}

function renderC3d(container, data) {
  const k = data.kinematics;
  const procLabel = data.processor === "intel_ieee_le" ? "IEEE LE" : data.processor === "dec_pdp11" ? "DEC PDP-11" : data.processor === "mips_ieee_be" ? "MIPS BE" : data.processor;
  container.append(metricStrip([
    ["Processor", procLabel],
    ["Strides", k.strideCount],
    ["Cadence", `${k.cadenceSpm.toFixed(1)} spm`],
    ["Tremor Peak", `${k.tremorPeakHz.toFixed(2)} Hz`],
    ["Peak GRF", `${k.peakGrfN.toFixed(0)} N`],
  ]));
  container.append(makeChartSvg("RHEE Heel Vertical Trajectory (mm)", [{ pts: data.heelPreviewZ || [], cls: "trace-b" }]));
  container.append(makeChartSvg("RHAND Tremor Vertical Trajectory (mm)", [{ pts: data.handPreviewZ || [], cls: "trace-a" }]));
}

function callWasm(fnName, text) {
  const fn = wasmExports[fnName];
  const { memory, blood_alloc, blood_free } = wasmExports;
  const inBytes = enc.encode(text);
  const inPtr = blood_alloc(inBytes.length || 1, 16) >>> 0;
  let outCap = 16384;
  let outPtr = blood_alloc(outCap, 16) >>> 0;
  new Uint8Array(memory.buffer).set(inBytes, inPtr);
  const t0 = performance.now();
  let n = fn(inPtr, inBytes.length, outPtr, outCap);
  if (n < 0) {
    blood_free(outPtr, outCap);
    outCap = -n + 64;
    outPtr = blood_alloc(outCap, 16) >>> 0;
    n = fn(inPtr, inBytes.length, outPtr, outCap);
  }
  const elapsedMs = performance.now() - t0;
  const outText = n > 0 ? dec.decode(new Uint8Array(memory.buffer, outPtr, n)) : "{}";
  blood_free(inPtr, inBytes.length || 1);
  blood_free(outPtr, outCap);
  return { outText, elapsedMs, inLen: inBytes.length, outLen: n };
}

function runCurrent() {
  const inputEl = document.getElementById("json-input");
  const outEl = document.getElementById("json-output");
  const vizEl = document.getElementById("viz-area");
  const latEl = document.getElementById("latency-readout");
  const inBytesEl = document.getElementById("input-bytes");
  const outBytesEl = document.getElementById("output-bytes");
  if (!wasmExports) return;

  const tabCfg = TABS[currentTab];
  let result;
  try {
    result = callWasm(tabCfg.fn, inputEl.value);
  } catch (err) {
    vizEl.textContent = "";
    vizEl.append(el("span", { class: "pill pill-err" }, `WASM error: ${err.message}`));
    outEl.textContent = "{}";
    return;
  }
  const { outText, elapsedMs, inLen, outLen } = result;
  inBytesEl.textContent = `${inLen} B`;
  outBytesEl.textContent = `${outLen} B`;
  latEl.textContent = elapsedMs < 0.05 ? "< 100 µs" : `${(elapsedMs * 1000).toFixed(0)} µs`;

  let parsed = null;
  try {
    parsed = JSON.parse(outText);
    outEl.textContent = JSON.stringify(parsed, null, 2);
  } catch {
    outEl.textContent = outText;
  }

  vizEl.textContent = "";
  if (!parsed || parsed.ok === false) {
    vizEl.append(el("span", { class: "pill pill-err" }, parsed?.error || "Execution error"));
    return;
  }
  if (currentTab === "sdc") renderSdc(vizEl, parsed);
  else if (currentTab === "biostat") renderBiostat(vizEl, parsed);
  else if (currentTab === "bids") renderBids(vizEl, parsed);
  else if (currentTab === "wfdb") renderWfdb(vizEl, parsed);
  else if (currentTab === "xdf") renderXdf(vizEl, parsed);
  else if (currentTab === "c3d") renderC3d(vizEl, parsed);
}

function selectTab(tabKey) {
  currentTab = tabKey;
  const tabCfg = TABS[tabKey];
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tabKey;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  document.getElementById("workbench").setAttribute("aria-labelledby", `tab-${tabKey}`);
  document.getElementById("export-badge").textContent = tabCfg.fn;
  document.getElementById("viz-title").textContent = tabCfg.vizTitle;

  const pg = document.getElementById("preset-group");
  pg.textContent = "";
  currentPresetId = tabCfg.presets[0].id;
  for (const p of tabCfg.presets) {
    const btn = el("button", { type: "button", class: `seg-btn${p.id === currentPresetId ? " is-active" : ""}`, "data-preset": p.id, "aria-pressed": String(p.id === currentPresetId) }, p.label);
    btn.addEventListener("click", () => {
      currentPresetId = p.id;
      pg.querySelectorAll(".seg-btn").forEach((x) => {
        const on = x.dataset.preset === p.id;
        x.classList.toggle("is-active", on);
        x.setAttribute("aria-pressed", String(on));
      });
      document.getElementById("json-input").value = JSON.stringify(p.payload, null, 2);
      runCurrent();
    });
    pg.append(btn);
  }
  document.getElementById("json-input").value = JSON.stringify(tabCfg.presets[0].payload, null, 2);
  if (wasmExports) runCurrent();
}

async function init() {
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    document.getElementById("theme-toggle").textContent = next === "dark" ? "Light mode" : "Dark mode";
  });

  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => selectTab(b.dataset.tab));
  });
  document.getElementById("btn-run").addEventListener("click", runCurrent);

  selectTab("sdc");

  const statusEl = document.getElementById("wasm-status");
  try {
    const res = await fetch("./blood_biosignals.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const mod = await WebAssembly.compile(bytes);
    const imports = WebAssembly.Module.imports(mod);
    if (imports.length !== 0) throw new Error(`Expected 0 imports, got ${imports.length}`);
    const inst = await WebAssembly.instantiate(mod, {});
    inst.exports.__wasm_call_ctors?.();
    wasmExports = inst.exports;
    statusEl.className = "pill pill-ok";
    statusEl.textContent = `Ready · ${(bytes.byteLength / 1024).toFixed(1)} KiB · 0 imports · 6 exports`;
    runCurrent();
  } catch (err) {
    statusEl.className = "pill pill-warn";
    statusEl.textContent = `WASM not loaded (${err.message}) — built by GitHub Pages CI`;
  }
}

init();
