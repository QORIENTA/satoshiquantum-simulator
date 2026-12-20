(function () {
  "use strict";
  const model = window.SessionModel;
  const get = id => document.getElementById(id);
  const panel = document.querySelector(".panel");
  const names = { idle: "Idle", active: "Active", completed: "Passed", expired: "Expired", contained: "Isolated" };
  const prompts = {
    idle: "Start a session to enable the five virtual nodes.",
    completed: "Check passed. The simulated key has served its one use. Start a new session to try again.",
    expired: "Time ran out. Even a full set of approvals cannot extend the key lifetime.",
    contained: "The alert isolated this session. A new session needs fresh approvals.",
  };
  let state = model.initial();
  let timer;
  // Keep elapsed time moving across a sleeping device or a delayed background tab.
  let wallStart = 0;
  let monotonicStart = 0;
  let last = 0;
  function elapsed() {
    last = Math.max(last, performance.now() - monotonicStart, Date.now() - wallStart);
    return last;
  }

  const buttons = Array.from({length: model.nodeCount}, (_, i) => {
    const id = i + 1;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "node";
    const label = document.createElement("span");
    label.textContent = "Node " + String(id).padStart(2, "0");
    const indicator = document.createElement("span");
    indicator.setAttribute("aria-hidden", "true");
    button.append(label, indicator);
    button.addEventListener("click", () => dispatch({type: "vote", id}));
    get("nodes").append(button);
    return {id, button, indicator};
  });

  function drawClock(now) {
    const left = model.remaining(state, now);
    const text = String(Math.ceil(left / 1000)).padStart(2, "0");
    if (get("clock").textContent !== text) get("clock").textContent = text;
    get("progress").style.strokeDashoffset = String(100 * (1 - left / model.duration));
    panel.classList.toggle("urgent", state.phase === "active" && left <= 5000);
  }

  function drawState() {
    const active = state.phase === "active";
    const count = state.approvals.length;
    const ready = active && count >= model.quorum;
    panel.dataset.phase = state.phase;
    get("phase").textContent = ready ? "Quorum reached" : names[state.phase];
    get("main").textContent = active ? "Run check" : state.phase === "idle" ? "Start session" : "New session";
    get("alert").disabled = !active;
    get("count").textContent = count + " of " + model.nodeCount;
    for (const {id, button, indicator} of buttons) {
      const approved = state.approvals.includes(id);
      button.disabled = !active;
      button.setAttribute("aria-pressed", String(approved));
      indicator.textContent = approved ? "✓ Approved" : active ? "+ Approve" : "Inactive";
    }

    let hint = prompts[state.phase];
    if (active) {
      const needed = model.quorum - count;
      hint = ready ? "Three or more approvals. Run the check before time runs out."
        : "Select " + needed + " more " + (needed === 1 ? "node" : "nodes") + " to reach the threshold.";
      if (state.events[0].text.startsWith("Check blocked")) hint = "Check blocked. " + hint;
    }
    get("hint").textContent = hint;
    get("empty").hidden = state.events.length > 0;
    get("log").hidden = state.events.length === 0;
    get("log").replaceChildren(...state.events.map(event => {
      const row = document.createElement("li");
      const stamp = document.createElement("span");
      stamp.textContent = (event.at / 1000).toFixed(1) + "s";
      row.append(event.text, stamp);
      return row;
    }));
  }

  function dispatch(action) {
    if (action.type === "start" && state.phase !== "active") {
      wallStart = Date.now();
      monotonicStart = performance.now();
      last = 0;
    }
    const now = action.type === "start" ? 0 : elapsed();
    const next = model.transition(state, action, now);
    if (state !== next) {
      state = next;
      drawState();
      if (state.phase !== "active") {
        clearInterval(timer);
        timer = undefined;
      } else if (timer === undefined) {
        timer = setInterval(tick, 100);
      }
    }
    drawClock(now);
  }

  function tick() {
    if (state.phase === "active") dispatch({type:"tick"});
  }

  get("main").addEventListener("click", () => dispatch({type: state.phase === "active" ? "check" : "start"}));
  get("alert").addEventListener("click", () => dispatch({type:"alert"}));
  get("reset").addEventListener("click", () => dispatch({type:"reset"}));
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("pageshow", tick);
  drawState();
  drawClock(0);
})();
