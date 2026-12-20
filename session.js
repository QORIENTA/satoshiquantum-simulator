// A pure state machine. Its only inputs are the prior state, an action and time in ms.
// Classic scripts work from file:// without a dev server. Node uses the same code in tests.
(function () {
  "use strict";
  const duration = 30_000;
  const quorum = 3;
  const nodeCount = 5;

  function initial() {
    return { phase: "idle", start: null, approvals: [], events: [] };
  }

  function remaining(state, now) {
    if (state.phase === "idle") return duration;
    if (state.phase !== "active") return 0;
    return Math.min(duration, Math.max(0, state.start + duration - now));
  }

  function record(state, now, text) {
    const at = Math.max(0, Math.min(duration, now - state.start));
    const events = [ { at, text }, ...state.events.slice(0, 7) ];
    return { ...state, events };
  }

  function close(state, now, phase, text) {
    return record({ ...state, phase, approvals: [] }, now, text);
  }

  function transition(state, action, now) {
    if (!Number.isFinite(now)) throw new TypeError("Supply a finite time in milliseconds.");
    if (action.type === "reset") return initial();

    if (state.phase !== "active") {
      if (action.type !== "start") return state;
      const session = { ...initial(), phase: "active", start: now };
      return record(session, now, "Session started. Key valid for 30 seconds.");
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
        return record(state, now, "Check blocked. Three approvals required.");
      }
      return close(state, now, "completed", "Check passed with " + state.approvals.length + " approvals.");
    }
    if (action.type === "vote") {
      const id = action.id;
      if (!Number.isInteger(id) || id < 1 || id > nodeCount) return state;
      const revoke = state.approvals.includes(id);
      const approvals = revoke ? state.approvals.filter(n => n !== id) : [...state.approvals, id];
      const text = "Node 0" + id + (revoke ? " withdrew its approval." : " approved.");
      return record({ ...state, approvals }, now, text);
    }
    return state;
  }

  const api = Object.freeze({ duration, quorum, nodeCount, initial, remaining, transition });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.SessionModel = api;
})();
