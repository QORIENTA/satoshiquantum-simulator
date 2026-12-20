import test from "node:test";
import assert from "node:assert/strict";
import model from "./paired.js";

const {pairedDelays} = model;

test("a change in grouping can reverse the comparison in either direction", () => {
  const short = pairedDelays();
  const long = pairedDelays("AB", 16);
  assert.deepEqual(short.samples, long.samples);
  assert.equal(short.both, 6);
  assert.equal(short.observed, 37.5);
  assert.equal(short.observed, long.observed);
  assert.equal(short.expected, 40.625);
  assert.equal(long.expected, 25);
  const ac = pairedDelays("AC");
  const all = pairedDelays("AC", 16);
  assert.ok(ac.observed > ac.expected && all.observed < all.expected);
  assert.equal(ac.observed, all.observed);
});

test("reply at the exact deadline is late", () => {
  const at = pairedDelays("AB", 4, 100);
  const after = pairedDelays("AB", 4, 101);
  assert.equal(at.samples[4][0], 100);
  assert.equal(at.windows[1].lateLeft, 1);
  assert.equal(after.windows[1].lateLeft, 0);
  assert.deepEqual(at.windows.map(w => w.both), [4, 0, 2, 0]);
});

test("per-window references match exhaustive within-window pairing for every control setting", () => {
  for (const path of ["AB", "AC", "BC"]) {
    for (const size of [4, 8, 16]) {
      for (let ms = 1; ms <= 1000; ms++) {
        const r = pairedDelays(path, size, ms);
        assert.deepEqual([r.path, r.windowSize, r.deadline, r.rounds], [path, size, ms, 16]);
        assert.equal(r.samples.length, 16);
        assert.equal(r.windows.length, 16 / size);
        let count = 0, trials = 0;
        for (const [n, w] of r.windows.entries()) {
          const start = n * size;
          assert.deepEqual([w.start, w.end], [start + 1, start + size]);
          const rows = r.samples.slice(start, start + size);
          let hits = 0;
          for (const [a] of rows) for (const [, b] of rows) {
            if (a >= ms && b >= ms) hits++;
            trials++;
          }
          count += hits;
          assert.equal(w.expected, hits / (size * size) * 100);
          assert.equal(w.observed, w.both / size * 100);
        }
        assert.equal(r.expected, count / trials * 100);
        assert.equal(r.lateLeft, r.samples.filter(([a]) => a >= ms).length);
        assert.equal(r.lateRight, r.samples.filter(([, b]) => b >= ms).length);
        assert.equal(r.both, r.samples.filter(([a,b]) => Math.min(a, b) >= ms).length);
        assert.equal(r.observed, r.both / 16 * 100);
        for (const key of ["lateLeft", "lateRight", "both"]) {
          assert.equal(r[key], r.windows.reduce((sum, w) => sum + w[key], 0));
        }
      }
    }
  }
});

test("a path retains its timings across comparisons and exports are isolated", () => {
  const ab = pairedDelays();
  const ac = pairedDelays("AC");
  const bc = pairedDelays("BC");
  for (const [i, [a, b]] of ab.samples.entries()) {
    assert.equal(a, ac.samples[i][0]);
    assert.equal(b, bc.samples[i][0]);
    assert.equal(ac.samples[i][1], bc.samples[i][1]);
  }
  const snapshot = JSON.stringify(ab);
  ab.samples[0][0] = 0;
  ab.windows[0].observed = 0;
  assert.equal(JSON.stringify(pairedDelays()), snapshot);
});

test("invalid paths, partial windows and out-of-range or fractional deadlines are rejected", () => {
  for (const p of ["A", "AA", "BA", "ABCD", {}, null]) assert.throws(() => pairedDelays(p), RangeError);
  for (const n of [0, 3, 4.5, 17, "4", null]) assert.throws(() => pairedDelays("AB", n), RangeError);
  for (const ms of [0, 1001, 1.5, NaN, Infinity, "100", null]) {
    assert.throws(() => pairedDelays("AB", 4, ms), RangeError);
  }
});
