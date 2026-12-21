// Regenerates src/content/docs/components/**/*.md from each @loomidev/* package's
// README.md (one level up, in ../../components/packages/<name>/README.md).
//
// Component docs are NOT hand-maintained in this project — they're derived from the
// published package README, which is the source of truth for that component's API.
// Re-run this after editing a component's README.
//
// Every fenced ```html code block in the README also gets a LIVE rendered preview
// inserted directly above it (same markup, executed for real), plus one page-level
// <script type="module"> that imports the component via the browser import map
// declared in astro.config.mjs. Run scripts/copy-component-assets.mjs first so the
// compiled components this imports actually exist under public/loomi/.
//
//   node scripts/gen-component-docs.mjs

import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  COMPONENT_NAMES,
  PACKAGE_PREFIX,
  categoryOf,
  tagNameFor,
} from "./loomiui-packages.mjs";

const PACKAGES = resolve(import.meta.dirname, "../../components/packages");
const DOCS = resolve(import.meta.dirname, "../src/content/docs/components");
const PUBLIC = resolve(import.meta.dirname, "../public");

// Components the site chrome already loads on every page (src/components/Head.astro and
// Header.astro). A preview that uses one of these needs no extra import.
const LOADED_BY_SITE = new Set(["alert", "button", "card", "icon", "tab", "dropmenu"]);

