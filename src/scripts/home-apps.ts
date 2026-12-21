// Interactions for the two homepage apps (components/home-demos/RevenueApp.astro and
// IssuesApp.astro). The packages they use load lazily from index.astro, so everything here
// waits for "loomi-components-loaded" before touching component APIs.
// The packages register these helpers on window when they load (the site resolves
// @loomidev/* through an import map at runtime, so a bundled import can't reach them).
type Helpers = {
  showLoomiDrawer: (name: string) => void;
  showLoomiModal: (name: string) => void;
  hideLoomiModal: (name: string) => void;
  showLoomiNotification: (o: {
    title: string;
    message: string;
    type?: string;
    dismissIn?: number;
  }) => void;
};
const helpers = () => window as unknown as Helpers;
const showLoomiDrawer = (n: string) => helpers().showLoomiDrawer(n);
const showLoomiModal = (n: string) => helpers().showLoomiModal(n);
const hideLoomiModal = (n: string) => helpers().hideLoomiModal(n);
const showLoomiNotification = (
  o: Parameters<Helpers["showLoomiNotification"]>[0],
) => helpers().showLoomiNotification(o);

type Point = { label: string; value: number; value2?: number };
type LedgerRange = "7d" | "30d" | "12m";

const $ = <T extends Element = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(
  sel: string,
  root: ParentNode = document,
) => [...root.querySelectorAll<T>(sel)];
const toast = (title: string, message: string) =>
  showLoomiNotification({ title, message, type: "success", dismissIn: 4 });

/* ----------------------------- Ledger (revenue) ----------------------------- */

// A deterministic wobble so the numbers look real but never change between loads.
const series = (
  n: number,
  start: number,
  step: number,
  wobble: number,
  seed: number,
) =>
  Array.from({ length: n }, (_, i) =>
    Math.round(start + step * i + Math.sin(i * 1.7 + seed) * wobble),
  );

const labelsFor = (range: LedgerRange) => {
  if (range === "7d") return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  if (range === "30d")
    return Array.from({ length: 10 }, (_, i) => `Nov ${i * 3 + 1}`);
  return [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
};

const ledgerData: Record<
  LedgerRange,
  {
    kpis: Record<string, [string, string, boolean]>;
    spark: Record<string, number[]>;
    chart: Point[];
  }
> = (() => {
  const build = (range: LedgerRange, scale: number) => {
    const labels = labelsFor(range);
    const a = series(labels.length, 18 * scale, 2.4 * scale, 4 * scale, 1);
    const b = series(labels.length, 6 * scale, 1.1 * scale, 2.5 * scale, 3);
    return {
      chart: labels.map((label, i) => ({ label, value: a[i], value2: b[i] })),
    };
  };
  return {
    "7d": {
      kpis: {
        mrr: ["$48.2k", "+1.8%", true],
        net: ["$860", "+12%", true],
        subs: ["1,284", "+9", true],
        churn: ["0.9%", "-0.1pt", true],
      },
      spark: {
        mrr: series(7, 40, 2, 3, 1),
        net: series(7, 10, 1, 4, 2),
        subs: series(7, 30, 1, 2, 3),
        churn: series(7, 20, -1, 2, 4),
      },
      ...build("7d", 0.4),
    },
    "30d": {
      kpis: {
        mrr: ["$48.2k", "+6.4%", true],
        net: ["$2,910", "+18%", true],
        subs: ["1,284", "+41", true],
        churn: ["1.2%", "+0.2pt", false],
      },
      spark: {
        mrr: series(10, 30, 3, 3, 1),
        net: series(10, 10, 2, 5, 2),
        subs: series(10, 20, 2, 3, 3),
        churn: series(10, 12, 1, 3, 4),
      },
      ...build("30d", 1),
    },
    "12m": {
      kpis: {
        mrr: ["$48.2k", "+84%", true],
        net: ["$22.1k", "+31%", true],
        subs: ["1,284", "+512", true],
        churn: ["1.4%", "-0.6pt", true],
      },
      spark: {
        mrr: series(12, 10, 4, 2, 1),
        net: series(12, 8, 3, 4, 2),
        subs: series(12, 12, 3, 2, 3),
        churn: series(12, 30, -1.5, 3, 4),
      },
      ...build("12m", 3),
    },
  };
})();

const planMix = [
  { label: "Scale", value: 25.1, color: "primary" },
  { label: "Growth", value: 14.9, color: "success" },
  { label: "Starter", value: 8.2, color: "warning" },
];

// A tiny area sparkline in a 100x32 viewBox.
function sparkPath(values: number[]) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * 100,
    28 - ((v - min) / span) * 24,
  ]);
  const line = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  return `<path class="fill" d="${line} L100 32 L0 32 Z"/><path class="line" d="${line}" vector-effect="non-scaling-stroke"/>`;
}

