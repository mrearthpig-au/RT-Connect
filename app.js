// The download buttons and "What's changed" come from this repository's GitHub releases.
// Publishing a release updates the website. Nothing here needs editing.
//
// A release belongs to an app by the start of its tag:  rtc-333,  lite-0.3  or  tdu-2027
"use strict";

// Only needed if the site moves off github.io (for example to your own domain): "yourname/rt-connect"
const REPO = "";

const APPS = { rtc: "RT Connect", lite: "RT Connect Lite", tdu: "Lite TDU" };

// Shown only when the page is opened on your own computer, before it is published.
const PREVIEW = [
  { tag_name: "rtc-332", name: "RT Connect build 332", published_at: "2026-12-26T00:00:00Z", body: "Preview. The real notes come from the GitHub release.\n\n- New phone screens\n- Four new parked animations", assets: [] },
  { tag_name: "lite-0.2", name: "RT Connect Lite 0.2", published_at: "2026-12-26T00:00:00Z", body: "Preview. The real notes come from the GitHub release.\n\n- 3D map\n- Calls from the wheel", assets: [] }
];

function repository() {
  if (REPO) return REPO;
  const host = location.hostname;
  if (!host.endsWith(".github.io")) return "";
  const owner = host.slice(0, -".github.io".length);
  const first = location.pathname.split("/").filter(Boolean)[0];
  return owner + "/" + (first && !first.endsWith(".html") ? first : host);
}

const repo = repository();
const releasesPage = repo ? "https://github.com/" + repo + "/releases" : "";

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(text, href, className) {
  const element = make("a", text, className);
  element.href = href;
  return element;
}

const appOf = release => Object.keys(APPS).find(key => release.tag_name.toLowerCase().startsWith(key + "-"));
const numbers = release => (release.tag_name.match(/\d+/g) || []).map(Number);

function newestFirst(a, b) {
  const x = numbers(a), y = numbers(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0);
  }
  return new Date(b.published_at) - new Date(a.published_at);
}

const date = release => new Date(release.published_at).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

function issueLink(title) {
  return "https://github.com/" + repo + "/issues/new?title=" + encodeURIComponent(title);
}

// Release notes: headings, bullet lists, **bold** and [links](https://...). Everything else is plain text.
function inline(parent, text) {
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let last = 0, match;
  while ((match = pattern.exec(text))) {
    parent.append(text.slice(last, match.index));
    parent.append(match[1] ? make("strong", match[1]) : link(match[2], match[3]));
    last = pattern.lastIndex;
  }
  parent.append(text.slice(last));
}

function notes(markdown) {
  const box = make("div");
  let list = null, paragraph = null;
  for (const raw of (markdown || "").split(/\r?\n/)) {
    const line = raw.trim();
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      if (!list) { list = make("ul"); box.append(list); }
      const item = make("li");
      inline(item, bullet[1]);
      list.append(item);
      paragraph = null;
      continue;
    }
    list = null;
    if (!line) { paragraph = null; continue; }
    if (heading) {
      const h = make("h4");
      inline(h, heading[1]);
      box.append(h);
      paragraph = null;
      continue;
    }
    if (!paragraph) { paragraph = make("p"); box.append(paragraph); } else paragraph.append(" ");
    inline(paragraph, line);
  }
  return box;
}

// Which releases are new to this visitor. The list stays in their own browser: nothing is sent or counted.
// A first visit highlights nothing. The highlight stays while the tab is open, so a reload does not lose it.
function newSinceLastVisit(releases) {
  try {
    const before = sessionStorage.getItem("before") ?? localStorage.getItem("seen");
    localStorage.setItem("seen", JSON.stringify(releases.map(r => r.tag_name)));
    if (before === null) return new Set();
    sessionStorage.setItem("before", before);
    const known = new Set(JSON.parse(before));
    return new Set(releases.map(r => r.tag_name).filter(tag => !known.has(tag)));
  } catch (error) {
    return new Set(); // the browser does not allow storage, so there is nothing to compare with
  }
}

const badge = () => make("span", "New", "new");