// Which package defines which custom element tag, read from each package's
// @customElement("loomi-...") decorators. Package tags don't always follow the package
// name (`tab` defines <loomi-tabs>, `card` defines <loomi-card-header>, ...), so the
// source is the only reliable map.
function buildTagOwners() {
  const owners = new Map();
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(resolve(dir, e.name)) : [resolve(dir, e.name)],
    );
  for (const name of COMPONENT_NAMES) {
    const src = resolve(PACKAGES, name, "src");
    if (!existsSync(src)) continue;
    for (const file of walk(src)) {
      if (!file.endsWith(".ts")) continue;
      for (const m of readFileSync(file, "utf8").matchAll(/@customElement\(\s*["'](loomi-[a-z0-9-]+)["']/g)) {
        if (!owners.has(m[1])) owners.set(m[1], name);
      }
    }
  }
  return owners;
}
const TAG_OWNERS = buildTagOwners();

// The other @loomidev/* packages a README's live previews use. Each docs page imports
// only its own package, so without these a demo that puts, say, a <loomi-tag> inside a
// card renders that part blank.
function extraPackagesFor(name, md) {
  const extra = new Set();
  for (const [, , code] of md.matchAll(/```html(\.skip)?\n([\s\S]*?)\n```/g)) {
    if (/type=["']importmap["']/.test(code)) continue;
    for (const [, tag] of code.matchAll(/<(loomi-[a-z0-9-]+)/g)) {
      const owner = TAG_OWNERS.get(tag);
      if (owner && owner !== name && !LOADED_BY_SITE.has(owner)) extra.add(owner);
    }
  }
  return [...extra].sort();
}

// The READMEs use short illustrative asset paths (`/cover.jpg`, `/photos/lake-full.jpg`).
// The fenced code keeps them as written; the live preview swaps them for real files under
// public/ so the demo shows an image instead of a broken-image icon.
const PREVIEW_ASSETS = {
  "/banner.jpg": "/examples/photos/coast.jpg",
  "/cover.jpg": "/examples/photos/city.jpg",
  "/rice.jpg": "/examples/photos/rice.jpg",
  "/poster.jpg": "/examples/video/poster.jpg",
  "/demo.mp4": "/examples/video/demo.mp4",
  "/demo.webm": "/examples/video/demo.webm",
  "/captions-en.vtt": "/examples/video/captions-en.vtt",
  "/captions-fr.vtt": "/examples/video/captions-fr.vtt",
  "/logo.svg": "/examples/logos/acme.svg",
  "/logos/atlas.svg": "/examples/logos/atlas.svg",
  "/logos/northstar.svg": "/examples/logos/northstar.svg",
  "/logos/cedar.svg": "/examples/logos/cedar.svg",
  "/logos/orbit.svg": "/examples/logos/orbit.svg",
  "/illustrations/no-code.svg": "/examples/illustrations/no-code.svg",
  "/illustrations/no-activity.svg": "/examples/illustrations/no-activity.svg",
  "/illustrations/empty-inbox.png": "/examples/illustrations/empty-inbox.svg",
  "/photos/lake-full.jpg": "/examples/photos/lake.jpg",
  "/photos/lake-thumb.jpg": "/examples/photos/lake-thumb.jpg",
  "/photos/trail-full.jpg": "/examples/photos/trail.jpg",
  "/photos/trail-thumb.jpg": "/examples/photos/trail-thumb.jpg",
  "/photos/peak-full.jpg": "/examples/photos/peak.jpg",
  "/photos/peak-thumb.jpg": "/examples/photos/peak-thumb.jpg",
  "/photos/a1.jpg": "/examples/photos/coast.jpg",
  "/photos/a2.jpg": "/examples/photos/city.jpg",
  "/photos/b1.jpg": "/examples/photos/meadow.jpg",
  "/photos/coast.jpg": "/examples/photos/coast.jpg",
  "/photos/city.jpg": "/examples/photos/city.jpg",
  "/photos/forest.jpg": "/examples/photos/forest.jpg",
  "/a-full.jpg": "/examples/photos/meadow.jpg",
  "/a-thumb.jpg": "/examples/photos/meadow-thumb.jpg",
  "/b-full.jpg": "/examples/photos/desert.jpg",
  "/b-thumb.jpg": "/examples/photos/desert-thumb.jpg",
  "/c-full.jpg": "/examples/photos/forest.jpg",
  "/c-thumb.jpg": "/examples/photos/forest-thumb.jpg",
  "/avatar.png": "/avatars/male.jpg",
  "/me.jpg": "/avatars/female.jpg",
  "/sara.jpg": "/avatars/sara.svg",
  "/john.jpg": "/avatars/john.svg",
  "/avatars/ada.jpg": "/avatars/ada.svg",
  "/avatars/grace.jpg": "/avatars/female2.jpg",
  "/avatars/nina.jpg": "/avatars/female.jpg",
  "/avatars/alex.jpg": "/avatars/male2.jpg",
  "/avatars/me.jpg": "/avatars/female.jpg",
  "/avatars/rep.jpg": "/avatars/female2.jpg",
};
const ASSET_PATH = /(["'(])(\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp|avif|gif|svg|mp4|webm|vtt))(?=["')])/g;

function withPreviewAssets(code, name) {
  return code.replace(ASSET_PATH, (match, quote, path) => {
    if (existsSync(resolve(PUBLIC, path.slice(1)))) return match;
    const mapped = PREVIEW_ASSETS[path];
    if (mapped && existsSync(resolve(PUBLIC, mapped.slice(1)))) return quote + mapped;
    console.warn(`[gen-component-docs] ${name}: preview asset ${path} is not in public/ and has no PREVIEW_ASSETS entry`);
    return match;
  });
}

// Plain text for the frontmatter description, which the components gallery shows as-is.
// README first paragraphs use inline markdown that would otherwise show up literally.
function plainText(md) {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=[\s.,;:!?)]|$)/g, "$1$2");
}

// One flat directory, sorted alphabetically by Starlight's autogenerate (which sorts by
// slug) — categoryOf() is still used elsewhere (the MCP server manifest) but no longer
// affects the doc URL, which is just /components/<name>/ regardless of category.
const pathFor = (name) => (categoryOf(name) ? `/components/${name}/` : null);

function titleCase(name) {
  const special = {
    checkcards: "Checkcards",
    qrcode: "QR Code",
    "data-grid": "Data Grid",
    calendar: "Calendar",
    fab: "Floating Action Button",
    otp: "OTP",
  };
  if (special[name]) return special[name];
  return name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function firstParagraph(bodyAfterH1) {
  const lines = bodyAfterH1.split("\n");
  const out = [];
  let started = false;
  for (const line of lines) {
    if (!line.trim()) {
      if (started) break;
      continue;
    }
    started = true;
    out.push(line.trim());
  }
  return out.join(" ");
}

const FALLBACK_EXAMPLES = {
  "button-group": `<loomi-button-group color="primary">
  <loomi-button-group-item label="Day" value="day" icon="calendar" selected></loomi-button-group-item>
  <loomi-button-group-item label="Week" value="week" icon="calendar-days"></loomi-button-group-item>
  <loomi-button-group-item label="Month" value="month"></loomi-button-group-item>
</loomi-button-group>`,
};

function packageDescription(name) {
  try {
    const pkg = JSON.parse(readFileSync(resolve(PACKAGES, name, "package.json"), "utf8"));
    return pkg.description || `${titleCase(name)} component.`;
  } catch {
    return `${titleCase(name)} component.`;
  }
}

function fallbackReadme(name) {
  const tag = tagNameFor(name);
  const example = FALLBACK_EXAMPLES[name] ?? `<${tag}></${tag}>`;
  return [
    `# ${titleCase(name)}`,
    "",
    packageDescription(name),
    "",
    "## Installation",
    "",
    "```bash",
    `npm install ${PACKAGE_PREFIX}/${name} lit`,
    "```",
    "",
    "## Import",
    "",
    "```js",
    `import "${PACKAGE_PREFIX}/${name}";`,
    "```",
    "",
    "## Usage",
    "",
    "```html",
    example,
    "```",
    "",
  ].join("\n");
}

const PREVIEW_SETUP = {
  "data-grid": `
const setupDocsPreview = () => {
  document.querySelectorAll("loomi-data-grid").forEach(async (grid) => {
    if (grid.dataset.docsReady) return;
    grid.dataset.docsReady = "true";
    const { filteringModule } = await import("@loomidev/data-grid/modules/filtering.js");
    const { savedViewsModule } = await import("@loomidev/data-grid/modules/saved-views.js");
    grid.columns = [
      { key: "name", label: "Name", sortable: true, pinned: "start" },
      { key: "email", label: "Email" },
      { key: "role", label: "Role", filterable: true },
      { key: "status", label: "Status", filterable: true, pinned: "end" },
    ];
    grid.data = [
      { id: "usr_001", name: "Ama Mensah", email: "ama@example.com", role: "Owner", status: "Active" },
      { id: "usr_002", name: "Kojo Boateng", email: "kojo@example.com", role: "Admin", status: "Invited" },
      { id: "usr_003", name: "Esi Owusu", email: "esi@example.com", role: "Member", status: "Active" },
    ];
    grid.modules = [
      filteringModule(),
      savedViewsModule({
        views: [
          { id: "active", label: "Active users", filters: [{ key: "status", value: "Active" }], pageSize: 10 },
        ],
        activeViewId: "active",
      }),
    ];
  });
};`,
  "command-palette": `
const setupDocsPreview = () => {
  document.querySelectorAll("loomi-command-palette").forEach((palette) => {
    if (palette.dataset.docsReady) return;
    palette.dataset.docsReady = "true";
    palette.items = [
      {
        id: "go-users",
        label: "Open users",
        description: "Manage members and invites",
        group: "Navigation",
        href: "/users",
        keywords: ["members", "accounts"],
        shortcut: "G U",
      },
      {
        id: "invite-member",
        label: "Invite member",
        description: "Send a team invitation",
        group: "Actions",
      },
      {
        id: "open-billing",
        label: "Open billing",
        description: "Review invoices and plan details",
        group: "Navigation",
        shortcut: "G B",
      },
    ];
  });
};`,
  "filter-builder": `
const setupDocsPreview = () => {
  document.querySelectorAll("loomi-filter-builder").forEach((builder) => {
    if (builder.dataset.docsReady) return;
    builder.dataset.docsReady = "true";
    builder.fields = [
      { key: "name", label: "Name", type: "text" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { label: "Active", value: "Active" },
          { label: "Invited", value: "Invited" },
        ],
      },
      { key: "createdAt", label: "Created date", type: "date" },
    ];
    builder.rules = [{ id: "status-active", field: "status", operator: "equals", value: "Active" }];
  });
};`,
  chat: `
const setupDocsPreview = () => {
  document.querySelectorAll("loomi-chat-window").forEach((chat) => {
    if (chat.dataset.docsReady) return;
    chat.dataset.docsReady = "true";
    chat.participants = [
      { id: "you", name: "You", label: "YO", color: "primary" },
      { id: "sara", name: "Sara", label: "SA", color: "warning" },
      { id: "alex", name: "Alex", label: "AL", color: "success" },
    ];
    chat.currentUserId = "you";
    chat.showAvatars = true;
    chat.appendMessage({
      senderId: "sara",
      text: "Can we ship the dashboard this week?",
    });
    chat.appendMessage({
      senderId: "you",
      text: "Yes — I'll open the release branch after standup.",
    });
    chat.addEventListener("send", () => {
      chat.appendMessage({
        senderId: "alex",
        text: "I'll update the QA checklist once the branch is up.",
      });
    });
  });
};`,
  calendar: `
const setupDocsPreview = () => {
  document.querySelectorAll("loomi-calendar").forEach((calendar) => {
    if (calendar.dataset.docsReady) return;
    calendar.dataset.docsReady = "true";
    // Week/month views hide weekends by default, so demo events pinned to a
    // Saturday/Sunday "today" would be invisible. Anchor the demo data to the
    // following Monday on weekends and focus the calendar there.
    const anchor = new Date();
    const isWeekend = anchor.getDay() === 0 || anchor.getDay() === 6;
    if (anchor.getDay() === 6) anchor.setDate(anchor.getDate() + 2);
    else if (anchor.getDay() === 0) anchor.setDate(anchor.getDate() + 1);
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const day = anchor.getDate();
    calendar.editable = true;
    calendar.view = calendar.getAttribute("view") || "week";
    calendar.weekStarts = calendar.getAttribute("week-starts") || "monday";
    calendar.date = new Date(anchor);
    const demoStart = new Date(anchor);
    if (isWeekend) {
      demoStart.setHours(11, 0, 0, 0);
    } else {
      demoStart.setSeconds(0, 0);
      demoStart.setMinutes(Math.ceil(demoStart.getMinutes() / 30) * 30 + 30);
    }
    const demoEnd = new Date(demoStart.getTime() + 2 * 60 * 60 * 1000);
    const demoInviteeAvatars = [
      "https://i.pravatar.cc/80?img=1",
      "https://i.pravatar.cc/80?img=2",
      "https://i.pravatar.cc/80?img=3",
      "https://i.pravatar.cc/80?img=4",
      "https://i.pravatar.cc/80?img=5",
    ];
    calendar.events = [
      {
        id: "evt_demo",
        title: "Product demo",
        start: demoStart,
        end: demoEnd,
        color: "primary",
        description: "Sienna is inviting you to a scheduled Zoom meeting.\\nTopic: Product demo for the new dashboard and Q&A session.\\n\\nJoin Zoom Meeting: https://us02web.zoom.us/j/86341969512\\nMeeting ID: 863 4196 9512",
        reminder: { label: "10 min before", minutesBefore: 10 },
        invitees: [
          { id: "u1", name: "Sienna Reed", initials: "SR", status: "yes", avatarUrl: demoInviteeAvatars[0] },
          { id: "u2", name: "Alex Kim", initials: "AK", status: "yes", avatarUrl: demoInviteeAvatars[1] },
          { id: "u3", name: "Jordan Lee", initials: "JL", status: "yes", avatarUrl: demoInviteeAvatars[2] },
          { id: "u4", name: "Morgan Patel", initials: "MP", status: "yes", avatarUrl: demoInviteeAvatars[3] },
          { id: "u5", name: "Casey Wu", initials: "CW", status: "yes", avatarUrl: demoInviteeAvatars[4] },
          { id: "u6", name: "Olivia Ross", initials: "OR", status: "awaiting" },
        ],
      },
      {
        id: "evt_1",
        title: "Product review",
        start: new Date(year, month, day, 10, 0),
        end: new Date(year, month, day, 11, 0),
        color: "primary",
        description: "Quarterly roadmap review",
        resourceId: "room-a",
      },
      {
        id: "evt_2",
        title: "Client lunch",
        start: new Date(year, month, day, 12, 30),
        end: new Date(year, month, day, 13, 30),
        color: "success",
        resourceId: "room-b",
      },
      {
        id: "evt_3",
        title: "Team offsite",
        start: new Date(year, month, day + 1, 0, 0),
        end: new Date(year, month, day + 2, 23, 59),
        color: "warning",
        isAllDay: true,
        recurrence: { frequency: "yearly", label: "Repeats yearly" },
      },
      {
        id: "evt_4",
        title: "Design sync",
        start: new Date(year, month, day, 14, 0),
        end: new Date(year, month, day, 15, 0),
        color: "secondary",
        resourceId: "room-a",
      },
      {
        id: "evt_5",
        title: "Sprint planning",
        start: new Date(year, month, day, 15, 30),
        end: new Date(year, month, day, 16, 30),
        color: "primary",
      },
      {
        id: "evt_6",
        title: "Investor call",
        start: new Date(year, month, day, 9, 0),
        end: new Date(year, month, day, 9, 45),
        color: "error",
        resourceId: "room-b",
      },
    ];
    calendar.resources = [
      { id: "room-a", label: "Room A", color: "primary" },
      { id: "room-b", label: "Room B", color: "secondary" },
    ];

    calendar.addEventListener("loomi-event-create", (event) => {
      calendar.events = [...calendar.events, event.detail.event];
    });

    calendar.addEventListener("loomi-event-duplicate", (event) => {
      calendar.events = [...calendar.events, event.detail.event];
    });

    calendar.addEventListener("loomi-event-delete", (event) => {
      calendar.events = calendar.events.filter((entry) => entry.id !== event.detail.event.id);
    });

    calendar.addEventListener("loomi-event-change", (event) => {
      const { event: updated } = event.detail;
      calendar.events = calendar.events.map((entry) => (entry.id === updated.id ? updated : entry));
    });
  });
};`,
};

function fixLinks(md) {
  let out = md;
  // Published package READMEs need an absolute docs URL, but generated docs should
  // stay on the current host (local preview, staging, or production).
  out = out.replaceAll(
    "https://loomiui.com/foundations/",
    "/foundations/",
  );
  // root README anchors -> the theming page
  out = out.replace(/\]\(\.\.\/\.\.\/README\.md#[a-z0-9-]*theming[a-z0-9-]*\)/gi, "](/theming/)");
  out = out.replace(/\]\(\.\.\/\.\.\/README\.md\)/g, "](/installation/)");
  // sibling package links: ../<name> or ../<name>/README.md -> /components/<cat>/<name>/, else unlink
  out = out.replace(/\[([^\]]+)\]\(\.\.\/([a-z0-9-]+)\/?(?:README\.md)?(#[a-z0-9-]+)?\)/gi, (_m, label, name) => {
    const p = pathFor(name);
    return p ? `[${label}](${p})` : label;
  });
  // anything else pointing at a relative path we don't have a page for -> unlink
  out = out.replace(/\[([^\]]+)\]\((?:\.\.?\/)[^)]*\)/g, "$1");
  return out;
}

function importScript(name, extraPackages = []) {
  const setup = PREVIEW_SETUP[name];
  const setupCall = setup
    ? [
        setup,
        'if (document.readyState === "loading") {',
        '  document.addEventListener("DOMContentLoaded", setupDocsPreview, { once: true });',
        "} else {",
        "  setupDocsPreview();",
        "}",
      ].join("\n")
    : "";

  return [
    '<script type="module">',
    `  import "${PACKAGE_PREFIX}/${name}";`,
    ...extraPackages.map((pkg) => `  import "${PACKAGE_PREFIX}/${pkg}";`),
    setupCall,
    "</script>",
    "",
  ].join("\n");
}

/**
 * Insert a live <div class="loomi-preview"> rendering of each ```html fence, right above it.
 * A ```html.skip fence renders the same live preview but omits the fence itself from the
 * output — for READMEs that already show the markup/script split into separate ```js
 * blocks above and only need this one to drive the combined preview.
 */
function withLivePreviews(md, name) {
  return md.replace(/```html(\.skip)?\n([\s\S]*?)\n```/g, (fullMatch, skip, code) => {
    // The "Plain HTML" CDN sample brings its own <script type="importmap"> and a
    // <script src="https://esm.sh/..."> for the component. Both are illustrative of a
    // standalone setup with no bundler — neither is safe to execute live on this page:
    // the import map collides with the one this site's own <head> already declares (the
    // browser drops the conflicting rule, e.g. for `lit`), and the esm.sh script would
    // re-register the same custom element a second time on top of this page's own
    // locally-imported copy. Leave it as inert sample code instead.
    if (/type=["']importmap["']/.test(code)) return fullMatch;

    // CommonMark ends a raw HTML block at the first blank line, so a blank line between
    // two multi-line elements (common for readability in the fenced source) would split
    // this div in two, leaving everything after it to be reprocessed as markdown prose
    // (mangled text, smart quotes, stray <p>/<blockquote> tags). Collapsing blank lines
    // only in this copy keeps the live preview as one unbroken HTML block; the fenced
    // code shown to the reader (via fullMatch, below) keeps its original formatting.
    const previewCode = withPreviewAssets(code.replace(/\n{2,}/g, "\n"), name);
    const preview = `<div class="loomi-preview" data-label="Preview">\n${previewCode}\n</div>`;
    return skip ? preview : `${preview}\n\n${fullMatch}`;
  });
}

// Pages whose code samples use <loomi-code-block> instead of Expressive Code.
const CODE_BLOCK_PAGES = new Set(["button"]);

/** Swap every fenced code sample for a <loomi-code-block> holding the same text. */
function withCodeBlocks(md) {
  return md.replace(/^```([\w-]+)\n([\s\S]*?)\n```$/gm, (_match, language, code) => {
    const text = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      // Markdown ends a raw HTML block at the first blank line, so blank lines are
      // written as character references instead.
      .replace(/\n(?=[ \t]*\n)/g, "&#10;");
    return `<div class="docs-code not-content">\n<loomi-code-block language="${language}" line-numbers>${text}</loomi-code-block>\n</div>\n`;
  });
}

// Wipe and recreate flat — older versions of this script nested pages under a
// per-category subdirectory (components/forms/button.md, etc.); clear that out so a
// stale nested copy never lingers alongside the new flat one.
rmSync(DOCS, { recursive: true, force: true });
mkdirSync(DOCS, { recursive: true });

let written = 0;
for (const name of COMPONENT_NAMES) {
  const readmePath = resolve(PACKAGES, name, "README.md");
  let raw;
  try {
    raw = readFileSync(readmePath, "utf8");
  } catch {
    console.warn("fallback (no README found):", name);
    raw = fallbackReadme(name);
  }
  const lines = raw.split("\n");
  const h1Index = lines.findIndex((l) => l.startsWith("# "));
  const bodyLines = h1Index >= 0 ? lines.slice(h1Index + 1) : lines;
  const body = bodyLines.join("\n").trimStart();

  // Swap quotes/backticks out and drop backslashes BEFORE truncating, so a stray
  // markdown escape (e.g. `\`` or `\-`) never leaves a dangling backslash next to
  // whatever character follows once the backtick is gone — that's what previously
  // broke YAML parsing of the double-quoted frontmatter description.
  let description = plainText(firstParagraph(body)).replace(/"/g, "'").replace(/`/g, "").replace(/\\/g, "");
  if (description.length > 160) {
    description = description.slice(0, 160).replace(/\s+\S*$/, "") + "…";
  }

  const frontmatter = ["---", `title: ${titleCase(name)}`, `description: "${description}"`, "---", ""].join("\n");
  const usesCodeBlocks = CODE_BLOCK_PAGES.has(name);
  const previewBody = withLivePreviews(fixLinks(body), name);
  const finalBody = usesCodeBlocks ? withCodeBlocks(previewBody) : previewBody;
  const extraPackages = extraPackagesFor(name, body);
  if (usesCodeBlocks) extraPackages.push("code-block");

  writeFileSync(resolve(DOCS, `${name}.md`), frontmatter + importScript(name, extraPackages) + finalBody);
  written++;
}
console.log(`Generated ${written} component doc pages with live previews.`);
