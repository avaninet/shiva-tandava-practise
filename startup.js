// Load navigation and colour preferences before the embedded fonts and text arrive.
const companion = (() => {
  "use strict";
  const get = id => document.getElementById(id);
  const letters = "abcd";
  const finalStanza = 17;
  const systemLight = window.matchMedia("(prefers-color-scheme: light)");
  const storagePrefix = "shiva-tandava:" + location.pathname + ":";

  function stored(key) {
    try { return localStorage.getItem(storagePrefix + key); }
    catch { return null; }
  }

  function remember(key, value) {
    try { localStorage.setItem(storagePrefix + key, value); }
    catch { /* The reader also works when browser storage is disabled. */ }
  }

  function route(mode, n, l = "a") {
    if (mode === "stanza" || mode === "recite") return "#" + mode + "/" + n;
    return "#" + mode + "/" + n + "/" + (mode === "join" ? "d" : l);
  }

  function readRoute(raw) {
    const hash = raw.toLowerCase().replace(/^#line-(\d+)-([a-z])$/, "#read/$1/$2");
    if (hash === "#recite/done") return {mode: "recite", n: finalStanza, l: "a", path: hash, done: true};
    const stanza = /^#(?:verse|stanza)-(\d+)$/.exec(hash);
    const full = /^#all(?:\/(\d+))?$/.exec(hash);
    // Keep saved D.1 ending cards useful after replacing them with whole-stanza recall.
    const card = /^#(read|rhythm|practise|stanza|join|recite)\/(\d+)(?:\/([a-z]))?$/.exec(
      hash.replace(/^#finish\//, "#stanza/").replace(/^#recite$/, "#recite/1"));
    if (!stanza && !full && !card) return null;
    const mode = full ? "all" : card?.[1] || "read";
    const n = Number(stanza?.[1] || full?.[1] || card?.[2] || 1);
    const last = mode === "join" ? finalStanza - 1 : finalStanza;
    const requested = card?.[3];
    if (n < 1 || n > last || (requested && !letters.includes(requested))) return null;
    if (mode === "join" && requested && requested !== "d") return null;
    // Older ending links include pāda d even though the new card covers the whole stanza.
    const legacyEnding = hash.startsWith("#finish/") && requested === "d";
    if ((mode === "stanza" || mode === "recite") && requested && !legacyEnding) return null;
    const l = mode === "join" ? "d" : mode === "stanza" ? "a" : requested || "a";
    let path = route(mode, n, l);
    if (stanza) path = "#verse-" + n;
    if (full) path = full[1] ? "#all/" + n : "#all";
    return { mode: mode === "rhythm" ? "read" : mode, n, l, path };
  }

  function theme(value) {
    const light = value === "light" || (value === "system" && systemLight.matches);
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document.querySelector('meta[name="theme-color"]').content = light ? "#f5f0e5" : "#1b2420";
  }

  function resumeLink(saved) {
    const resume = get("resume");
    resume.href = saved?.path || "#verse-1";
    if (stored("completed") === "yes" && saved?.path === "#recite/1") {
      resume.textContent = "Recite again →";
    } else if (!saved || saved.path === "#verse-1") {
      resume.textContent = "Start with stanza 1 →";
    } else {
      const label = saved.mode === "read" ? "Continue reading stanza " :
        saved.mode === "all" ? "Continue full hymn at stanza " :
        saved.mode === "recite" ? "Resume recitation at stanza " : "Resume practice at stanza ";
      resume.textContent = label + saved.n + " →";
    }
  }

  theme(stored("theme"));
  const saved = readRoute(stored("place") || "");
  const initial = readRoute(location.hash) || readRoute("#verse-1");

  function startBody() {
    const body = document.body;
    body.classList.add("starting");
    body.classList.toggle("compact", Boolean(location.hash || saved));
    body.classList.toggle("all-mode", initial.mode === "all");
    body.classList.toggle("practising", !["all", "read"].includes(initial.mode));
    // If the larger script fails, keep the static edition usable.
    window.addEventListener("DOMContentLoaded", () => {
      if (!body.classList.contains("starting")) return;
      body.className = "all-mode";
      document.querySelector(".modebar").inert = false;
      get("display-trigger").hidden = true;
      get("resume").href = "#stanza-1";
      get("resume").textContent = "Start with stanza 1 →";
      for (const stanza of document.querySelectorAll(".stanza")) stanza.hidden = false;
      get("reader").hidden = false;
      get("practice").hidden = true;
    }, { once: true });
  }

  function startNavigation() {
    resumeLink(saved);
    get("resume").hidden = Boolean(location.hash);
    const bar = document.querySelector(".modebar");
    bar.inert = true;
    get("display-trigger").hidden = false;
    const guide = ["#guide", "#guide-start"].includes(location.hash.toLowerCase());
    const active = guide ? document.querySelector(".guide-link") :
      get(initial.mode === "all" ? "all-tab" : initial.mode === "read" ? "reader-tab" : "practice-tab");
    get("all-tab").removeAttribute("aria-current");
    active.setAttribute("aria-current", "page");
  }

  return { get, letters, finalStanza, systemLight, storagePrefix, stored, remember,
    route, readRoute, theme, saved, resumeLink, startBody, startNavigation };
})();