function announce(releases, fresh) {
  const box = document.getElementById("news");
  box.textContent = "";
  box.hidden = !fresh.size;
  if (!fresh.size) return;
  const names = releases.filter(r => fresh.has(r.tag_name)).map(r => r.name || r.tag_name);
  box.append(badge(), " Since your last visit: " + names.join(", ") + ". ", link("See what's changed", "#changes"));
}

function downloadCard(card, release, fresh) {
  const box = card.querySelector(".latest");
  box.textContent = "";
  if (!release) {
    box.append(make("p", "No version has been published yet.", "small"));
    return;
  }
  const version = (release.name || release.tag_name) + " · " + date(release) + (release.prerelease ? " · test version" : "");
  const heading = make("div", version, "version");
  if (fresh.has(release.tag_name)) heading.prepend(badge(), " ");
  box.append(heading);
  const assets = release.assets || [];
  const apk = assets.find(a => a.name.toLowerCase().endsWith(".apk"));
  if (apk) {
    box.append(link("Download (" + Math.round(apk.size / 1048576) + " MB)", apk.browser_download_url, "button"));
    if (apk.digest) box.append(make("p", "File check (SHA-256): " + apk.digest.replace("sha256:", ""), "small"));
  } else {
    box.append(make("span", repo ? "File not added yet" : "Download appears once published", "button off"));
  }
  const source = assets.find(a => a.name.toLowerCase().endsWith("-source.zip"));
  const licence = make("p", "", "small quiet");
  licence.append(link("AGPL 3", "licence.html"), " · ", link("source", source ? source.browser_download_url : "licence.html"));
  box.append(licence);
}

function history(releases, fresh) {
  const box = document.getElementById("history");
  box.textContent = "";
  if (!releases.length) { box.textContent = "Nothing has been published yet."; return; }
  const seen = {};
  for (const release of releases) {
    const app = appOf(release);
    const entry = make("details", "", "release");
    entry.dataset.app = app;
    entry.open = !seen[app] || fresh.has(release.tag_name);
    seen[app] = true;
    const title = make("summary", release.name || release.tag_name);
    title.append(make("span", date(release)));
    if (fresh.has(release.tag_name)) title.append(" ", badge());
    entry.append(title, notes(release.body));
    box.append(entry);
  }
}

function show(all) {
  const releases = all.filter(r => !r.draft && appOf(r)).sort(newestFirst);
  const fresh = newSinceLastVisit(releases);
  announce(releases, fresh);
  for (const card of document.querySelectorAll(".card[data-app]")) {
    downloadCard(card, releases.find(r => appOf(r) === card.dataset.app), fresh);
  }
  // Version numbers only compare within one app, so the history keeps each app's releases together.
  const order = Object.keys(APPS);
  history([...releases].sort((a, b) => order.indexOf(appOf(a)) - order.indexOf(appOf(b)) || newestFirst(a, b)), fresh);
}

function unavailable() {
  for (const box of document.querySelectorAll(".latest")) {
    box.textContent = "";
    box.append(link("See all downloads on GitHub", releasesPage, "button"));
  }
  const history = document.getElementById("history");
  history.textContent = "";
  history.append("The list could not be loaded just now. ", link("Read it on GitHub", releasesPage), ".");
}

async function load() {
  if (repo) for (const a of document.querySelectorAll("a.issue")) a.href = issueLink(a.dataset.title);
  if (!document.getElementById("history")) return; // the licence page has no downloads
  if (!repo) { show(PREVIEW); return; }
  try {
    const answer = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100");
    if (!answer.ok) throw new Error(answer.status);
    show(await answer.json());
  } catch (error) {
    unavailable();
  }
}

for (const button of document.querySelectorAll(".filter button")) {
  button.addEventListener("click", () => {
    const wanted = button.dataset.filter;
    for (const other of document.querySelectorAll(".filter button")) other.setAttribute("aria-pressed", String(other === button));
    for (const entry of document.querySelectorAll(".release")) entry.hidden = wanted !== "all" && entry.dataset.app !== wanted;
  });
}

load();