function setLedgerRange(app: HTMLElement, range: LedgerRange) {
  const data = ledgerData[range];
  for (const [key, [value, delta, good]] of Object.entries(data.kpis)) {
    const v = $(`[data-kpi-value="${key}"]`, app);
    const d = $(`[data-kpi-delta="${key}"]`, app);
    if (v) v.textContent = value;
    if (d) {
      d.textContent = delta;
      d.classList.toggle("is-good", good);
      d.classList.toggle("is-bad", !good);
    }
    const spark = $(`[data-kpi-spark="${key}"]`, app);
    if (spark) spark.innerHTML = sparkPath(data.spark[key]);
  }
  const chart = $<HTMLElement & { data: Point[] }>("[data-ledger-chart]", app);
  if (chart) chart.data = data.chart;
}

function initLedger() {
  const app = $("[data-app='ledger']");
  if (!app) return;
  setLedgerRange(app, "30d");
  const donut = $<HTMLElement & { data: unknown }>("[data-ledger-donut]", app);
  if (donut) donut.data = planMix;

  $("[data-ledger-range]", app)?.addEventListener(
    "loomi-button-group-change",
    (e) =>
      setLedgerRange(app, (e as CustomEvent<{ value: LedgerRange }>).detail.value),
  );
  $("[data-ledger-export]", app)?.addEventListener("click", () =>
    toast("Export started", "We'll email you the CSV when it's ready."),
  );

  const rows = $$<HTMLTableRowElement>("tr[data-customer]", app);
  const overviewRows = $$<HTMLTableRowElement>(
    "[data-view='overview'] tr[data-customer]",
    app,
  );
  $("[data-ledger-filter]", app)?.addEventListener("input", (e) => {
    const q = ((e.target as HTMLInputElement).value || "").toLowerCase().trim();
    overviewRows.forEach(
      (row) =>
        (row.hidden = !!q && !row.dataset.name!.toLowerCase().includes(q)),
    );
  });

  const openCustomer = (row: HTMLTableRowElement) => {
    const d = row.dataset;
    $("[data-lc-name]")!.textContent = d.name!;
    $("[data-lc-email]")!.textContent = d.email!;
    $("[data-lc-plan]")!.textContent = d.plan!;
    $("[data-lc-mrr]")!.textContent = d.mrr!;
    $("[data-lc-avatar]")?.setAttribute("image", d.avatar!);
    const tag = $("[data-lc-status]");
    tag?.setAttribute("label", d.status!);
    tag?.setAttribute("color", d.color!);
    showLoomiDrawer("ledger-customer");
  };
  rows.forEach((row) => {
    row.addEventListener("click", () => openCustomer(row));
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCustomer(row);
      }
    });
  });
  $("[data-lc-credit]")?.addEventListener("click", () =>
    toast(
      "Credit issued",
      `A $50 credit was added for ${$("[data-lc-name]")!.textContent}.`,
    ),
  );
  $("[data-lc-email-btn]")?.addEventListener("click", () =>
    toast("Draft opened", `Writing to ${$("[data-lc-email]")!.textContent}.`),
  );
}

/* ------------------------------ Orbit (issues) ------------------------------ */

