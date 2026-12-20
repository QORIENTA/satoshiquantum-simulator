// A pure state machine. Its only inputs are the prior state, an action and time in ms.
// Classic scripts work from file:// without a dev server. Node uses the same code in tests.
(function () {
  "use strict";
  // Public teaching model. Times are seconds after the simulated start.
  // Replay never creates keys or invokes the browser's encryption API.
  const defaults = Object.freeze({ttl:30, count:5, threshold:3});

  function validPolicy(p) {
    return Number.isInteger(p.ttl) && p.ttl >= 5 && p.ttl <= 300 &&
      Number.isInteger(p.count) && p.count >= 1 && p.count <= 9 &&
      Number.isInteger(p.threshold) && p.threshold >= 1 && p.threshold <= p.count;
  }

  function members(count) {
    return Array.from("ABCDEFGHI").slice(0, count);
  }

  const scenarios = [
    {title:"Late approval", events:[[4,"approve","A"],[11,"approve","B"],[22,"approve","C"],[23,"check"]]},
    {title:"Outage and recovery", events:[[2,"approve","A"],[4,"approve","B"],[6,"approve","C"],[8,"down","B"],[9,"check"],[12,"up","B"],[14,"check"],[15,"approve","B"],[16,"check"]]},
    {title:"Alert before check", events:[[2,"approve","A"],[4,"approve","B"],[6,"approve","C"],[8,"alert"],[9,"check"]]},
  ];

  function replay(policy, trace) {
    if (!validPolicy(policy)) throw new RangeError("Choose a valid lifetime and approval policy.");
    const roster = members(policy.count);
    const votes = new Set();
    const down = new Set();
    let status = "Waiting";
    let endedAt = null;
    let prior = 0;
    const rows = trace.map(([at, action, node]) => {
      if (!Number.isFinite(at) || at < prior) throw new RangeError("Events must be in time order.");
      prior = at;
      const label = action!=="check" && action!=="alert" ? node+" "+({approve:"votes",withdraw:"withdraws",down:"offline",up:"returns"}[action]) : action==="check"?"Check":"Alert";
      const row = (result) => ({at, label, result, approvals:votes.size, offline:down.size});
      if (endedAt !== null) return row("Closed");
      if (at >= policy.ttl) {
        status = "Expired";
        endedAt = policy.ttl;
        return row(status);
      }
      if (action === "alert") {
        status = "Isolated";
        endedAt = at;
        return row(status);
      }
      if (action === "check") {
        status = votes.size >= policy.threshold ? "Passed" : "Blocked";
        if (status === "Passed") endedAt = at;
        return row(status);
      }
      if (!node || !roster.includes(node)) return row("Outside group");
      if (action === "down") {down.add(node);votes.delete(node);}
      else if (action === "up") down.delete(node);
      else if (down.has(node)) return row("Unavailable");
      else if (action === "approve") votes.add(node);
      else votes.delete(node);
      return row(votes.size+" / "+policy.threshold);
    });
    return {policy:{...policy}, status, at:endedAt ?? prior, rows};
  }

  const duration=defaults.ttl*1000, quorum=defaults.threshold, nodeCount=defaults.count;

  function initial(policy=defaults) {
    if (!validPolicy(policy)) throw new RangeError("Invalid policy.");
    return { phase:"idle", start:null, approvals:[], offline:[], events:[], policy:{...policy} };
  }

  function remaining(state, now) {
    const duration=state.policy.ttl*1000;
    if (state.phase === "idle") return duration;
    if (state.phase !== "active") return 0;
    return Math.min(duration, Math.max(0, state.start + duration - now));
  }

  function record(state, now, text) {
    const at = Math.max(0, Math.min(state.policy.ttl*1000, now - state.start));
    const events = [ { at, text }, ...state.events.slice(0, 7) ];
    return { ...state, events };
  }

  function close(state, now, phase, text) {
    return record({ ...state, phase, approvals: [] }, now, text);
  }

  function transition(state, action, now) {
    if (!Number.isFinite(now)) throw new TypeError("Supply a finite time in milliseconds.");
    if (action.type === "reset") return initial(action.policy ?? state.policy);
    const {threshold: quorum, count: nodeCount} = state.policy;

    if (state.phase !== "active") {
      if (action.type !== "start") return state;
      const session = { ...initial(action.policy ?? state.policy), phase: "active", start: now };
      return record(session, now, "Started with a "+session.policy.ttl+" s deadline.");
    }

    // Timers can lag in background tabs. Always check the deadline at the action itself.
    if (remaining(state, now) === 0) {
      return close(state, now, "expired", "Deadline reached. Session expired.");
    }

    if (action.type === "alert") {
      return close(state, now, "contained", "Alert triggered. Session isolated and approvals cleared.");
    }
    if (action.type === "check") {
      if (state.approvals.length < quorum) {
        return record(state, now, "Check blocked. "+quorum+" votes required.");
      }
      return close(state, now, "completed", "Check passed with " + state.approvals.length + " approvals.");
    }
    if (action.type === "vote" || action.type === "availability") {
      const id = action.id;
      if (!Number.isInteger(id) || id < 1 || id > nodeCount) return state;
      const node = "Node "+members(nodeCount)[id-1];
      if (action.type === "availability") {
        const restore = state.offline.includes(id);
        const offline = restore ? state.offline.filter(n=>n!==id) : [...state.offline,id];
        const approvals = state.approvals.filter(n=>n!==id);
        return record({...state,offline,approvals},now,node+(restore?" returned without a vote.":" went offline."));
      }
      if (state.offline.includes(id)) return state;
      const revoke = state.approvals.includes(id);
      const approvals = revoke ? state.approvals.filter(n => n !== id) : [...state.approvals, id];
      const text = node + (revoke ? " withdrew its approval." : " approved.");
      return record({ ...state, approvals }, now, text);
    }
    return state;
  }

  const api = Object.freeze({ duration, quorum, nodeCount, initial, remaining, transition, defaults, validPolicy, members, scenarios, replay });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.SessionModel = api;
})();
