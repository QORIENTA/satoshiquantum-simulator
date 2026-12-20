import test from "node:test";
import assert from "node:assert/strict";
import model from "./cost.js";

const {handshakeCost} = model;
const h = "X25519MLKEM768";
const x = "X25519";
const policies = ["available", "prefer-hybrid", "classical-only", "require-hybrid"];

test("defaults count a second ClientHello only after a group retry", () => {
  const report = handshakeCost();
  assert.deepEqual(report, handshakeCost("prefer-hybrid", 240, 1480, 60, true));
  assert.deepEqual(report.rows.map(row => [
    row.strategy, row.firstBytes, row.secondBytes, row.totalBytes, row.extraMs, row.eligible
  ]), [
    ["classical", 276, 1460, 1736, 60, true],
    ["hybrid", 1460, 0, 1460, 0, true],
    ["both", 1496, 0, 1496, 0, false]
  ]);
});

test("all 12 server and initial share cases select an advertised group and retry only when missing", () => {
  const expectations = {
    "available": [[x, false], [h, false], [h, false]],
    "prefer-hybrid": [[h, true], [h, false], [h, false]],
    "classical-only": [[x, false], [x, true], [x, false]],
    "require-hybrid": [[h, true], [h, false], [h, false]]
  };
  for (const policy of policies) {
    const {rows} = handshakeCost(policy, 300, 2000, 93);
    assert.deepEqual(rows.map(row => [row.selected, row.retry]), expectations[policy]);
    assert.deepEqual(rows.map(row => row.firstBytes), [336, 1520, 1556]);
    for (const row of rows) {
      assert.equal(row.secondBytes, row.retry ? (row.selected === h ? 1520 : 336) : 0);
      assert.equal(row.extraMs, row.retry ? 93 : 0);
      assert.equal(row.totalBytes, row.firstBytes + row.secondBytes);
    }
  }
});

test("the first budget is inclusive and separate from the hybrid result requirement", () => {
  for (const policy of policies) {
    for (const requireHybrid of [true, false]) {
      for (const budget of [275, 276, 1459, 1460, 1495, 1496]) {
        const report = handshakeCost(policy, 240, budget, 60, requireHybrid);
        report.rows.forEach((row, i) => {
          assert.equal(row.fits, [276, 1460, 1496][i] <= budget);
          assert.equal(row.meetsPolicy, !requireHybrid || row.selected === h);
          assert.equal(row.eligible, row.fits && row.meetsPolicy);
        });
      }
    }
  }
  assert.ok(handshakeCost("require-hybrid", 240, 276).rows[0].eligible);
  assert.ok(handshakeCost("classical-only", 240, 100000).rows.every(row => !row.eligible));
});

test("limits include zero modeled delay without erasing an HRR", () => {
  const low = handshakeCost("require-hybrid", 100, 1, 0);
  assert.ok(low.rows[0].retry);
  assert.equal(low.rows[0].extraMs, 0);
  assert.ok(low.rows.every(row => !row.fits));
  const high = handshakeCost("classical-only", 60000, 100000, 10000, false);
  assert.equal(high.rows[1].totalBytes, 121256);
  assert.equal(high.rows[1].extraMs, 10000);
  assert.ok(high.rows.every(row => row.eligible));
});

test("invalid policies, flags, units and ranges fail without coercion", () => {
  for (const policy of ["hybrid", "", null, false, {}, "constructor"]) {
    assert.throws(() => handshakeCost(policy), RangeError);
  }
  for (const flag of [null, 1, "false", []]) {
    assert.throws(() => handshakeCost("available", 150, 150, 1, flag), TypeError);
  }
  const invalid = [NaN, Infinity, -1, null, 150.5, "240", true];
  for (const n of [...invalid, 99, 60001]) assert.throws(() => handshakeCost("available", n), RangeError);
  for (const n of [...invalid, 0, 100001]) assert.throws(() => handshakeCost("available", 150, n), RangeError);
  for (const n of [...invalid, 10001]) assert.throws(() => handshakeCost("available", 150, 150, n), RangeError);
});
