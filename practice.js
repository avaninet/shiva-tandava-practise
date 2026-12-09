(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const stanzas = [...document.querySelectorAll(".stanza")];
  const letters = "abcd";
  const finalStanza = stanzas.length;
  const narrow = window.matchMedia("(max-width: 48rem), (max-width: 60rem) and (max-height: 30rem)");
  const indexLinks = [...document.querySelectorAll("[data-verse]")];
  const modebar = document.querySelector(".modebar");
  const answerPanel = get("answer");
  const mobileAnswer = get("mobile-answer");
  const scriptChoice = get("card-script");
  const englishCue = get("english-cue");
  const guide = get("guide");
  const guideLink = document.querySelector(".guide-link");
  const storagePrefix = "shiva-tandava:" + location.pathname + ":";
  let current = readRoute("#verse-1");
  let autoOpened = null;
  let displayedCard = null;

  function stored(key) {
    try { return localStorage.getItem(storagePrefix + key); }
    catch { return null; }
  }

  function remember(key, value) {
    try { localStorage.setItem(storagePrefix + key, value); }
    catch { /* The reader also works when browser storage is disabled. */ }
  }

  function route(mode, n, l = "a") {
    return "#" + mode + "/" + n + "/" + l;
  }

  function readRoute(raw) {
    const hash = raw.toLowerCase().replace(/^#line-(\d+)-([a-z])$/, "#read/$1/$2");
    const stanza = /^#verse-(\d+)$/.exec(hash);
    const full = /^#all(?:\/(\d+))?$/.exec(hash);
    const card = /^#(read|practise|finish|join)\/(\d+)(?:\/([a-z]))?$/.exec(hash);
    if (!stanza && !full && !card) return null;
    const mode = full ? "all" : card?.[1] || "read";
    const number = Number(stanza?.[1] || full?.[1] || card?.[2] || 1);
    const n = Math.max(1, Math.min(number, mode === "join" ? finalStanza - 1 : finalStanza));
    const requested = card?.[3] || "a";
    const l = mode === "finish" || mode === "join" ? "d" : (letters.includes(requested) ? requested : "a");
    let path = route(mode, n, l);
    if (stanza) path = "#verse-" + n;
    if (full) path = full[1] ? "#all/" + n : "#all";
    return { mode, n, l, path };
  }

  function applyCardOptions() {
    get("practice").dataset.script = scriptChoice.value;
    get("cue").classList.toggle("hide-english", !englishCue.checked);
    if (current.mode === "practise" && current.n === 1 && current.l === "a") {
      get("card-task").textContent = englishCue.checked ? "Begin the hymn from this image." : "Recite the opening pāda from memory.";
    }
  }

  function active(link, selected) {
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  function line(n, l) { return get("line-" + n + "-" + l); }
  function position(n, l) { return (n - 1) * 4 + letters.indexOf(l); }
  function address(i) { return { n: Math.floor(i / 4) + 1, l: letters[i % 4] }; }

  function addLine(container, row, part) {
    const block = document.createElement("div");
    block.className = "prompt-line";
    if (part === "cue" && !row.dataset.cue) {
      block.classList.add("whole-pada");
      const letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = "d";
      block.append(letter);
    }
    for (const script of ["dev", "roman"]) {
      const source = row.querySelector("." + script);
      const span = source.cloneNode(false);
      const value = row.dataset[part + (script === "dev" ? "Dev" : "")];
      // Keep the original word breaks within this half of the recall prompt.
      const start = part === "cue" ? 0 : source.textContent.length - value.length;
      let offset = -start;
      let last = 0;
      for (const node of source.childNodes) {
        if (node.nodeName === "WBR" && offset > 0 && offset < value.length) {
          span.append(value.slice(last, offset), node.cloneNode());
          last = offset;
        }
        offset += node.textContent.length;
      }
      span.append(value.slice(last));
      if (part === "cue") span.append(value ? " …" : "…");
      block.append(span);
    }
    container.append(block);
  }

  function studyLine(container, row) {
    const block = document.createElement("div");
    block.className = "transition-line";
    const unpack = row.querySelector(".unpack").cloneNode(true);
    unpack.open = false;
    unpack.querySelector(".rhythm-help").open = false;
    unpack.querySelector(".sense").classList.add("card-meaning");
    unpack.querySelector(".words a").remove();
    block.append(unpack);
    const comparison = row.querySelector(".recording-note");
    if (container === get("cue") && comparison) {
      const note = comparison.cloneNode(true);
      note.open = false;
      // A complete alternate passage can include the next pāda being tested.
      note.querySelectorAll(".alternative").forEach(passage => passage.remove());
      block.append(note);
    }
    container.append(block);
  }

  function paragraph(container, source) {
    const p = document.createElement("p");
    p.append(...source.cloneNode(true).childNodes);
    container.append(p);
  }

  function card(mode, n, l) {
    const cue = get("cue"), answer = get("answer-body");
    const row = line(n, l);
    const title = stanzas[n - 1].querySelector("h2").textContent;
    answerPanel.open = false;
    updateAnswerControls();
    cue.replaceChildren();
    answer.replaceChildren();
    let target = row;
    let context = route("read", n, l);
    let where = "Stanza " + n + " · Pāda " + l;
    let task;
    if (mode === "finish") {
      task = row.dataset.cue ? "Recite the stanza and supply the rest of its final pāda." : "Recite the stanza and supply the whole final pāda.";
      for (const letter of "abc") studyLine(cue, line(n, letter));
      addLine(cue, row, "cue");
      addLine(answer, row, "ending");
      paragraph(answer, stanzas[n - 1].querySelector(".interpretation p"));
    } else if (mode === "join") {
      where = "Stanzas " + n + "–" + (n + 1) + " · Transition";
      task = "Chant the closing pāda of stanza " + n + ". Continue straight into the first pāda of stanza " + (n + 1) + ".";
      studyLine(cue, row);
      target = line(n + 1, "a");
      studyLine(answer, target);
      context = route("read", n + 1, "a");
    } else {
      const i = position(n, l);
      if (i === 0) {
        task = "Recite the opening pāda from memory.";
        paragraph(cue, row.querySelector(".sense"));
      } else {
        const prev = address(i - 1);
        task = "Recite the pāda that follows stanza " + prev.n + ", pāda " + prev.l + ".";
        studyLine(cue, line(prev.n, prev.l));
      }
      studyLine(answer, row);
    }
    for (const note of target.querySelectorAll(".note")) {
      const copy = note.cloneNode(true);
      copy.open = false;
      answer.append(copy);
    }
    get("card-title").textContent = title;
    get("card-position").textContent = where;
    get("card-task").textContent = task;
    applyCardOptions();
    get("context").href = context;
  }

  function stepLink(id, dest) {
    const a = get(id);
    if (dest) {
      a.href = dest;
      a.removeAttribute("aria-disabled");
    } else {
      a.removeAttribute("href");
      a.setAttribute("aria-disabled", "true");
    }
  }

  function updateReadingLinks(n, l, exercise = "practise") {
    get("reader-tab").href = "#verse-" + n;
    get("practice-tab").href = route(exercise, n, l);
    for (const a of indexLinks) active(a, Number(a.dataset.verse) === n);
  }

  // Track a point just below the sticky bar. Changing the active stanza
  // replaces the current history entry so scrolling never adds a Back step.
  function trackHymn(saveOffset = false) {
    if (current.mode !== "all" || !location.hash.startsWith("#all")) return;
    const marker = modebar.offsetHeight + Math.min(150, innerHeight / 4);
    let n = 1;
    for (const stanza of stanzas) {
      if (stanza.getBoundingClientRect().top > marker) break;
      n = Number(stanza.dataset.number);
    }
    // On tall screens the last stanza can never reach the tracking point.
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1) n = finalStanza;
    if (n === current.n && !saveOffset) return;
    current.n = n;
    updateReadingLinks(n, "a");
    const top = stanzas[n - 1].getBoundingClientRect().top;
    const hash = n === 1 && top > marker ? "#all" : "#all/" + n;
    current.path = hash;
    remember("place", hash);
    history.replaceState({ hymnTop: top }, "", hash);
  }

  let pendingFrame = 0;
  function queueTracking() {
    if (current.mode !== "all" || pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      trackHymn();
    });
  }

  function render(focus) {
    const { mode, n, l } = current;
    const full = mode === "all";
    const reading = mode === "read" || full;
    const guideOpen = location.hash === "#guide";
    guide.open = guideOpen;
    const explicitPada = !guideOpen && current.path.startsWith("#read/");
    const target = line(n, l);
    if (autoOpened && (!explicitPada || !target.contains(autoOpened))) {
      autoOpened.open = false;
      autoOpened = null;
    }
    if (document.body.classList.contains("all-mode") !== full) get("contents").open = !full && !narrow.matches;
    document.body.classList.toggle("all-mode", full);
    document.body.classList.toggle("practising", !reading && !guideOpen);
    stanzas.forEach((stanza, index) => { stanza.hidden = !full && index !== n - 1; });
    get("reader").hidden = !reading;
    get("practice").hidden = reading;
    updateReadingLinks(n, l, reading ? "practise" : mode);
    get("all-tab").href = full || n === 1 ? "#all" : "#all/" + n;
    active(get("reader-tab"), mode === "read" && !guideOpen);
    active(get("all-tab"), full && !guideOpen);
    active(get("practice-tab"), !reading && !guideOpen);
    active(guideLink, guideOpen);
    for (const a of indexLinks) {
      const item = Number(a.dataset.verse);
      // The final stanza has an incoming transition, but no outgoing one.
      if (full) a.href = "#all/" + item;
      else if (reading) a.href = "#verse-" + item;
      else a.href = route(mode, mode === "join" ? Math.min(item, finalStanza - 1) : item, l);
    }
    for (const a of document.querySelectorAll("[data-exercise]")) {
      const exercise = a.dataset.exercise;
      const number = exercise === "join" ? Math.min(n, finalStanza - 1) : n;
      a.href = route(exercise, number, exercise === "practise" ? l : "d");
      active(a, mode === exercise);
    }
    // Opening and closing the guide should preserve the answer and word help.
    if (!reading && current.path !== displayedCard) card(mode, n, l);
    displayedCard = reading ? null : current.path;
    const byPada = mode === "practise";
    const i = byPada ? position(n, l) : n - 1;
    const total = byPada ? finalStanza * 4 : (mode === "join" ? finalStanza - 1 : finalStanza);
    function step(j) {
      if (j < 0 || j >= total) return null;
      if (reading) return "#verse-" + (j + 1);
      const to = byPada ? address(j) : { n: j + 1, l: "d" };
      return route(mode, to.n, to.l);
    }
    stepLink("previous", step(i - 1));
    stepLink("next", step(i + 1));
    get("place").textContent = (byPada ? "Pāda " : mode === "join" ? "Transition " : "Stanza ") + (i + 1) + " of " + total;
    let display = reading ? stanzas[n - 1].querySelector("h2") : get("card-title");
    if (explicitPada) {
      const unpack = target.querySelector(".unpack");
      if (!unpack.open) {
        unpack.open = true;
        autoOpened = unpack;
      }
      display = unpack.querySelector("summary");
    }
    if (full && !location.hash.startsWith("#all/")) display = get("full-title");
    let title = stanzas[n - 1].querySelector("h2").textContent;
    if (full) title = "Full hymn";
    if (byPada) title = "Practice · Stanza " + n + " · Pāda " + l;
    if (mode === "finish") title = "Finish the stanza · Stanza " + n;
    if (mode === "join") title = "Join stanzas " + n + "–" + (n + 1);
    if (guideOpen) title = "Pronunciation & sources";
    document.title = title + " · Shiva Tandava Stotram";
    if (guideOpen) {
      guide.querySelector("summary").focus({ preventScroll: true });
      guide.scrollIntoView({ block: "start" });
    } else if (focus || location.hash) {
      if (!get("route-message").hidden) display = get("route-message");
      display.focus({ preventScroll: true });
      if (display === get("route-message")) {
        display.scrollIntoView({ block: "start" });
        return;
      }
      if (full && Number.isFinite(history.state?.hymnTop)) {
        window.scrollBy(0, stanzas[n - 1].getBoundingClientRect().top - history.state.hymnTop);
      } else if (!reading) {
        get("practice").scrollIntoView({ block: "start" });
      } else if (explicitPada) {
        target.scrollIntoView({ block: "start" });
      } else {
        const section = display === get("full-title") ? get("study") : stanzas[n - 1];
        section.scrollIntoView({ block: "start" });
      }
    }
  }

  function updateAnswerControls() {
    const label = answerPanel.open ? "Hide answer" : "Reveal answer";
    answerPanel.querySelector("summary").textContent = label;
    mobileAnswer.textContent = label;
    mobileAnswer.setAttribute("aria-expanded", String(answerPanel.open));
  }

  mobileAnswer.addEventListener("click", () => { answerPanel.open = !answerPanel.open; });
  answerPanel.addEventListener("toggle", () => {
    updateAnswerControls();
    if (!answerPanel.open || !document.body.classList.contains("practising")) return;
    const answer = get("answer-body").getBoundingClientRect();
    const bottom = narrow.matches ? get("paging").getBoundingClientRect().top : innerHeight;
    const top = modebar.getBoundingClientRect().bottom;
    const shift = Math.min(answer.bottom - bottom + 12, answer.top - top - 12);
    if (shift > 0) window.scrollBy(0, shift);
  });
  document.addEventListener("keydown", event => {
    if (!document.body.classList.contains("practising") || about.open ||
        event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.isComposing || event.target.isContentEditable ||
        event.target.closest("input, textarea, select, dialog, footer, .index, .modebar, .mast")) return;
    if (event.key === " ") {
      if (event.target.closest("summary, button, a")) return;
      event.preventDefault();
      if (!event.repeat) answerPanel.open = !answerPanel.open;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const link = get(event.key === "ArrowLeft" ? "previous" : "next");
      event.preventDefault();
      if (!event.repeat && link.hasAttribute("href")) link.click();
    }
  });
  get("contents").open = !narrow.matches && readRoute(location.hash)?.mode !== "all";
  narrow.addEventListener("change", e => { get("contents").open = !e.matches && current.mode !== "all"; });
  get("contents").addEventListener("click", e => {
    const link = e.target.closest("a");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (narrow.matches || current.mode === "all") get("contents").open = false;
    if (link.hash === location.hash) {
      e.preventDefault();
      const section = get("practice").hidden ? stanzas[current.n - 1] : get("practice");
      section.querySelector("h2").focus({ preventScroll: true });
      section.scrollIntoView({ block: "start" });
    }
  });
  window.addEventListener("scroll", queueTracking, { passive: true });
  window.addEventListener("resize", queueTracking);
  document.addEventListener("click", e => {
    if (autoOpened && e.target.closest("summary") === autoOpened.querySelector("summary")) autoOpened = null;
    if (e.target.closest('a[href^="#"]')) trackHymn(true);
  }, true);
  guideLink.href = "#guide";
  guide.addEventListener("toggle", () => {
    if (guide.open && location.hash !== "#guide" && location.hash !== "#guide-start") {
      location.hash = "#guide";
    } else if (!guide.open && location.hash === "#guide") {
      history.replaceState(null, "", current.path);
      render(false);
    }
  });
  function skipIndex() {
    get("text").focus({ preventScroll: true });
    get("text").scrollIntoView({ block: "start" });
  }
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    if (location.hash === "#guide") {
      history.replaceState(null, "", current.path);
      render(false);
    }
    skipIndex();
  });
  const about = get("about-dialog");
  if (typeof about.showModal === "function") {
    const trigger = get("about-trigger");
    about.querySelector(".dialog-sheet").append(get("about-content"));
    get("about-info").hidden = true;
    get("about-link").hidden = true;
    trigger.hidden = false;
    trigger.addEventListener("click", () => {
      // Let the dialog restore focus on dismissal, before any later navigation.
      trigger.focus({ preventScroll: true });
      about.showModal();
      about.scrollTop = 0;
      get("about-title").focus({ preventScroll: true });
    });
    about.addEventListener("click", event => {
      if (event.target === about) about.close();
    });
    about.addEventListener("close", () => {
      if (location.hash === "#about-content") history.replaceState(null, "", current.path);
    });
  }

  function navigate(focus) {
    const hash = location.hash;
    const message = get("route-message");
    message.hidden = true;
    if (about.open && hash !== "#about-content") about.close();
    if (hash === "#text" || hash === "#study") {
      skipIndex();
      return;
    }
    if (hash === "#about-content") {
      if (get("about-info").hidden) get("about-trigger").click();
      else {
        get("about-info").open = true;
        get("about-title").focus();
      }
      return;
    }
    if (hash === "#guide-start" || hash === "#guide") {
      if (hash !== "#guide") history.replaceState(null, "", "#guide");
      render(focus);
      return;
    }
    const next = readRoute(hash || "#verse-1");
    if (!next) {
      message.textContent = "That link is unavailable. Showing stanza " + current.n + ".";
      message.hidden = false;
    } else current = next;
    if (hash && hash !== current.path) history.replaceState(null, "", current.path);
    if (hash && next) {
      get("resume").hidden = true;
      remember("place", current.path);
    }
    render(focus);
  }

  const saved = readRoute(stored("place") || "");
  if (saved || location.hash) document.body.classList.add("compact");
  if (saved && !location.hash && saved.path !== "#verse-1") {
    const resume = get("resume");
    resume.href = saved.path;
    resume.textContent = "Continue at stanza " + saved.n + " →";
    resume.hidden = false;
  }
  if (!saved && !location.hash) remember("place", "#verse-1");
  const script = stored("script");
  if (["both", "dev", "roman"].includes(script)) scriptChoice.value = script;
  englishCue.checked = stored("english") !== "off";
  get("card-options").addEventListener("change", () => {
    remember("script", scriptChoice.value);
    remember("english", englishCue.checked ? "on" : "off");
    applyCardOptions();
  });
  window.addEventListener("hashchange", () => navigate(true));
  document.body.classList.add("ready");
  if (["#text", "#study", "#about-content"].includes(location.hash)) render(false);
  navigate(false);
})();
