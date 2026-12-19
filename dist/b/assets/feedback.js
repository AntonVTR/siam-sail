/* Design feedback overlay for the SIAM Skiff landing page.
   Toggle "Feedback" (bottom right), click ANY block, write a comment.
   Comments go to the receiver (see scripts/feedback_server.py) and land in
   the agent's feedback/siam-sail.json; every comment pings the design thread.
   Loaded by template.html and ab/design-a/template.html via build.py. */
(function () {
  "use strict";
  var ENDPOINT =
    "https://siam-feedback.k6u3fhiutwfu.opentunnel.xyz/f7c1a9e04b6d2f8a5e3c7b1d9f0a2e64/comments";
  var on = false,
    cur = null,
    btn,
    panel,
    hi,
    chip,
    list,
    ta,
    selEl,
    ctxEl,
    noteEl;

  function mk(tag, css, parent) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (parent) parent.appendChild(n);
    return n;
  }
  var ST =
    "position:fixed;z-index:2147483000;font:13px/1.45 system-ui,-apple-system," +
    "Segoe UI,Roboto,sans-serif;box-sizing:border-box";

  btn = mk(
    "div",
    ST +
      "right:16px;bottom:16px;padding:9px 16px;border-radius:999px;" +
      "background:#161a20;color:#fff;cursor:pointer;font-weight:600;" +
      "box-shadow:0 4px 14px rgba(0,0,0,.28);user-select:none",
    document.body
  );
  btn.textContent = "Feedback";
  btn.setAttribute("data-fb", "1");

  hi = mk(
    "div",
    ST +
      "display:none;pointer-events:none;border:2px solid #ff5a3c;" +
      "border-radius:4px;background:rgba(255,90,60,.08)",
    document.body
  );
  chip = mk(
    "div",
    ST +
      "display:none;pointer-events:none;padding:2px 7px;border-radius:5px;" +
      "background:#ff5a3c;color:#fff;font-size:11.5px;font-weight:600;" +
      "white-space:nowrap;max-width:60vw;overflow:hidden;text-overflow:ellipsis",
    document.body
  );

  panel = mk(
    "div",
    ST +
      "right:16px;bottom:64px;width:min(330px,calc(100vw - 32px));display:none;" +
      "background:rgba(22,26,32,.97);color:#eef1f5;border:1px solid #3a4552;" +
      "border-radius:10px;padding:11px 13px;box-shadow:0 8px 26px rgba(0,0,0,.4)",
    document.body
  );
  panel.setAttribute("data-fb", "1");
  selEl = mk(
    "div",
    "font-weight:700;font-size:12.5px;word-break:break-all;color:#ffb199",
    panel
  );
  ctxEl = mk(
    "div",
    "font-size:12px;color:#9fb0c3;margin:3px 0 7px;max-height:3.9em;" +
      "overflow:hidden",
    panel
  );
  ta = mk(
    "textarea",
    "width:100%;height:74px;resize:vertical;border:1px solid #3a4552;" +
      "border-radius:6px;background:#0d1014;color:#eef1f5;padding:7px 9px;" +
      "font:inherit;font-size:13px;user-select:text",
    panel
  );
  ta.placeholder = "What should change in this block?";
  var row = mk("div", "display:flex;gap:8px;align-items:center;margin-top:7px", panel);
  function b(label, bg) {
    var b = mk(
      "div",
      "padding:6px 13px;border-radius:6px;cursor:pointer;font-weight:600;" +
        "font-size:12.5px;background:" +
        bg +
        ";color:#fff;user-select:none",
      row
    );
    b.textContent = label;
    return b;
  }
  var send = b("Send", "#0b5cad");
  var cancel = b("Cancel", "#3a4552");
  noteEl = mk("span", "font-size:12px;color:#9fb0c3", row);
  list = mk(
    "div",
    "margin-top:9px;display:flex;flex-direction:column;gap:6px;" +
      "max-height:190px;overflow:auto",
    panel
  );

  var style = mk("style", null, document.head);
  style.textContent =
    "html[data-fb-on] *{cursor:crosshair !important;user-select:none !important}" +
    "html[data-fb-on] textarea,html[data-fb-on] [data-fb] *{" +
    "user-select:text !important}";

  function selectorFor(node) {
    if (node.id && /^[\w-]+$/.test(node.id)) return "#" + node.id;
    var parts = [],
      n = node;
    while (n && n.nodeType === 1 && parts.length < 6 &&
           n !== document.body && n !== document.documentElement) {
      var t = n.tagName.toLowerCase(),
        p = n.parentNode;
      if (p && p.children) {
        var sibs = Array.prototype.filter.call(p.children, function (c) {
          return c.tagName === n.tagName;
        });
        if (sibs.length > 1) t += ":nth-of-type(" + (sibs.indexOf(n) + 1) + ")";
      }
      parts.unshift(t);
      n = p;
    }
    if (parts.length) parts.unshift("body");
    return parts.join(" > ");
  }
  function brief(t) {
    var s = (t || "").replace(/\s+/g, " ").trim();
    return s.length > 110 ? s.slice(0, 110) + "…" : s;
  }
  function place(rect) {
    hi.style.display = chip.style.display = "block";
    hi.style.left = rect.left - 3 + "px";
    hi.style.top = rect.top - 3 + "px";
    hi.style.width = rect.width + 6 + "px";
    hi.style.height = rect.height + 6 + "px";
    chip.style.left = Math.max(4, rect.left) + "px";
    chip.style.top = Math.max(4, rect.top - 22) + "px";
  }
  function hideHi() {
    hi.style.display = chip.style.display = "none";
  }
  function mine(t) {
    return t === btn || t === panel || panel.contains(t) ||
      t === hi || t === chip;
  }

  document.addEventListener(
    "mousemove",
    function (e) {
      if (!on) return;
      if (mine(e.target)) return hideHi();
      if (!(e.target instanceof Element)) return;
      place(e.target.getBoundingClientRect());
      chip.textContent = e.target.tagName.toLowerCase() +
        (e.target.id ? "#" + e.target.id : "");
    },
    true
  );
  document.addEventListener(
    "click",
    function (e) {
      if (!on || mine(e.target)) return;
      e.stopPropagation();
      e.preventDefault();
      if (!(e.target instanceof Element)) return;
      var t = e.target;
      cur = {
        selector: selectorFor(t),
        tag: t.tagName.toLowerCase(),
        text: brief(t.textContent)
      };
      selEl.textContent = cur.selector;
      ctxEl.textContent = cur.text || "(no text in this block)";
      noteEl.textContent = "";
      panel.style.display = "block";
      hideHi();
      ta.focus();
    },
    true
  );
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !on) return;
    if (panel.style.display === "block") panel.style.display = "none";
    else setOn(false);
  });

  function note(msg, bad) {
    noteEl.textContent = msg;
    noteEl.style.color = bad ? "#ff8d7a" : "#9fb0c3";
  }
  async function load() {
    try {
      var r = await fetch(ENDPOINT);
      var d = await r.json();
      if (!r.ok) throw new Error(d.error || r.status);
      render(d.comments || []);
      return true;
    } catch (e) {
      render([]);
      note("receiver not reachable", true);
      return false;
    }
  }
  function render(items) {
    list.textContent = "";
    if (!items.length) {
      var none = mk("div", "font-size:12px;color:#9fb0c3;font-style:italic", list);
      none.textContent = "No comments yet.";
      return;
    }
    items.slice(-50).reverse().forEach(function (c) {
      var it = mk(
        "div",
        "border-left:3px solid #ff5a3c;padding:2px 8px;background:#1a222d;" +
          "border-radius:0 4px 4px 0",
        list
      );
      var h = mk("div", "font-size:11.5px;font-weight:600;color:#ffb199", it);
      h.textContent = c.selector + " · " + String(c.ts || "").slice(0, 16).replace("T", " ");
      var t = mk("div", "font-size:12.5px;word-break:break-word", it);
      t.textContent = c.comment;
    });
  }
  send.addEventListener("click", async function () {
    var text = ta.value.trim();
    if (!text || !cur) return ta.focus();
    send.style.opacity = ".5";
    try {
      var r = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page: location.pathname,
          selector: cur.selector,
          tag: cur.tag,
          text: cur.text,
          comment: text
        })
      });
      var d = await r.json();
      if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
      ta.value = "";
      note("saved ✓");
      await load();
    } catch (e) {
      note("failed: " + e.message, true);
    } finally {
      send.style.opacity = "1";
    }
  });
  cancel.addEventListener("click", function () {
    panel.style.display = "none";
  });
  btn.addEventListener("click", function () {
    setOn(!on);
  });
  function setOn(v) {
    on = v;
    document.documentElement.setAttribute("data-fb-on", v ? "1" : "");
    btn.style.background = v ? "#ff5a3c" : "#161a20";
    btn.textContent = v ? "Feedback · on" : "Feedback";
    if (!v) {
      panel.style.display = "none";
      hideHi();
    } else {
      load();
    }
  }
})();
