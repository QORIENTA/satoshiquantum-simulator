(function () {
  "use strict";
  const model = window.SessionModel;
  const get = id => document.getElementById(id);
  const panel = document.querySelector(".panel");
  const names = {idle:"Idle", active:"Active", completed:"Passed", expired:"Expired", contained:"Isolated"};
  const prompts = {
    idle:"Start a session to enable the virtual nodes.",
    completed:"Check passed. This simulated key has served its one use.",
    expired:"Time ran out. Approvals cannot extend the deadline.",
    contained:"The alert isolated this session. A new one needs fresh approvals.",
  };
  let state = model.initial();
  let timer, scenario = 0;
  let wallStart = 0, monotonicStart = 0, last = 0;
  const buttons = [];

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  function button(text, className, handler) {
    const b = element("button", text, className);
    b.type = "button";
    b.addEventListener("click", handler);
    return b;
  }
  function download(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:"application/json"}));
    const link = element("a");
    link.href = url;
    link.download = "satoshiquantum-" + name + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function choices(id, count, selected) {
    get(id).replaceChildren(...Array.from({length:count}, (_,i) => new Option(String(i+1), String(i+1))));
    get(id).value = String(selected);
  }
  function setPolicy(key, p) {
    get(key+"-ttl").value = String(p.ttl);
    choices(key+"-count", 9, p.count);
    choices(key+"-threshold", p.count, p.threshold);
  }
  function readPolicy(key) {
    const p = {
      ttl: Number(get(key+"-ttl").value),
      count: Number(get(key+"-count").value),
      threshold: Number(get(key+"-threshold").value),
    };
    const valid = model.validPolicy(p);
    get(key+"-ttl").setAttribute("aria-invalid", String(!valid));
    get(key+"-error").hidden = valid;
    return valid ? p : null;
  }

  // The clock accounts for delayed background callbacks and system sleep.
  function elapsed() {
    last = Math.max(last, performance.now() - monotonicStart, Date.now() - wallStart);
    return last;
  }
  function drawClock(now) {
    const left = model.remaining(state, now);
    const text = String(Math.ceil(left / 1000)).padStart(2, "0");
    if (get("clock").textContent !== text) get("clock").textContent = text;
    get("progress").style.strokeDashoffset = String(100 * (1 - left / (state.policy.ttl*1000)));
    panel.classList.toggle("urgent", state.phase === "active" && left <= 5000);
  }
  function drawDiagram() {
    const {count} = state.policy;
    const links = get("links");
    links.replaceChildren();
    function shape(tag, attrs) {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      links.append(el);
      return el;
    }
    model.members(count).forEach((name, i) => {
      const angle = 2*Math.PI*i/count;
      const x = Math.sin(angle), y = -Math.cos(angle);
      const down = state.offline.includes(i+1);
      const approved = state.approvals.includes(i+1);
      const color = down ? "#ffb881" : approved ? "#66efd0" : "#779ab7";
      const cx = 110+92*x, cy = 110+92*y;
      shape("line", {x1:110+65*x, y1:110+65*y, x2:cx, y2:cy, stroke:color,
        "stroke-width":2, "stroke-dasharray":down ? "3 3" : "none"});
      shape("circle", {cx, cy, r:13, fill:approved ? color : "#102642", stroke:color, "stroke-width":1.5});
      shape("text", {x:cx, y:cy+5, fill:approved ? "#091d36" : down ? color : "#fff",
        "font-size":14, "text-anchor":"middle"}).textContent = name;
    });
    get("availability").textContent = state.offline.length+" offline · "+state.approvals.length+" approved";
  }
  function makeNodes(count) {
    buttons.length = 0;
    get("nodes").replaceChildren();
    model.members(count).forEach((name, i) => {
      const id = i + 1;
      const row = element("div", "", "nodeWrap");
      const vote = button("", "node", () => dispatch({type:"vote", id}));
      const indicator = element("span");
      vote.append(element("span","Node "+name), indicator);
      const fail = button("", "fault", () => dispatch({type:"availability", id}));
      row.append(vote, fail);
      get("nodes").append(row);
      buttons.push({id, name, vote, indicator, fail});
    });
  }

  function drawState() {
    const active = state.phase === "active";
    const votes = state.approvals.length;
    const {count, threshold} = state.policy;
    const ready = active && votes >= threshold;
    panel.dataset.phase = state.phase;
    get("phase").textContent = ready ? "Quorum reached" : names[state.phase];
    get("live").disabled = active;
    get("main").textContent = active ? "Run check" : state.phase === "idle" ? "Start session" : "New session";
    get("alert").disabled = !active;
    get("count").textContent = votes + " of " + count;
    get("rule").textContent = "At least "+threshold+" of "+count+" required";
    if (buttons.length !== count) makeNodes(count);
    for (const {id, vote, indicator, fail, name} of buttons) {
      const approved = state.approvals.includes(id);
      const down = state.offline.includes(id);
      vote.disabled = !active || down;
      vote.setAttribute("aria-pressed", String(approved));
      indicator.textContent = down ? "Offline" : approved ? "✓ Approved" : active ? "+ Approve" : "Inactive";
      fail.disabled = !active;
      fail.textContent = down ? "Restore" : "Fail";
      fail.dataset.down = String(down);
      fail.setAttribute("aria-label",fail.textContent+" node "+name);
    }
    drawDiagram();
    let hint = prompts[state.phase];
    if (active) {
      const needed = threshold - votes;
      hint = ready ? "Quorum reached. Run the check before time runs out."
        : count - state.offline.length < threshold ? "Quorum unavailable. Restore a node and ask it to vote again."
        : "Select " + needed + " more " + (needed === 1 ? "node" : "nodes") + " to reach the threshold.";
      if (state.events[0].text.startsWith("Check blocked")) hint = "Check blocked. " + hint;
    }
    get("hint").textContent = hint;
    get("empty").hidden = state.events.length > 0;
    get("export").disabled = state.events.length === 0;
    get("log").hidden = state.events.length === 0;
    get("log").replaceChildren(...state.events.map(event => {
      const row = element("li");
      row.append(event.text, element("span", (event.at / 1000).toFixed(1) + "s"));
      return row;
    }));
  }

  function dispatch(action) {
    const starting = action.type === "start" && state.phase !== "active";
    if (starting) {
      wallStart = Date.now();
      monotonicStart = performance.now();
      last = 0;
    }
    const now = starting || action.type === "reset" ? 0 : elapsed();
    const next = model.transition(state, action, now);
    if (state !== next) {
      state = next;
      drawState();
      if (state.phase !== "active") {
        clearInterval(timer);
        timer = undefined;
      } else if (timer === undefined) timer = setInterval(tick, 100);
    }
    drawClock(now);
  }
  function tick() {
    if (state.phase === "active") dispatch({type:"tick"});
  }
  function refreshLive() {
    if (state.phase === "active") return;
    const policy = readPolicy("live");
    get("main").disabled = get("copy").disabled = !policy;
    dispatch({type:"reset",policy:policy || model.defaults});
    if (!policy) get("clock").textContent = "—";
  }

  const selectors = model.scenarios.map((item, i) => {
    const control = button(item.title, "", () => {scenario=i;compare();});
    get("scenario").append(control);
    return control;
  });
  function verdict(id, trace) {
    const p = readPolicy(id);
    get(id+"-verdict").hidden = !p;
    if (!p) return null;
    const report = model.replay(p,trace);
    get(id+"-verdict").dataset.ok = String(report.status === "Passed");
    get(id+"-status").textContent = report.status;
    get(id+"-time").textContent = "at "+report.at+" s";
    get(id+"-bar").style.width = (report.at/p.ttl*100)+"%";
    get(id+"-summary").textContent = report.at+" of "+p.ttl+" s elapsed · "+report.rows.at(-1).approvals+" of "+p.threshold+" votes at decision";
    return report;
  }
  function compare() {
    selectors.forEach((control, i)=>control.setAttribute("aria-pressed",String(scenario===i)));
    const trace = model.scenarios[scenario];
    const A = verdict("a",trace.events);
    const B = verdict("b",trace.events);
    get("export-replay").disabled = get("comparison").hidden = !A || !B;
    if (!A || !B) return null;
    get("rows").replaceChildren(...A.rows.map((event,i)=>{
      const row = element("tr");
      const label = element("th",event.label);
      label.scope = "row";
      row.append(element("td",event.at+" s"), label);
      for (const status of [event.result,B.rows[i].result]) {
        const cell = element("td",status);
        cell.dataset.outcome = status;
        row.append(cell);
      }
      return row;
    }));
    return {scope:"Synthetic decision replay only", scenario:trace.title, unit:"seconds",
      events:trace.events, policies:{A,B}};
  }
  function restore() {
    scenario = 0;
    setPolicy("a",{...model.defaults,ttl:20});
    setPolicy("b",model.defaults);
    compare();
  }

  function renderDelays() {
    const input = get("pair-deadline");
    const valid = input.validity.valid;
    input.setAttribute("aria-invalid", String(!valid));
    get("pair-error").hidden = valid;
    get("pair-results").hidden = get("pair-download").disabled = !valid;
    if (!valid) return null;

    const report = window.pairedDelays(get("pair-path").value, Number(get("pair-window").value), input.valueAsNumber);
    const {path, rounds, deadline, both, observed, expected, windows, samples} = report;
    const percent = value => value.toFixed(1) + "%";
    const [left, right] = path;
    for (const key of ["observed", "expected"]) {
      get("pair-" + key).textContent = percent(report[key]);
      get("pair-" + key + "-bar").style.width = report[key] + "%";
    }
    get("pair-count").textContent = "Both replies were late in " + both + " of " + rounds + " rounds.";
    const comparison = observed === expected ? "matches" : observed > expected ? "exceeds" : "falls below";
    get("pair-summary").textContent = "For " + left + " and " + right + ", the observed rate of " +
      percent(observed) + " " + comparison + " the reference of " + percent(expected) + ".";
    get("pair-margins").textContent = "Late " + left + " / " + right;
    get("pair-left").textContent = "Path " + left;
    get("pair-right").textContent = "Path " + right;
    function tableRow(label, ...cells) {
      const row = element("tr");
      const key = element("th", label);
      key.scope = "row";
      row.append(key, ...cells);
      return row;
    }
    get("pair-rows").replaceChildren(...windows.map(w => tableRow(w.start + "–" + w.end,
      element("td", w.lateLeft + " / " + w.lateRight),
      element("td", percent(w.observed)), element("td", percent(w.expected)))));
    const timeCell = ms => ms >= deadline ? element("td", ms + " · late", "pair-late") : element("td", String(ms));
    get("pair-samples").replaceChildren(...samples.map(([a, b], i) =>
      tableRow(String(i + 1), timeCell(a), timeCell(b))));
    return report;
  }
  get("pair-settings").addEventListener("input", renderDelays);
  get("pair-reset").addEventListener("click", () => {
    get("pair-path").value = "AB";
    get("pair-window").value = "4";
    get("pair-deadline").value = "100";
    renderDelays();
  });
  get("pair-download").addEventListener("click", () => {
    const report = renderDelays();
    if (report) download("paired-delays", {
      scope: "Synthetic reply times only. Each round lasts one second.",
      units: {samples:"milliseconds", deadline:"milliseconds", windowSize:"rounds", observed:"percent", expected:"percent"},
      ...report
    });
  });
  renderDelays();

  const costRules = {
    "available": "Accept an initial share without a retry. Choose hybrid when both shares arrive.",
    "prefer-hybrid": "Select hybrid whenever advertised, even if it requires a retry. Every client here advertises it.",
    "classical-only": "Select X25519 even when a hybrid share is available. A hybrid requirement excludes all these results.",
    "require-hybrid": "Only hybrid is acceptable to this server. All clients advertise it, so the selection matches Prefer hybrid."
  };
  const costNames = {classical: "X25519 only", hybrid: "Hybrid only", both: "Both shares"};
  const bytes = n => n.toLocaleString("en-US") + " B";
  function costCard(row, scale, budget) {
    const card = element("article");
    const bar = element("div", "", "cost-bar");
    bar.setAttribute("aria-hidden", "true");
    for (const size of [row.firstBytes, row.secondBytes]) {
      const part = element("span");
      part.style.width = (100 * size / scale) + "%";
      bar.append(part);
    }
    const facts = element("dl");
    const margin = row.fits ? bytes(budget - row.firstBytes) + " left" : bytes(row.firstBytes - budget) + " over";
    for (const [label, value] of [
      ["Selected group", row.selected],
      ["First ClientHello", bytes(row.firstBytes)],
      ["Second ClientHello", row.retry ? bytes(row.secondBytes) : "None"],
      ["HRR", row.retry ? "Yes" : "No"],
      ["Added time", "+" + row.extraMs + " ms"],
      ["First budget", margin],
      ["Hybrid check", get("cost-require").checked ? (row.meetsPolicy ? "Met" : "Failed") : "Optional"]
    ]) facts.append(element("dt", label), element("dd", value));
    card.dataset.eligible = String(row.eligible);
    card.append(element("h3", costNames[row.strategy]), element("strong", bytes(row.totalBytes) + " total"),
      bar, facts, element("p", row.eligible ? "Eligible" : "Ineligible"));
    return card;
  }
  function renderCosts() {
    const policy = get("cost-policy").value;
    get("cost-rule").textContent = costRules[policy];
    const fields = ["cost-overhead", "cost-budget", "cost-rtt"].map(get);
    const errors = [];
    for (const input of fields) {
      const valid = input.validity.valid;
      input.setAttribute("aria-invalid", String(!valid));
      if (!valid) errors.push(input.labels[0].textContent + " needs a whole number from " + input.min + " to " + input.max + ".");
    }
    get("cost-error").hidden = !errors.length;
    get("cost-error").textContent = errors.join(" ");
    get("cost-results").hidden = get("cost-download").disabled = errors.length > 0;
    if (errors.length) return null;
    const [overhead, budget, rtt] = fields.map(input => input.valueAsNumber);
    const report = window.handshakeCost(policy, overhead, budget, rtt, get("cost-require").checked);
    const scale = Math.max(...report.rows.map(row => row.totalBytes));
    get("cost-cards").replaceChildren(...report.rows.map(row => costCard(row, scale, budget)));
    const eligible = report.rows.filter(row => row.eligible).map(row => costNames[row.strategy]);
    get("cost-summary").textContent = eligible.length
      ? "Eligible initial shares under these settings — " + eligible.join(", ") + "."
      : "No strategy meets both the selected policy and the first message budget.";
    return report;
  }
  get("cost-settings").addEventListener("input", renderCosts);
  get("cost-reset").addEventListener("click", () => {
    const defaults = window.handshakeCost();
    for (const name of ["policy", "overhead", "budget", "rtt"]) get("cost-" + name).value = String(defaults[name]);
    get("cost-require").checked = defaults.requireHybrid;
    renderCosts();
  });
  get("cost-download").addEventListener("click", () => {
    const report = renderCosts();
    if (report) download("handshake-cost", {
      scope: "Synthetic TLS 1.3 ClientHello costs only. Both groups advertised. One modeled round trip per share retry.",
      groups: {classical: "X25519", hybrid: "X25519MLKEM768"},
      serverRule: costRules[report.policy],
      units: {overhead: "non-entry bytes per ClientHello", budget: "first ClientHello bytes", rtt: "milliseconds"},
      ...report
    });
  });
  renderCosts();

  for (const id of ["live","a","b"]) {
    get(id).addEventListener("input",event=>{
      if (event.target.id===id+"-count") {
        const count = Number(event.target.value);
        choices(id+"-threshold",count,Math.min(count,Number(get(id+"-threshold").value)));
      }
      if (id==="live") refreshLive();
      else compare();
    });
  }
  get("main").addEventListener("click", () => dispatch({type: state.phase === "active" ? "check" : "start"}));
  get("alert").addEventListener("click", () => dispatch({type:"alert"}));
  get("reset").addEventListener("click", () => {
    const policy=readPolicy("live") || model.defaults;
    setPolicy("live",policy);
    get("main").disabled = get("copy").disabled = false;
    readPolicy("live");
    dispatch({type:"reset",policy});
  });
  get("copy").addEventListener("click",()=>{setPolicy("b",state.policy);compare();});
  get("restore").addEventListener("click",restore);
  get("export-replay").addEventListener("click",()=>{
    const report = compare();
    if (report) download("comparison", report);
  });
  get("export").addEventListener("click",()=>{
    tick();
    download("session",{scope:"Simulation only. Up to eight events in milliseconds from start.",
      policy:state.policy, phase:state.phase, approvals:state.approvals.map(i=>model.members(state.policy.count)[i-1]),
      offline:state.offline.map(i=>model.members(state.policy.count)[i-1]), events:[...state.events].reverse()});
  });
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("pageshow", tick);
  setPolicy("live",model.defaults);
  refreshLive();
  restore();
})();
