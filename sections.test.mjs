import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import mountSections from "./sections.js";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const sections = ["session", "replay", "paired-delays", "handshake-cost"];
const attributes = tag => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)]
  .map(([, key, value]) => [key, value]));
const tabMarkup = html.match(/<a [^>]*role="tab"[^>]*>/g).map(attributes);
const panelMarkup = html.match(/<[^>]*role="tabpanel"[^>]*>/g).map(attributes);

test("every tab links to a labelled panel with a stable address", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(panelMarkup.map(panel => panel.id), sections);
  assert.deepEqual(tabMarkup.map(tab => tab["aria-controls"]), sections);
  for (const [i, tab] of tabMarkup.entries()) {
    assert.equal(tab.href, "#" + sections[i]);
    assert.equal(tab["aria-selected"], String(i === 0));
    assert.equal(panelMarkup[i]["aria-labelledby"], tab.id);
    assert.equal(panelMarkup[i].tabindex, "0");
  }
  assert.ok(html.includes('href="https://qorienta.com/assessment"'));
  assert.ok(html.includes('href="https://qorienta.com/partnerships?project=simulator#proposal"'));
});

// Exercise the public event handlers with no browser or dependency installation.
function fixture(hash = "") {
  const win = new EventTarget();
  const visits = [];
  const elements = new Map();
  win.location = {hash};
  win.history = {
    pushState(_, title, next) {
      win.location.hash = next;
      visits.push(next);
    }
  };
  const doc = win.document = {
    activeElement: null,
    getElementById: id => elements.get(id),
    querySelectorAll: () => tabs
  };
  const panels = panelMarkup.map(({id}, i) => {
    const input = {id: ["live", "a-ttl", "pair-deadline", "cost-budget"][i]};
    const panel = {id, input, contains: element => element === panel || element === input};
    elements.set(id, panel);
    elements.set(input.id, input);
    return panel;
  });
  const tabs = tabMarkup.map(markup => {
    const props = {...markup};
    const tab = Object.assign(new EventTarget(), {
      getAttribute: name => props[name],
      setAttribute(name, value) {props[name] = value;},
      focus() {doc.activeElement = tab;}
    });
    elements.set(props.id, tab);
    return tab;
  });
  function assertActive(index) {
    tabs.forEach((tab, i) => {
      assert.equal(tab.tabIndex, i === index ? 0 : -1);
      assert.equal(tab.getAttribute("aria-selected"), String(index === i));
      assert.equal(panels[i].hidden, index !== i);
    });
  }
  mountSections(win);
  return {win, tabs, panels, visits, assertActive};
}

function send(tab, type, options) {
  const event = Object.assign(new Event(type, {cancelable:true}), options);
  tab.dispatchEvent(event);
  return event.defaultPrevented;
}

test("initial bookmarks include old setting IDs and malformed fragments fall back safely", () => {
  sections.forEach((id, index) => fixture("#" + id).assertActive(index));
  fixture("#live").assertActive(0);
  fixture("#a-ttl").assertActive(1);
  fixture("#pair-deadline").assertActive(2);
  fixture("#cost-budget").assertActive(3);
  fixture("#paired%2Ddelays").assertActive(2);
  for (const id of ["", "#missing", "#%zz", "#constructor"]) fixture(id).assertActive(0);
});

test("arrows wrap, Home and End move focus, activation avoids duplicate entries", () => {
  const {win, tabs, assertActive, visits} = fixture();
  let active = 0;
  for (const [key, next] of [
    ["ArrowLeft", 3], ["ArrowRight", 0], ["End", 3], ["Home", 0],
    ["ArrowRight", 1], ["Enter", 1], [" ", 1]
  ]) {
    assert.ok(send(tabs[active], "keydown", {key}));
    assertActive(next);
    assert.equal(win.document.activeElement, tabs[next]);
    assert.equal(win.location.hash, "#" + sections[next]);
    active = next;
  }
  assert.equal(visits.length, 5);
  assert.equal(send(tabs[1], "keydown", {key:"Tab"}), false);
  assert.equal(send(tabs[1], "keydown", {key:"ArrowLeft", altKey:true}), false);
  assert.equal(send(tabs[2], "click", {button:0, ctrlKey:true}), false);
  assert.equal(send(tabs[3], "click", {button:1}), false);
  assertActive(1);
});

test("switching and revisiting panels retains controls and moves focus out of hidden content", () => {
  const {win, tabs, panels, visits, assertActive} = fixture();
  const input = panels[2].input;
  assert.ok(send(tabs[2], "click", {button:0}));
  input.value = "177";
  assert.ok(send(tabs[3], "click", {button:0}));
  assertActive(3);
  win.document.activeElement = panels[3].input;
  win.location.hash = visits[0];
  win.dispatchEvent(new Event("popstate"));
  assertActive(2);
  assert.equal(win.document.activeElement, tabs[2]);
  assert.equal(panels[2].input, input);
  assert.equal(input.value, "177");
  win.location.hash = visits[1];
  win.dispatchEvent(new Event("hashchange"));
  assertActive(3);
  assert.equal(visits.length, 2);
});

test("restricted local history still allows fragment navigation", () => {
  const {win, tabs, assertActive} = fixture("#paired-delays");
  win.history.pushState = () => { throw new Error("Local file history unavailable"); };
  send(tabs[1], "click", {button:0});
  assert.equal(win.location.hash, "#replay");
  assertActive(1);
});
