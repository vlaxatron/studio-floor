import { studio } from "./room.js";
const $ = (s) => document.querySelector(s),
  el = (type, cls = "", text = "") => {
    let n = document.createElement(type);
    n.className = cls;
    n.textContent = text;
    return n;
  };
const paths = {
  signal: "M4 21v-4m5 4V12m5 9V7m5 14V3",
  refresh: "M20 10A8 8 0 1 0 19 16M20 4v6h-6",
  moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
  undo: "M3 10a9 8 0 1 1 2 8M3 4v6h6",
  redo: "M21 10a9 8 0 1 0-2 8M21 4v6h-6",
  fit: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  tag: "M3 4h9l10 10-8 8L3 11Z M8 8h.5",
  close: "M6 6l12 12M18 6 6 18",
};
function icon(b, k) {
  b.insertAdjacentHTML(
    "afterbegin",
    `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`,
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((b) => icon(b, b.dataset.icon));
const palette = [
  "#f87943",
  "#41afa2",
  "#9382cf",
  "#eda638",
  "#5488d3",
  "#ef848a",
  "#a1b552",
];
let data = { agents: [], sources: [] },
  selection = null,
  filter = "all",
  night = localStorage.light === "night",
  view,
  lastKey = "",
  offline = false;
function avatar(color) {
  const a = el("span");
  a.innerHTML = `<svg class="bot" viewBox="0 0 40 40"><rect width="40" height="40" rx="13" fill="${color}" opacity=".2"/><path d="M20 13V8" stroke="${color}" stroke-width="2"/><circle cx="20" cy="8" r="2" fill="${color}"/><rect x="5" y="18" width="30" height="8" rx="3" fill="${color}"/><rect x="8" y="12" width="24" height="19" rx="7" fill="${color}"/><rect x="11" y="16" width="18" height="11" rx="5" fill="#25343b"/><path d="M16.5 20v3m7-3v3" stroke="#f9fff8" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  return a.firstChild;
}
function light() {
  document.body.classList.toggle("night", night);
  $("#night").setAttribute("aria-pressed", night);
  view?.light(night);
}
let level = 0;
function layout() {
  const rows = data.agents,
    levels = Math.max(1, Math.ceil(rows.length / 9));
  level = selection
    ? Math.floor(rows.findIndex((a) => a.id === selection) / 9)
    : Math.max(0, Math.min(level, levels - 1));
  $("#floors").hidden = levels === 1;
  $("#level").textContent = `${level + 1} / ${levels}`;
  view?.sync(rows.slice(level * 9, level * 9 + 9), selection);
}
for (const [id, d] of [
  ["back", -1],
  ["forward", 1],
])
  $("#" + id).onclick = () => {
    const count = Math.ceil(data.agents.length / 9);
    level = (level + count + d) % count;
    pick(null);
  };
function pick(id) {
  selection = selection === id ? null : id;
  layout();
  renderSelection();
}
function renderSelection() {
  document.querySelectorAll("[data-id]").forEach((n) => {
    n.classList.toggle("selected", n.dataset.id === selection);
    n.setAttribute("aria-pressed", n.dataset.id === selection);
  });
  const r = data.agents.find((a) => a.id === selection),
    panel = $("#inspect");
  panel.hidden = !r;
  if (!r) return;
  const h = el("div", "heading"),
    b = el("button");
  b.ariaLabel = "Close details";
  icon(b, "close");
  b.onclick = () => pick(null);
  h.append(el("strong", "", r.name), b);
  const parent = data.agents.find((a) => a.id === r.parent);
  panel.replaceChildren(
    h,
    el("p", "", r.detail),
    el(
      "p",
      "",
      [
        parent ? "Parent: " + parent.name : "",
        r.last
          ? "Last activity: " + new Date(r.last * 1000).toLocaleString()
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    ),
  );
}
function render() {
  const rows = data.agents,
    n = rows.filter((a) => a.state === "working").length;
  $("#summary").textContent =
    `${n} working · ${rows.filter((r) => !!r.parent).length} subagent${rows.filter((r) => !!r.parent).length === 1 ? "" : "s"}`;
  $("#count").textContent = rows.length;
  const details = $("#details");
  details.replaceChildren();
  const list = $("#list"),
    scroll = list.scrollTop;
  list.replaceChildren();
  for (const s of data.sources) {
    const feed = el("div", "feed"),
      h = el("div", "line");
    h.append(el("b", "", s.name), el("small", s.status, s.status));
    feed.append(h, el("p", "", s.detail));
    details.append(feed);
    const group = rows.filter(
      (r) =>
        r.source === s.id &&
        (filter === "all" ||
          (filter === "working" ? r.state === "working" : r.parent)),
    );
    if (!group.length) continue;
    list.append(el("div", "source", s.name));
    for (const r of group) {
      const b = el("button", "person " + r.state + (r.parent ? " child" : ""));
      b.dataset.id = r.id;
      b.onclick = () => pick(r.id);
      b.title = r.name + " · " + r.detail;
      let span = el(
        "span",
        "state",
        r.state[0].toUpperCase() + r.state.slice(1),
      );
      span.prepend(el("i", "dot"));
      b.append(avatar(r.color), el("b", "", r.name), span);
      list.append(b);
    }
  }
  if (!list.children.length)
    list.append(
      el(
        "p",
        "",
        filter === "all"
          ? "No desks found. Check Sources."
          : filter === "child"
            ? "No subagents detected."
            : "No active work detected.",
      ),
    );
  list.scrollTop = scroll;
  if (!rows.some((r) => r.id === selection)) selection = null;
  layout();
  renderSelection();
}
function clock() {
  const now = new Date();
  $("time").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  $("#sync").textContent = data.at
    ? "Updated " + Math.max(0, Math.round(now / 1000 - data.at)) + "s ago"
    : "Waiting for local service";
}
let pending = false;
async function refresh() {
  if (pending) return;
  pending = true;
  try {
    const res = await fetch("/api/status", {
      headers: { "X-Studio": "1" },
      signal: AbortSignal.timeout(11000),
    });
    if (!res.ok) throw Error();
    const next = await res.json();
    next.agents.forEach((a, i) => (a.color = palette[i % palette.length]));
    const key = JSON.stringify([next.agents, next.sources]);
    data = next;
    if (offline || key !== lastKey) {
      lastKey = key;
      render();
    }
    offline = false;
    $("#live").className = "";
    $("#live").textContent = "Live";
    $("#feeds").title = data.sources
      .map((s) => s.name + ": " + s.status)
      .join(" · ");
  } catch (e) {
    console.error(e);
    $("#live").className = "err";
    $("#live").textContent = "Disconnected";
    offline = true;
    data.agents.forEach((a) => {
      a.state = "unknown";
      a.detail = "Local service unavailable";
    });
    data.sources.forEach((s) => (s.status = "offline"));
    render();
  } finally {
    pending = false;
    clock();
  }
}
async function init() {
  light();
  clock();
  setInterval(clock, 1000);
  try {
    view = await studio($("#viewport"), $("#badges"), pick);
    light();
  } catch (e) {
    console.error(e);
    $("#warn").hidden = false;
    $("#warn").textContent = "3D needs WebGL 2. The roster is still live.";
  }
  $("#night").onclick = () => {
    night = !night;
    localStorage.light = night ? "night" : "day";
    light();
  };
  $("#feeds").onclick = () => $("dialog").showModal();
  $("#refresh").onclick = refresh;
  for (const id of ["left", "right", "reset", "minus", "plus"])
    $("#" + id).onclick = () => view?.move(id);
  $("#labels").onclick = () => {
    const b = $("#badges");
    b.hidden = !b.hidden;
    $("#labels").setAttribute("aria-pressed", !b.hidden);
    layout();
  };
  document.querySelectorAll("nav button").forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.dataset.filter;
        document
          .querySelectorAll("nav button")
          .forEach((a) => a.setAttribute("aria-pressed", a === b));
        render();
      }),
  );
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("dialog").open) pick(null);
  });
  refresh();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 3000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
}
init();
