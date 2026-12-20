import test from "node:test";
import assert from "node:assert/strict";
import model from "./session.js";

const { initial, transition, remaining, duration } = model;
const start = (at = 0) => transition(initial(), {type:"start"}, at);
const vote = (state, id, at = 0) => transition(state, {type:"vote", id}, at);
const check = (state, at) => transition(state, {type:"check"}, at);
const approve = (ids, state = start()) => ids.reduce((s, id) => vote(s, id), state);

test("only a start opens a session and the clock cannot be extended by another start", () => {
  const idle = initial();
  for (const type of ["check","vote","alert","tick"]) {
    assert.equal(transition(idle, {type, id:1}, 1), idle);
  }
  const s = start(5000);
  assert.equal(duration, 30000);
  assert.equal(remaining(s, 5000), 30000);
  assert.equal(remaining(s, 34000), 1000);
  assert.equal(transition(s, {type:"start"}, 34000), s);
  assert.equal(remaining(s, 35000), 0);
});

test("all 32 possible subsets pass exactly when at least three nodes approve", () => {
  for (let mask = 0; mask < 32; mask++) {
    const ids = [1,2,3,4,5].filter(i => mask & (1 << (i - 1)));
    const s = approve(ids);
    const next = check(s, 100);
    assert.equal(next.phase, ids.length >= 3 ? "completed" : "active");
    assert.deepEqual(next.approvals, ids.length >= 3 ? [] : ids);
    assert.deepEqual(s.approvals, ids, "prior state remains unchanged");
  }
});

test("withdrawal revokes quorum and voting again can restore it", () => {
  const s = approve([5,2,3,2]);
  assert.deepEqual(s.approvals, [5,3]);
  const blocked = check(s, 1000);
  assert.equal(blocked.phase, "active");
  assert.equal(check(vote(blocked, 4, 1001), 1002).phase, "completed");
});

test("invalid votes do not count", () => {
  const s = start();
  for (const id of [0,6,1.5,"2",null,NaN]) assert.equal(vote(s, id), s);
  assert.throws(() => check(s, NaN), TypeError);
});

test("the deadline wins even if no timer fires or the tab wakes late", () => {
  const s = approve([1,2,3]);
  assert.equal(check(s, duration - 1).phase, "completed");
  for (const type of ["check","vote","alert","tick"]) {
    for (const time of [duration, duration + 60000]) {
      const end = transition(s, {type, id:4}, time);
      assert.equal(end.phase, "expired");
      assert.deepEqual(end.approvals, []);
      assert.equal(end.events[0].at, duration);
    }
  }
});

test("alert, expiry and success all close the session until a fresh start", () => {
  const s = approve([1,2,5]);
  const isolated = transition(s, {type:"alert"}, 100);
  assert.equal(isolated.phase, "contained");
  for (const end of [isolated, check(s, duration), check(s, 100)]) {
    assert.deepEqual(end.approvals, []);
    assert.equal(remaining(end, 110), 0);
    assert.equal(check(end, 31000), end);
    assert.equal(vote(end, 4, 31000), end);
    assert.deepEqual(transition(end, {type:"start"}, 32000), start(32000));
    assert.deepEqual(transition(end, {type:"reset"}, 32000), initial());
  }
});

test("only the latest eight events remain and reset clears the log mid-session", () => {
  let s = start();
  for (let i = 1; i <= 25; i++) s = vote(s, 1, i * 100);
  assert.equal(s.events.length, 8);
  assert.equal(s.events[0].at, 2500);
  assert.equal(s.events[7].at, 1800);
  assert.deepEqual(transition(s, {type:"reset"}, 2600), initial());
});

const {defaults,validPolicy,replay,scenarios}=model;
test("changes to the original policy cannot override the running session",()=>{
  const settings={ttl:5,count:9,threshold:2};
  const s=transition(initial(settings),{type:"start"},0);
  settings.ttl=300;
  settings.threshold=1;
  const down=transition(approve([1,9],s),{type:"availability",id:9},1000);
  assert.deepEqual(down.approvals,[1]);
  assert.equal(vote(down,9,1100),down);
  const restored=transition(down,{type:"availability",id:9},2000);
  assert.equal(check(restored,3000).phase,"active");
  const ready=vote(restored,9,4000);
  assert.equal(check(ready,4999).phase,"completed");
  assert.equal(check(ready,5000).phase,"expired");
  const single=transition(initial({ttl:300,count:1,threshold:1}),{type:"start"},0);
  assert.equal(vote(single,2),single);
  assert.equal(check(vote(single,1),299999).phase,"completed");
});

test("the same trace expires under 20 seconds and passes under 30 seconds",()=>{
  const trace=scenarios[0].events;
  const short=replay({...defaults,ttl:20},trace);
  const normal=replay(defaults,trace);
  assert.deepEqual([short.status,short.at],["Expired",20]);
  assert.deepEqual([normal.status,normal.at],["Passed",23]);
  assert.equal(replay({...defaults,ttl:23},trace).status,"Expired");
  assert.equal(replay({...defaults,threshold:4},trace).status,"Blocked");
  assert.deepEqual(normal,replay(defaults,trace));
});

test("failure revokes a vote, restoration does not vote and containment wins",()=>{
  const outage=replay(defaults,scenarios[1].events);
  assert.deepEqual(outage.rows.map(r=>r.approvals),[1,2,3,2,2,2,2,3,3]);
  assert.deepEqual(outage.rows.filter(r=>r.label==="Check").map(r=>r.result),["Blocked","Blocked","Passed"]);
  assert.equal(replay(defaults,scenarios[2].events).status,"Isolated");
  assert.equal(replay({ttl:30,count:2,threshold:2},scenarios[0].events).rows[2].result,"Outside group");
  assert.throws(()=>replay(defaults,[[5,"check"],[1,"alert"]]),RangeError);
});

test("policy bounds reject invalid or fractional configurations",()=>{
  for (const delta of [{ttl:4},{ttl:301},{ttl:6.5},{count:0},{count:10},{threshold:0},{threshold:6},{threshold:2.5}]) {
    const p={...defaults,...delta};
    assert.equal(validPolicy(p),false);
    assert.throws(()=>replay(p,scenarios[0].events),RangeError);
  }
  assert.ok(validPolicy({ttl:5,count:1,threshold:1}));
  assert.ok(validPolicy({ttl:300,count:9,threshold:9}));
});