const priorityIcon: Record<string, string> = {
  urgent: "exclamation-triangle",
  high: "chevron-double-up",
  medium: "chevron-up",
  low: "minus",
};
const labelColor: Record<string, string> = {
  Core: "blue",
  Platform: "cyan",
  Design: "pink",
  Mobile: "violet",
  Growth: "green",
};
const colTitle = (key: string) =>
  $(`[data-col="${key}"] .ha-col-head span`)?.textContent ?? key;

function syncBoard(app: HTMLElement) {
  let done = 0;
  let total = 0;
  for (const col of $$("[data-col]", app)) {
    const issues = $$(".ha-issue", col);
    const points = issues.reduce(
      (sum, el) => sum + Number(el.dataset.points || 0),
      0,
    );
    $("[data-col-count]", col)!.textContent = String(issues.length);
    total += points;
    if (col.dataset.col === "done") done += points;
  }
  const pct = total ? Math.round((done / total) * 100) : 0;
  $$("[data-orbit-progress]", app).forEach((bar) =>
    bar.setAttribute("percentage", String(pct)),
  );
  const label = $("[data-orbit-progress-label]", app);
  if (label) label.textContent = `${pct}%`;
  const summary = $("[data-cycle-summary]", app);
  if (summary) summary.textContent = `${done} of ${total} points done`;
}

let openIssue: HTMLElement | null = null;

function addActivity(text: string, avatar = "/avatars/female.jpg") {
  const item = document.createElement("loomi-timeline-item");
  item.setAttribute("date", "Just now");
  item.setAttribute("content", text);
  item.setAttribute("anchor", "big");
  item.setAttribute("stacked", "");
  item.setAttribute("avatar", avatar);
  item.setAttribute("completed", "");
  $("[data-oi-activity]")?.append(item);
}

function showIssue(card: HTMLElement) {
  openIssue = card;
  const d = card.dataset;
  $("[data-oi-id]")!.textContent = d.id!;
  $("[data-oi-title]")!.textContent = d.title!;
  $("[data-oi-status]")?.setAttribute(
    "selected-value",
    card.closest<HTMLElement>("[data-col]")!.dataset.col!,
  );
  $("[data-oi-priority]")!.textContent =
    d.priority![0].toUpperCase() + d.priority!.slice(1);
  $("[data-oi-points]")!.textContent = `${d.points} points`;
  const tag = $("[data-oi-label]");
  tag?.setAttribute("label", d.label!);
  tag?.setAttribute("color", d.color!);
  const activity = $("[data-oi-activity]");
  if (activity) {
    activity.innerHTML = "";
    const created = document.createElement("loomi-timeline-item");
    created.setAttribute("date", "Mon");
    created.setAttribute("content", "Created the issue");
    created.setAttribute("anchor", "big");
    created.setAttribute("stacked", "");
    created.setAttribute("avatar", d.avatar!);
    created.setAttribute("completed", "");
    activity.append(created);
  }
  showLoomiDrawer("orbit-issue");
}

function makeCard(title: string, label: string, priority: string, id: string) {
  const color = labelColor[label] ?? "blue";
  const card = document.createElement("article");
  card.className = "ha-issue";
  card.tabIndex = 0;
  card.draggable = true;
  Object.assign(card.dataset, {
    id,
    label,
    title,
    priority,
    color,
    avatar: "/avatars/female.jpg",
    points: "2",
  });
  card.innerHTML = `
    <div class="ha-issue-top"><span class="ha-issue-id"></span><loomi-avatar image="/avatars/female.jpg" size="tiny"></loomi-avatar></div>
    <p class="ha-issue-title"></p>
    <div class="ha-issue-meta">
      <span class="ha-prio ha-prio--${priority}"><loomi-icon name="${priorityIcon[priority]}"></loomi-icon></span>
      <loomi-tag tiny rounded></loomi-tag>
      <span class="ha-points">2 pts</span>
    </div>`;
  card.querySelector(".ha-issue-id")!.textContent = id;
  card.querySelector(".ha-issue-title")!.textContent = title;
  const tag = card.querySelector("loomi-tag")!;
  tag.setAttribute("label", label);
  tag.setAttribute("color", color);
  return card;
}

