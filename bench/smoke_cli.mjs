#!/usr/bin/env node
/**
 * Smoke-tests all 6 CLI subcommands of `biosignals_cli` via stdin and temp file.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const cliPath = path.resolve(process.argv[2] || ".blood-db/biosignals_cli.exe");

function run(subcmd, input, useFile = false) {
  let tmpFile = null;
  let args = [subcmd];
  let opts = { encoding: "utf8" };
  if (useFile) {
    tmpFile = path.join(os.tmpdir(), `blood-biosignals-${subcmd}-${process.pid}.json`);
    fs.writeFileSync(tmpFile, input, "utf8");
    args.push(tmpFile);
  } else {
    opts.input = input;
  }
  const res = spawnSync(cliPath, args, opts);
  if (tmpFile) fs.unlinkSync(tmpFile);
  if (res.status !== 0) {
    throw new Error(`${subcmd} exited ${res.status}: ${res.stderr}`);
  }
  return JSON.parse(res.stdout.trim());
}

const sdc = run("sdc", JSON.stringify({ table: [[12, 3, 25], [30, 18, 4], [15, 22, 19]], k: 5, epsilon: 1.0, spend_epsilon: 0.4 }), true);
const bio = run("biostat", JSON.stringify({ op: "fisher", a: 3, b: 1, c: 1, d: 3 }), false);
const bids = run("bids", JSON.stringify({
  files: {
    "dataset_description.json": JSON.stringify({ Name: "CLI Synth", BIDSVersion: "1.9.0", DatasetType: "raw" }),
    "participants.tsv": "participant_id\nsub-01\n",
    "sub-01/eeg/sub-01_task-rest_eeg.edf": "",
  },
}), false);
const wfdb = run("wfdb", JSON.stringify({ preset: "synth_ecg", fs: 250, duration_sec: 8, bpm: 72, format: 212 }), true);
const xdf = run("xdf", JSON.stringify({ preset: "synth_lsl", inject_spike: true }), false);
const c3d = run("c3d", JSON.stringify({ preset: "synth_gait", tremor_hz: 5.0, dec_float: false }), false);
const bad = spawnSync(cliPath, ["unknown"], { encoding: "utf8" });

const ok =
  sdc.ok === true && sdc.auditClean === true &&
  bio.ok === true && Math.abs(bio.pTwoSided - 34 / 70) < 1e-8 &&
  bids.ok === true && bids.valid === true &&
  wfdb.ok === true && wfdb.beatCount >= 8 &&
  xdf.ok === true && xdf.streams[0].clockOutliersRemoved === 1 &&
  c3d.ok === true && c3d.markerLabels[0] === "RHEE" &&
  bad.status === 2;

if (!ok) {
  console.error("[FAIL] smoke_cli failed", { sdc, bio, bids, wfdb, xdf, c3d, badStatus: bad.status });
  process.exit(1);
}
console.log("[PASS] smoke_cli: 7/7 checks passed (sdc, biostat, bids, wfdb, xdf, c3d, invalid-arg exit=2)");
