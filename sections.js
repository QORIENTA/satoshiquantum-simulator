// The panels stay mounted so their controls, validation and timers survive navigation.
(function () {
  "use strict";

  function mountSections(win) {
    const doc = win.document;
    const tabs = [...doc.querySelectorAll('.sections [role="tab"]')];
    const panels = tabs.map(tab => doc.getElementById(tab.getAttribute("aria-controls")));
    const hasModifier = event => event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;

    function show(index, focus = false) {
      const previous = doc.activeElement;
      const moveFocus = focus || tabs.includes(previous) ||
        panels.some((panel, i) => i !== index && panel.contains(previous));
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute("aria-selected", String(active));
        panels[i].hidden = !active;
      });
      if (moveFocus) tabs[index].focus();
    }

    // Old bookmarks to individual settings, including #live, still open their panel.
    function readLocation() {
      let id = win.location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        id = "";
      }
      const target = id && doc.getElementById(id);
      const index = target ? panels.findIndex((panel, i) =>
        panel.contains(target) || tabs[i] === target) : -1;
      show(index < 0 ? 0 : index);
    }

    function activate(index) {
      const hash = "#" + panels[index].id;
      if (win.location.hash !== hash) {
        try {
          win.history.pushState(null, "", hash);
        } catch {
          // Some browsers restrict history changes for local file URLs.
          win.location.hash = hash;
        }
      }
      show(index, true);
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", event => {
        if (hasModifier(event) || event.button !== 0) return;
        event.preventDefault();
        activate(i);
      });
      tab.addEventListener("keydown", event => {
        if (hasModifier(event)) return;
        let target;
        switch (event.key) {
          case "ArrowRight": target = (i + 1) % tabs.length; break;
          case "ArrowLeft": target = (i + tabs.length - 1) % tabs.length; break;
          case "Home": target = 0; break;
          case "End": target = tabs.length - 1; break;
          case "Enter":
          case " ": target = i; break;
          default: return;
        }
        event.preventDefault();
        activate(target);
      });
    });
    win.addEventListener("hashchange", readLocation);
    win.addEventListener("popstate", readLocation);
    readLocation();
  }

  if (typeof module !== "undefined" && module.exports) module.exports = mountSections;
  else mountSections(window);
})();