function initOrbit() {
  const app = $("[data-app='orbit']");
  if (!app) return;
  syncBoard(app);

  // Drag and drop between columns. Drops land before the card under the pointer.
  let dragged: HTMLElement | null = null;
  app.addEventListener("dragstart", (e) => {
    dragged = (e.target as HTMLElement).closest?.(".ha-issue") ?? null;
    if (!dragged) return;
    e.dataTransfer?.setData("text/plain", dragged.dataset.id!);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    requestAnimationFrame(() => dragged?.classList.add("is-dragging"));
  });
  app.addEventListener("dragend", () => {
    dragged?.classList.remove("is-dragging");
    dragged = null;
    $$(".ha-col.is-over", app).forEach((c) => c.classList.remove("is-over"));
  });
  app.addEventListener("dragover", (e) => {
    const col = (e.target as HTMLElement).closest<HTMLElement>(".ha-col");
    if (!dragged || !col) return;
    e.preventDefault();
    $$(".ha-col.is-over", app).forEach(
      (c) => c !== col && c.classList.remove("is-over"),
    );
    col.classList.add("is-over");
    const list = $("[data-col-list]", col)!;
    const before = $$(".ha-issue:not(.is-dragging)", list).find((c) => {
      const r = c.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    if (before) list.insertBefore(dragged, before);
    else list.append(dragged);
  });
  app.addEventListener("drop", (e) => {
    e.preventDefault();
    syncBoard(app);
  });

  // The status picker in the drawer moves the open issue too.
  $("[data-oi-status]")?.addEventListener("loomi-select", (e) => {
    const value = (e as CustomEvent<{ value: string }>).detail.value;
    if (
      !openIssue ||
      openIssue.closest<HTMLElement>("[data-col]")?.dataset.col === value
    )
      return;
    $(`[data-col-list="${value}"]`, app)?.prepend(openIssue);
    syncBoard(app);
    addActivity(`Moved to ${colTitle(value)}`);
  });

  // Open an issue with a click or Enter. A drag ends in a click too, so ignore clicks that
  // follow pointer movement.
  let down: { x: number; y: number } | null = null;
  app.addEventListener(
    "pointerdown",
    (e) => (down = { x: e.clientX, y: e.clientY }),
  );
  app.addEventListener("click", (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>(".ha-issue");
    if (!card) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
    showIssue(card);
  });
  app.addEventListener("keydown", (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>(".ha-issue");
    if (card && e.key === "Enter") showIssue(card);
  });

  $("[data-orbit-filter]", app)?.addEventListener(
    "loomi-button-group-change",
    (e) => {
      const value = (e as CustomEvent<{ value: string }>).detail.value;
      $$(".ha-issue", app).forEach((card) =>
        card.classList.toggle(
          "is-dimmed",
          value !== "all" && card.dataset.label !== value,
        ),
      );
    },
  );

  $("[data-oi-send]")?.addEventListener("click", () => {
    const box = $<HTMLElement & { value: string }>("[data-oi-comment]");
    const text = box?.value.trim();
    if (!box || !text) return;
    addActivity(text);
    box.value = "";
  });

  // New issue modal.
  let next = 152;
  $("[data-orbit-new]", app)?.addEventListener("click", () =>
    showLoomiModal("orbit-new-issue"),
  );
  $("[data-on-cancel]")?.addEventListener("click", () =>
    hideLoomiModal("orbit-new-issue"),
  );
  $("[data-on-create]")?.addEventListener("click", () => {
    const title = $<HTMLElement & { value: string }>("[data-on-title]");
    const label =
      $<HTMLElement & { value: string }>("[data-on-label]")?.value || "Core";
    const priority =
      $<HTMLElement & { value: string }>("[data-on-priority]")?.value ||
      "medium";
    const text = title?.value.trim() || "Untitled issue";
    const id = `ORB-${next++}`;
    $("[data-col-list='todo']", app)?.prepend(
      makeCard(text, label, priority, id),
    );
    if (title) title.value = "";
    hideLoomiModal("orbit-new-issue");
    syncBoard(app);
    toast("Issue created", `${id} was added to Todo.`);
  });
}

/* ------------------------------ Menus and screens ------------------------------ */

// Each menu button names a screen with data-nav; the matching data-view is shown.
function initScreens(app: HTMLElement, onShow?: (view: string) => void) {
  const buttons = $$("[data-nav]", app);
  const show = (view: string) => {
    $$("[data-view]", app).forEach((el) => (el.hidden = el.dataset.view !== view));
    buttons.forEach((b) => {
      const on = b.dataset.nav === view;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    onShow?.(view);
  };
  buttons.forEach((b) => b.addEventListener("click", () => show(b.dataset.nav!)));
  // Demo buttons that only confirm what they would do: data-toast="Title|Message".
  $$("[data-toast]", app).forEach((b) =>
    b.addEventListener("click", () => {
      const [title, message] = b.dataset.toast!.split("|");
      toast(title, message);
    }),
  );
}

function initLedgerScreens() {
  const app = $("[data-app='ledger']");
  if (!app) return;
  initScreens(app);
  const rows = $$<HTMLTableRowElement>("[data-view='customers'] tr[data-customer]", app);
  $("[data-ledger-status]", app)?.addEventListener("loomi-button-group-change", (e) => {
    const status = (e as CustomEvent<{ value: string }>).detail.value;
    rows.forEach((row) => (row.hidden = status !== "all" && row.dataset.status !== status));
  });
  $$("[data-remind]", app).forEach((b) =>
    b.addEventListener("click", () => {
      b.setAttribute("disabled", "");
      b.textContent = "Reminded";
      toast("Reminder sent", `${b.dataset.remind} will get an email today.`);
    }),
  );
}

// Built from the board each time, so moves and new issues show up here too.
function renderMyIssues(app: HTMLElement) {
  const list = $("[data-orbit-mine]", app);
  if (!list) return;
  list.replaceChildren();
  const mine = $$(".ha-issue", app).filter((c) => c.dataset.avatar === "/avatars/sara.svg");
  for (const card of mine) {
    const col = card.closest<HTMLElement>("[data-col]")!.dataset.col!;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ha-list-row";
    const id = document.createElement("small");
    id.textContent = card.dataset.id!;
    const title = document.createElement("span");
    title.textContent = card.dataset.title!;
    const tag = document.createElement("loomi-tag");
    tag.setAttribute("label", colTitle(col));
    tag.setAttribute("color", col === "done" ? "green" : col === "todo" ? "gray" : "blue");
    tag.setAttribute("tiny", "");
    tag.setAttribute("rounded", "");
    row.append(id, title, tag);
    row.addEventListener("click", () => showIssue(card));
    const li = document.createElement("li");
    li.append(row);
    list.append(li);
  }
  if (!mine.length) {
    const li = document.createElement("li");
    li.className = "ha-list-empty";
    li.textContent = "Nothing assigned to Sara right now.";
    list.append(li);
  }
}

function initOrbitScreens() {
  const app = $("[data-app='orbit']");
  if (!app) return;
  initScreens(app, (view) => {
    if (view === "mine") renderMyIssues(app);
  });
  const unread = $("[data-orbit-unread]", app);
  const items = $$("[data-inbox-item]", app);
  const syncUnread = () => {
    const n = items.filter((i) => i.classList.contains("is-unread")).length;
    if (!unread) return;
    unread.textContent = String(n);
    unread.hidden = n === 0;
  };
  items.forEach((i) =>
    i.addEventListener("click", () => {
      i.classList.remove("is-unread");
      syncUnread();
    }),
  );
  $("[data-orbit-read-all]", app)?.addEventListener("click", () => {
    items.forEach((i) => i.classList.remove("is-unread"));
    syncUnread();
  });
}

function init() {
  initLedger();
  initOrbit();
  initLedgerScreens();
  initOrbitScreens();
}

const w = window as Window & { __loomiComponentsLoaded?: boolean };
if (w.__loomiComponentsLoaded) init();
else window.addEventListener("loomi-components-loaded", init, { once: true });
