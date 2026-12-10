(() => {
  "use strict";
  const { get, letters, finalStanza, systemLight, storagePrefix, stored, remember,
    route, readRoute, theme, resumeLink } = companion;
  let saved = companion.saved;
  const stanzas = [...document.querySelectorAll(".stanza")];
  const transitions = [...document.querySelectorAll("[data-transition]")];
  const narrow = window.matchMedia("(max-width: 48rem), (max-width: 60rem) and (max-height: 30rem)");
  const indexLinks = [...document.querySelectorAll("[data-verse]")];
  const modebar = document.querySelector(".modebar");
  const readerTools = get("reader-tools");
  const answerPanel = get("answer");
  const mobileAnswer = get("mobile-answer");
  const scriptChoice = get("card-script");
  const englishCue = get("english-cue");
  const displayDialog = get("display-dialog");
  const openStrips = get("strips");
  const shareDialog = get("share-dialog");
  const guide = get("guide-panel");
  const guideLink = document.querySelector(".guide-link");
  let current = readRoute("#verse-1");
  let autoOpened = null;
  let displayedCard = null;

  const progressDialog = get("progress-dialog");
  const practiceGroups = new Map([["Pādas", []], ["Whole stanzas", []], ["Transitions", []]]);
  const cardNames = new Map();
  function registerCard(group, path, name) {
    practiceGroups.get(group).push(path);
    cardNames.set(path, name);
  }
  for (let n = 1; n <= finalStanza; n++) {
    for (const l of letters) registerCard("Pādas", route("practise", n, l), "Pāda " + n + l);
    registerCard("Whole stanzas", route("stanza", n), "Stanza " + n);
    if (n < finalStanza) registerCard("Transitions", route("join", n), "Transition " + n + " → " + (n + 1));
  }

  // Each card has its own key so ratings in different tabs can coexist.
  const ratingPrefix = storagePrefix + "rating:";
  const visitRatings = new Map();
  function ratingFor(path) {
    if (visitRatings.has(path)) return visitRatings.get(path);
    const rating = stored("rating:" + path);
    return rating === "got" || rating === "again" ? rating : null;
  }
  function ratingPath() {
    return current.mode === "recite" && !current.done ? route("stanza", current.n) : current.path;
  }
  function showRating() {
    const path = ratingPath();
    const value = ratingFor(path);
    get("rating-label").textContent = cardNames.get(path) + " · How did it go?";
    get("mark-got").setAttribute("aria-pressed", String(value === "got"));
    get("mark-again").setAttribute("aria-pressed", String(value === "again"));
    let status = value === "got" ? "Marked Got it." : value === "again" ? "Marked Again." : "";
    if (visitRatings.has(path)) status += " Saved for this visit only.";
    get("rating-status").textContent = status;
  }
  for (const [button, value] of [["mark-got", "got"], ["mark-again", "again"]]) {
    get(button).addEventListener("click", () => {
      const path = ratingPath();
      if (!answerPanel.open || !cardNames.has(path)) return;
      recordReview(value);
      try {
        localStorage.setItem(ratingPrefix + path, value);
        visitRatings.delete(path);
      } catch {
        visitRatings.set(path, value);
      }
      showRating();
    });
  }

  function againCards() {
    return [...cardNames.keys()].filter(path => ratingFor(path) === "again");
  }
  function refreshProgress() {
    const table = get("progress-counts");
    table.replaceChildren();
    let rated = 0;
    for (const [group, paths] of practiceGroups) {
      const row = document.createElement("tr");
      const header = document.createElement("th");
      header.scope = "row";
      header.textContent = group;
      row.append(header);
      const ratings = paths.map(ratingFor);
      rated += ratings.filter(Boolean).length;
      for (const value of ["got", "again", null]) {
        const cell = document.createElement("td");
        cell.textContent = String(ratings.filter(rating => rating === value).length);
        row.append(cell);
      }
      table.append(row);
    }
    const again = againCards();
    const reviewButton = get("review-again");
    const shuffleButton = get("shuffle-padas");
    if (!again.length && document.activeElement === reviewButton) shuffleButton.focus();
    reviewButton.hidden = reviewButton.disabled = !again.length;
    reviewButton.textContent = again.length ? "Review Again (" + again.length + ")" : "Review Again";
    shuffleButton.className = again.length ? "quiet" : "primary";
    const clearButton = get("clear-ratings");
    if (!rated) {
      if (document.activeElement === clearButton || get("clear-ratings-confirm").contains(document.activeElement)) {
        shuffleButton.focus();
      }
      clearPrompt(false);
    }
    clearButton.hidden = !rated;
    get("progress-intro").textContent = !rated ?
      "Reveal an answer and mark Got it or Again to start tracking your practice." :
      again.length ? "Review the cards you marked Again, or try the pādas in a different order." :
      "All your rated cards are marked Got it. Try a shuffled pass through the pādas.";

    get("again-list").hidden = !again.length;
    const list = get("again-cards");
    list.replaceChildren();
    for (const path of again) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = path;
      link.textContent = cardNames.get(path);
      link.addEventListener("click", event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        openPractice(path, null);
      });
      item.append(link);
      list.append(item);
    }
    get("progress-storage").textContent = visitRatings.size ?
      "Browser storage is unavailable for some ratings. Those ratings last for this visit." :
      "Ratings are saved on this browser when storage is available.";
  }

  function clearPrompt(open) {
    get("clear-ratings-confirm").hidden = !open;
    get("clear-ratings").setAttribute("aria-expanded", String(open));
  }
  get("clear-ratings").addEventListener("click", () => {
    clearPrompt(true);
    get("clear-ratings-status").textContent = "";
    get("keep-ratings").focus();
  });
  get("keep-ratings").addEventListener("click", () => {
    clearPrompt(false);
    get("clear-ratings").focus();
  });
  get("confirm-clear").addEventListener("click", () => {
    if (get("clear-ratings-confirm").hidden) return;
    let cleared = true;
    for (const path of cardNames.keys()) {
      try { localStorage.removeItem(ratingPrefix + path); }
      catch { cleared = false; }
    }
    visitRatings.clear();
    clearPrompt(false);
    if (cardNames.has(ratingPath())) showRating();
    setProgressHeading("");
    refreshProgress();
    get("clear-ratings-status").textContent = cleared ? "All ratings cleared." :
      "This visit’s ratings were cleared. Some saved ratings may remain because browser storage could not be cleared.";
    get(get("clear-ratings").hidden ? "shuffle-padas" : "clear-ratings").focus();
  });

  function setProgressHeading(recap) {
    get("progress-title").textContent = recap ? "Review complete" : "Practice progress";
    get("review-recap").textContent = recap;
    get("review-recap").hidden = !recap;
    get("progress-intro").hidden = Boolean(recap);
  }
  function openProgress(recap = "") {
    clearPrompt(false);
    get("clear-ratings-status").textContent = "";
    setProgressHeading(recap);
    refreshProgress();
    showDialog(progressDialog);
  }
  get("progress-open").addEventListener("click", () => openProgress());
  window.addEventListener("storage", event => {
    if (event.key !== null && !event.key.startsWith(ratingPrefix)) return;
    if (progressDialog.open) refreshProgress();
    if (cardNames.has(ratingPath())) showRating();
  });

  function openPractice(path, review) {
    if (progressDialog.open) closeDialog(progressDialog);
    const state = review ? { review } : null;
    if (location.hash === path) history.replaceState(state, "", path);
    else history.pushState(state, "", path);
    displayedCard = null;
    navigate(true);
  }
  function startReview(kind, paths) {
    if (!paths.length) return;
    const knownAtStart = paths.filter(path => ratingFor(path) === "got");
    openPractice(paths[0], { kind, paths, knownAtStart, results: {} });
  }
  get("review-again").addEventListener("click", () => startReview("again", againCards()));
  get("shuffle-padas").addEventListener("click", () => {
    const paths = [...practiceGroups.get("Pādas")];
    for (let i = paths.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [paths[i], paths[j]] = [paths[j], paths[i]];
    }
    startReview("shuffle", paths);
  });
  function currentReview() {
    const review = history.state?.review;
    return review && ["again", "shuffle"].includes(review.kind) && Array.isArray(review.paths) &&
      review.paths.length <= cardNames.size && review.paths.includes(current.path) &&
      review.paths.every(path => cardNames.has(path)) ? review : null;
  }
  // Store each revealed card once in the review's history entry. A later rating
  // updates that entry, so paging back and re-rating still counts one card.
  function recordReview(mark = "seen") {
    const review = currentReview();
    if (!review || !answerPanel.open) return;
    const results = review.results || {};
    const previous = results[current.path];
    if (previous === mark || (previous && mark === "seen")) return;
    const knownAtStart = review.knownAtStart || review.paths.filter(path => ratingFor(path) === "got");
    const updated = { ...review, knownAtStart, results: { ...results, [current.path]: mark } };
    history.replaceState({ ...history.state, review: updated }, "", current.path);
  }
  get("finish-review").addEventListener("click", () => {
    recordReview();
    const review = currentReview();
    if (!review) return;
    const results = Object.entries(review.results || {});
    const moved = results.filter(([path, mark]) => mark === "got" &&
      !review.knownAtStart?.includes(path) && ratingFor(path) === "got").length;
    const count = review.paths.length;
    const recap = results.length + " of " + count + (count === 1 ? " card reviewed" : " cards reviewed") +
      " · " + moved + " moved to Got it";
    history.replaceState(null, "", current.path);
    render(false);
    get("progress-open").focus();
    openProgress(recap);
  });

  function applyTheme() { theme(get("theme").value); }

  function applyDisplay() {
    document.body.dataset.script = scriptChoice.value;
    document.body.dataset.size = get("size").value;
    document.body.classList.toggle("no-translation", !get("translations").checked);
    applyTheme();
    applyCardOptions();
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

  function studyLine(container, row) {
    const block = document.createElement("div");
    block.className = "transition-line";
    const original = row.querySelector(".line-original").cloneNode(true);
    original.querySelector(".sense").classList.add("card-meaning");
    const unpack = row.querySelector(".unpack").cloneNode(true);
    unpack.removeAttribute("id");
    unpack.open = false;
    block.append(original, unpack);
    const comparison = row.querySelector(".recording-note");
    if (container === get("cue") && current.mode === "practise" && comparison) {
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

  function explain(unit) {
    const scan = unit.closest(".scan");
    const units = [...scan.querySelectorAll(".unit")];
    for (const other of units) {
      other.tabIndex = other === unit ? 0 : -1;
      other.setAttribute("aria-pressed", String(other === unit));
    }
    const weight = unit.classList.contains("heavy") ? "Heavy" : "Light";
    scan.querySelector(".explanation").textContent = (units.indexOf(unit) + 1) + " · " + weight + ". " + unit.dataset.why;
  }

  function prepareStrip(panel) {
    const units = [...panel.querySelectorAll(".unit")];
    for (const unit of units) unit.disabled = false;
    // Start with the first cluster, a particularly useful case for beginners.
    explain(panel.querySelector("[data-cluster]") || units[0]);
  }

  const hintTargets = get("hint-targets");
  const hintButton = get("next-hint");
  const stages = ["Rhythm", "First two syllables", "First half", "Whole pāda"];
  let targets = [];
  let selected = 0;
  let level = 0;

  function lineName(row) {
    return row.closest(".stanza").dataset.number + row.dataset.letter;
  }

  function showWeights(row) {
    // Create the marks independently, with no answer text in accessible labels.
    const grid = get("weight-hint").querySelector(".hint-grid");
    grid.replaceChildren();
    grid.className = "hint-grid " + row.querySelector(".unit-grid").className;
    for (const source of row.querySelectorAll(".unit-group")) {
      const group = document.createElement("span");
      group.className = "unit-group hint-group";
      for (const unit of source.querySelectorAll(".unit")) {
        const mark = document.createElement("span");
        const heavy = unit.classList.contains("heavy");
        mark.className = heavy ? "heavy" : "light";
        mark.setAttribute("role", "img");
        mark.setAttribute("aria-label", heavy ? "Heavy" : "Light");
        group.append(mark);
      }
      grid.append(group);
    }
  }

  function showOpening(row, count) {
    // Count complete, validated units but keep the spaces from the printed line.
    const units = [...row.querySelectorAll(".unit")];
    for (const [script, lang] of [["dev", "sa"], ["roman", "sa-Latn"]]) {
      const source = row.querySelector("." + script);
      if (count === units.length) {
        get("hint-text").append(source.cloneNode(true));
        continue;
      }
      const length = units.slice(0, count).reduce((sum, unit) =>
        sum + unit.querySelector('[lang="' + lang + '"]').textContent.length, 0);
      let prefix = "";
      for (const ch of source.textContent) {
        prefix += ch;
        if (prefix.replace(/ /g, "").length === length) break;
      }
      const span = source.cloneNode(false);
      span.textContent = prefix + "…";
      get("hint-text").append(span);
    }
  }

  function changeHint(nextLevel, index = selected) {
    selected = index;
    level = nextLevel;
    const row = targets[index];
    const name = lineName(row);
    const limit = targets.length === 1 ? 3 : 4;
    const buttons = [...hintTargets.querySelectorAll("button")];
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    get("hint-body").hidden = !level;
    get("clear-hints").hidden = !level;
    get("hint-text").replaceChildren();
    const moveFocus = level === limit && document.activeElement === hintButton;
    if (moveFocus) get("clear-hints").focus({ preventScroll: true });
    hintButton.disabled = level === limit;
    hintButton.textContent = level === limit ? "All hints shown" :
      ["Show rhythm", "Show first two syllables", "Show first half", "Show pāda " + name][level];
    if (!level) {
      get("hint-stage").textContent = "";
      get("weight-hint").querySelector(".hint-grid").replaceChildren();
      return;
    }
    showWeights(row);
    get("hint-stage").textContent = name + " · " + stages[level - 1];
    const size = row.querySelectorAll(".unit").length;
    if (level > 1) showOpening(row, [0, 0, 2, size / 2, size][level]);
    get("hint-body").scrollIntoView({block: "nearest"});
  }

  function setTargets(rows) {
    targets = rows;
    hintTargets.replaceChildren();
    hintTargets.hidden = rows.length === 1;
    if (rows.length > 1) {
      const label = document.createElement("span");
      label.textContent = "Hint for";
      hintTargets.append(label);
      rows.forEach((row, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = lineName(row);
        button.setAttribute("aria-keyshortcuts", String(i + 1));
        button.addEventListener("click", () => { if (selected !== i) changeHint(0, i); });
        hintTargets.append(button);
      });
    }
    changeHint(0, 0);
  }

  hintButton.addEventListener("click", () => {
    if (!hintButton.disabled && !answerPanel.open) changeHint(level + 1);
  });
  get("clear-hints").addEventListener("click", () => {
    changeHint(0);
    hintButton.focus({preventScroll: true});
  });

  function answerLine(answer, row, multiple) {
    if (multiple) {
      const label = document.createElement("h3");
      label.className = "answer-label";
      label.textContent = "Pāda " + lineName(row);
      answer.append(label);
    }
    studyLine(answer, row);
    const panel = row.querySelector(".rhythm-help").cloneNode(true);
    panel.removeAttribute("id");
    panel.open = openStrips.checked;
    prepareStrip(panel);
    answer.append(panel);
    for (const note of row.querySelectorAll(".note")) {
      const copy = note.cloneNode(true);
      copy.open = false;
      answer.append(copy);
    }
  }

  const checkpoints = get("checkpoints");
  for (let n = 1; n <= finalStanza; n++) {
    const link = document.createElement("a");
    link.href = route("recite", n);
    link.textContent = String(n);
    link.setAttribute("aria-label", "Check stanza " + n);
    checkpoints.append(link);
  }

  function card(mode, n, l) {
    const cue = get("cue"), answer = get("answer-body");
    get("card-position").hidden = mode === "stanza";
    const run = mode === "recite", done = Boolean(current.done);
    answerPanel.open = false;
    cue.replaceChildren();
    answer.replaceChildren();
    get("recall").hidden = done;
    get("run-complete").hidden = !done;
    get("finish-run").hidden = !run;
    get("context-next").hidden = mode !== "join";
    get("practice-keys").hidden = done;
    checkpoints.hidden = !run || done;
    if (done) {
      get("card-position").textContent = "Full recitation";
      get("card-title").textContent = "Recitation complete";
      get("card-task").textContent = "To revisit a passage, open the full hymn and choose a stanza.";
      return;
    }

    const row = line(n, l);
    let rows = [row];
    let title = stanzas[n - 1].querySelector("h2").textContent;
    let where = "Stanza " + n + " · Pāda " + l;
    let task;
    const context = get("context");
    context.href = route("read", n, l);
    context.textContent = "Read in context →";
    if (mode === "stanza" || run) {
      rows = [...letters].map(letter => line(n, letter));
      context.href = "#verse-" + n;
      context.textContent = "Read stanza " + n + " →";
      if (run) {
        title = "Full recitation";
        where = "Stanza " + n + " of " + finalStanza;
        task = "Recite all 17 stanzas from memory. Keep going without tapping. Choose a number only if you want a hint or to check a stanza.";
        [...checkpoints.querySelectorAll("a")].forEach((a, i) => active(a, i + 1 === n));
      } else {
        title = "Stanza " + n + " of " + finalStanza;
        task = "Recite all four pādas in order, then check the whole stanza.";
      }
    } else if (mode === "join") {
      where = "Transition " + n + " of " + (finalStanza - 1);
      title = "Stanza " + n + " to " + (n + 1);
      task = "Begin with " + n + "c below. From memory, continue through " + n + "d and straight into " + (n + 1) + "a.";
      studyLine(cue, line(n, "c"));
      rows = [row, line(n + 1, "a")];
      context.textContent = "Read " + n + "d →";
      get("context-next").href = route("read", n + 1, "a");
      get("context-next").textContent = "Read " + (n + 1) + "a →";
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
    }
    showRating();
    setTargets(rows);
    for (const target of rows) answerLine(answer, target, rows.length > 1);
    if (rows.length === 4) paragraph(answer, stanzas[n - 1].querySelector(".interpretation p"));
    get("card-title").textContent = title;
    get("card-position").textContent = where;
    get("card-task").textContent = task;
    updateAnswerControls();
    applyCardOptions();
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
    const marker = modebar.offsetHeight + readerTools.offsetHeight + Math.min(150, innerHeight / 4);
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
    const { mode, l } = current;
    const n = current.done ? 1 : current.n;
    const full = mode === "all";
    const reading = mode === "read" || full;
    const guideOpen = location.hash === "#guide";
    guide.open = guideOpen;
    const showRhythm = current.path.startsWith("#rhythm/");
    const explicitPada = !guideOpen && (showRhythm || current.path.startsWith("#read/"));
    const target = line(n, l);
    if (autoOpened && (!explicitPada || !target.contains(autoOpened) || showRhythm !== autoOpened.classList.contains("rhythm-help"))) {
      autoOpened.open = false;
      autoOpened = null;
    }
    if (document.body.classList.contains("all-mode") !== full) get("contents").open = !full && !narrow.matches;
    document.body.classList.toggle("all-mode", full);
    document.body.classList.toggle("reciting", mode === "recite");
    document.body.classList.toggle("run-done", Boolean(current.done));
    document.body.classList.toggle("reading", reading);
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
    const joining = mode === "join";
    get("stanza-index").hidden = joining;
    get("join-index").hidden = !joining;
    get("index-label").textContent = joining ? "Transitions" : "Stanzas";
    for (const a of transitions) active(a, joining && Number(a.dataset.transition) === n);
    for (const a of indexLinks) {
      const item = Number(a.dataset.verse);
      if (full) a.href = "#all/" + item;
      else if (reading) a.href = "#verse-" + item;
      else a.href = route(mode, item, "a");
    }
    for (const a of document.querySelectorAll("[data-exercise]")) {
      const exercise = a.dataset.exercise;
      let number = exercise === "join" ? Math.min(n, finalStanza - 1) : n;
      if (exercise === "recite" && (mode !== "recite" || current.done)) number = 1;
      a.href = route(exercise, number, l);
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
    const review = currentReview();
    const reviewIndex = review ? review.paths.indexOf(current.path) : -1;
    stepLink("previous", review ? review.paths[reviewIndex - 1] : step(i - 1));
    stepLink("next", review ? review.paths[reviewIndex + 1] : step(i + 1));
    const lastReviewCard = Boolean(review && reviewIndex === review.paths.length - 1);
    get("next").hidden = lastReviewCard;
    get("finish-review").hidden = !lastReviewCard;
    get("session-label").hidden = !review;
    if (review) get("session-label").textContent = (review.kind === "again" ? "Again" : "Shuffled pādas") +
      " · " + (reviewIndex + 1) + " of " + review.paths.length;
    get("place").textContent = (byPada ? "Pāda " : mode === "join" ? "Transition " : "Stanza ") + (i + 1) + " of " + total;
    get("place").hidden = Boolean(review);
    let display = reading ? stanzas[n - 1].querySelector("h2") : get("card-title");
    if (explicitPada) {
      const panel = target.querySelector(showRhythm ? ".rhythm-help" : ".unpack");
      if (!panel.open) {
        panel.open = true;
        autoOpened = panel;
      }
      display = target.querySelector(showRhythm ? '[data-toggle="rhythm-help"]' : '[data-toggle="unpack"]');
    }
    if (reading) syncReaderTools();
    measureBars();
    if (full && !location.hash.startsWith("#all/")) display = get("full-title");
    let title = stanzas[n - 1].querySelector("h2").textContent;
    if (full) title = "Full hymn";
    if (byPada) title = "Practice · Stanza " + n + " · Pāda " + l;
    if (mode === "stanza") title = "Whole stanza · Stanza " + n;
    if (mode === "recite") title = current.done ? "Recitation complete" : "Full recitation · Stanza " + n;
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
    const check = current.mode === "recite" ? "Check stanza " + current.n : "Reveal answer";
    const label = answerPanel.open ? "Hide answer" : check;
    get("hints").hidden = answerPanel.open;
    answerPanel.querySelector("summary").textContent = label;
    mobileAnswer.textContent = label;
    mobileAnswer.setAttribute("aria-expanded", String(answerPanel.open));
    const pick = targets.length > 1 ? "1–" + targets.length + " to choose a pāda · " : "";
    get("practice-keys").textContent = answerPanel.open ?
      "G for Got it · A for Again · Esc to hide · ← and → to move" :
      pick + "H for a hint · Space to reveal · Esc to clear hints · ← and → to move";
  }

  mobileAnswer.addEventListener("click", () => { answerPanel.open = !answerPanel.open; });
  answerPanel.addEventListener("toggle", () => {
    if (answerPanel.open && level) changeHint(0);
    updateAnswerControls();
    if (!answerPanel.open || !document.body.classList.contains("practising")) return;
    recordReview();
    const answer = get("answer-body").getBoundingClientRect();
    const bottom = narrow.matches ? get("paging").getBoundingClientRect().top : innerHeight;
    const top = modebar.getBoundingClientRect().bottom;
    const shift = Math.min(answer.bottom - bottom + 12, answer.top - top - 12);
    if (shift > 0) window.scrollBy(0, shift);
  });
  document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (location.hash === "#guide" || about.open || displayDialog.open || shareDialog.open || progressDialog.open ||
        event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && !["h", "g", "a"].includes(key)) ||
        event.isComposing || event.target.isContentEditable ||
        event.target.closest("input, textarea, select, dialog, footer, .index, .modebar, .mast")) return;
    if (current.done) return;
    if (!["read", "all"].includes(current.mode)) {
      if (event.key === "Escape" && (answerPanel.open || level)) {
        event.preventDefault();
        const inAnswer = answerPanel.contains(event.target);
        if (answerPanel.open) answerPanel.open = false;
        else changeHint(0);
        if (inAnswer || get("hints").contains(event.target)) get("card-title").focus();
        return;
      }
      if (answerPanel.open && (key === "g" || key === "a")) {
        event.preventDefault();
        if (!event.repeat) get(key === "g" ? "mark-got" : "mark-again").click();
        return;
      }
      if (!answerPanel.open && key === "h") {
        event.preventDefault();
        if (!event.repeat && !hintButton.disabled) hintButton.click();
        return;
      }
      if (!answerPanel.open && targets.length > 1 && /^[1-4]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        if (index < targets.length && index !== selected) {
          event.preventDefault();
          changeHint(0, index);
        }
        return;
      }
    }
    const unit = event.target.closest(".unit");
    if (unit && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const units = [...unit.closest(".scan").querySelectorAll(".unit")];
      const i = event.key === "Home" ? 0 : event.key === "End" ? units.length - 1 :
        units.indexOf(unit) + (event.key === "ArrowLeft" ? -1 : 1);
      if (units[i]) {
        explain(units[i]);
        units[i].focus();
      }
      return;
    }
    if (current.mode === "all") return;
    if (event.key === " ") {
      if (current.mode === "read") return;
      if (event.target.closest("summary, button, a")) return;
      event.preventDefault();
      if (!event.repeat) answerPanel.open = !answerPanel.open;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const link = get(event.key === "ArrowLeft" ? "previous" : "next");
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === "ArrowRight" && !get("finish-review").hidden) get("finish-review").click();
      else if (link.hasAttribute("href")) link.click();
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
  function plainClick(event) {
    return !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey &&
      !event.shiftKey && !event.button;
  }

  // A practice session is a single history entry. Exercise and index links still
  // navigate normally, as do the previous and next links in the reader.
  for (const id of ["previous", "next"]) {
    const link = get(id);
    link.addEventListener("click", event => {
      if (!plainClick(event) || !link.hasAttribute("href") || get("practice").hidden || current.done) return;
      event.preventDefault();
      recordReview();
      history.replaceState(currentReview() ? history.state : null, "", link.hash);
      navigate(true);
    });
  }

  let skipAfterGuide = false;
  function openGuide() {
    if (location.hash !== "#guide") {
      history.pushState({ guideFrom: current.path }, "", "#guide");
    }
    navigate(true);
  }

  function closeGuide(skip = false) {
    if (history.state?.guideFrom) {
      skipAfterGuide = skip;
      history.back();
    } else {
      // A direct visit has no in-app Back destination.
      history.replaceState(null, "", current.path);
      navigate(true);
      if (skip) skipIndex();
    }
  }

  guideLink.href = "#guide";
  guideLink.addEventListener("click", event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    openGuide();
  });
  guide.addEventListener("toggle", () => {
    if (guide.open && location.hash !== "#guide") openGuide();
    else if (!guide.open && location.hash === "#guide") closeGuide();
  });
  function skipIndex() {
    get("text").focus({ preventScroll: true });
    get("text").scrollIntoView({ block: "start" });
  }
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    if (location.hash === "#guide") closeGuide(true);
    else skipIndex();
  });
  const about = get("about-dialog");
  if (typeof about.showModal === "function") {
    const trigger = get("about-trigger");
    about.querySelector(".dialog-sheet").append(get("about-body"));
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

  // The toolbar stays below the mode switch as the user scrolls long passages.
  function measureBars() {
    const root = document.documentElement.style;
    root.setProperty("--mode-height", modebar.offsetHeight + "px");
    root.setProperty("--tools-height", readerTools.offsetHeight + "px");
  }
  if (typeof ResizeObserver !== "undefined") {
    const bars = new ResizeObserver(measureBars);
    bars.observe(modebar);
    bars.observe(readerTools);
  } else window.addEventListener("resize", measureBars);

  const bulkControls = [...readerTools.querySelectorAll("[data-bulk]")];
  const groups = new Map(bulkControls.map(button => {
    const selector = "." + button.dataset.bulk;
    const byStanza = stanzas.map(stanza => [...stanza.querySelectorAll(selector)]);
    return [button, {byStanza, all: byStanza.flat()}];
  }));

  function scopedPanels(button) {
    const group = groups.get(button);
    return current.mode === "all" ? group.all : group.byStanza[current.n - 1];
  }

  function syncReaderTools() {
    if (get("reader").hidden) return;
    const full = current.mode === "all";
    const scope = full ? "Full hymn" : "Stanza " + current.n;
    for (const button of bulkControls) {
      const panels = scopedPanels(button);
      const expanded = panels.every(panel => panel.open);
      const action = expanded ? "Collapse all " : "Expand all ";
      const name = action + (button.dataset.bulk === "unpack" ? "words" : "rhythm strips");
      if (button.textContent !== name) button.textContent = name;
      button.setAttribute("aria-label", name + " · " + scope);
      button.setAttribute("aria-expanded", String(expanded));
    }
  }

  for (const button of bulkControls) {
    button.addEventListener("click", () => {
      const panels = scopedPanels(button);
      const expand = !panels.every(panel => panel.open);
      const top = readerTools.getBoundingClientRect().bottom;
      const scope = current.mode === "all" ? get("reader") : stanzas[current.n - 1];
      const anchor = [...scope.querySelectorAll(".line")].find(row => row.getBoundingClientRect().bottom > top);
      const before = anchor?.getBoundingClientRect().top;
      if (panels.includes(autoOpened)) autoOpened = null;
      for (const panel of panels) panel.open = expand;
      syncReaderTools();
      // Retain the same pāda under the toolbar when earlier lines change height.
      if (anchor && before < innerHeight) {
        const after = anchor.getBoundingClientRect();
        const wanted = before < top && !expand ? top : before;
        window.scrollBy(0, after.top - wanted);
      }
    });
  }

  for (const panel of document.querySelectorAll("#reader .rhythm-help")) prepareStrip(panel);
  for (const control of document.querySelectorAll("[data-toggle]")) {
    const panel = control.closest(".line").querySelector("." + control.dataset.toggle);
    panel.id = control.dataset.toggle + "-" + lineName(control.closest(".line"));
    control.setAttribute("aria-controls", panel.id);
    const sync = () => {
      control.setAttribute("aria-expanded", String(panel.open));
      syncReaderTools();
    };
    panel.addEventListener("toggle", sync);
    control.addEventListener("click", () => {
      if (panel === autoOpened) autoOpened = null;
      panel.open = !panel.open;
      sync();
    });
  }
  document.addEventListener("click", e => {
    const unit = e.target.closest(".unit");
    if (unit) explain(unit);
  });

  function navigate(focus) {
    const hash = location.hash.toLowerCase();
    if (progressDialog.open) closeDialog(progressDialog);
    if (shareDialog.open) closeDialog(shareDialog);
    if (displayDialog.open) closeDialog(displayDialog);
    const message = get("route-message");
    message.hidden = true;
    if (about.open && hash !== "#about-content") about.close();
    if (hash === "#text" || hash === "#study") {
      skipIndex();
      return;
    }
    if (hash === "#about-content" || hash === "#about-body") {
      if (location.hash !== "#about-content") history.replaceState(null, "", "#about-content");
      if (get("about-info").hidden) get("about-trigger").click();
      else {
        get("about-info").open = true;
        get("about-title").focus();
      }
      return;
    }
    if (hash === "#guide-start" || hash === "#guide") {
      if (location.hash !== "#guide") history.replaceState(null, "", "#guide");
      current = readRoute(history.state?.guideFrom || "") || current;
      render(focus);
      return;
    }
    const next = readRoute(hash || "#verse-1");
    if (!next) {
      // Preserve a distinct entry for a bad in-app link. Back can then dismiss
      // the message even if the underlying practice card did not change.
      current = readRoute(history.state?.fallback || "") || current;
      message.textContent = "That link is unavailable. Showing stanza " + current.n + ".";
      message.hidden = false;
      if (focus) history.replaceState({ fallback: current.path }, "", location.hash);
      else history.replaceState(null, "", current.path);
    } else {
      current = next;
      if (hash && location.hash !== current.path) history.replaceState(null, "", current.path);
    }
    if (!hash && focus) {
      saved = readRoute(stored("place") || "");
      resumeLink(saved);
    }
    document.body.classList.toggle("compact", Boolean(hash || saved));
    get("resume").hidden = Boolean(hash);
    if (hash && next) {
      remember("place", current.done ? "#recite/1" : current.path);
      remember("completed", current.done ? "yes" : "no");
    }
    render(focus);
    if (skipAfterGuide) {
      skipAfterGuide = false;
      skipIndex();
    }
  }

  if (!saved && !location.hash) remember("place", "#verse-1");
  const choices = { script: scriptChoice, theme: get("theme"), size: get("size") };
  const switches = { english: englishCue, translations: get("translations"), strips: openStrips };
  for (const [key, select] of Object.entries(choices)) {
    const value = stored(key);
    if (value && [...select.options].some(option => option.value === value)) select.value = value;
  }
  for (const [key, box] of Object.entries(switches)) {
    const value = stored(key);
    if (value !== null) box.checked = value === "on";
  }
  function setStripDefaults() {
    if (autoOpened?.classList.contains("rhythm-help")) autoOpened = null;
    for (const panel of document.querySelectorAll(".rhythm-help")) panel.open = openStrips.checked;
    syncReaderTools();
  }
  setStripDefaults();
  applyDisplay();
  systemLight.addEventListener("change", applyTheme);
  displayDialog.addEventListener("change", e => {
    for (const [key, select] of Object.entries(choices)) remember(key, select.value);
    for (const [key, box] of Object.entries(switches)) remember(key, box.checked ? "on" : "off");
    if (e.target === openStrips) setStripDefaults();
    applyDisplay();
  });
  function resetPrompt(show) {
    get("reset-confirm").hidden = !show;
    get("reset-start").setAttribute("aria-expanded", String(show));
    get("reset-status").textContent = "";
  }
  get("reset-start").addEventListener("click", () => {
    resetPrompt(true);
    get("reset-cancel").focus();
  });
  get("reset-cancel").addEventListener("click", () => {
    resetPrompt(false);
    get("reset-start").focus();
  });
  get("reset-apply").addEventListener("click", () => {
    let cleared = true;
    // Only remove this edition's settings. Ratings have their own keys.
    for (const key of ["place", "completed", ...Object.keys(choices), ...Object.keys(switches)]) {
      try { localStorage.removeItem(storagePrefix + key); }
      catch { cleared = false; }
    }
    saved = null;
    resumeLink(null);
    scriptChoice.value = "both";
    get("size").value = "normal";
    get("theme").value = "dark";
    get("translations").checked = englishCue.checked = true;
    openStrips.checked = false;
    setStripDefaults();
    applyDisplay();
    resetPrompt(false);
    get("reset-status").textContent = cleared ? "Preferences and saved place reset." :
      "Defaults restored for this visit. Browser storage is unavailable.";
    get("reset-start").focus();
  });

  function showDialog(dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.open = true;
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.open = false;
  }

  for (const dialog of [displayDialog, shareDialog, progressDialog]) {
    dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target.closest("form")) {
        event.preventDefault();
        closeDialog(dialog);
      }
    });
  }

  const displayTrigger = get("display-trigger");
  displayTrigger.hidden = false;
  displayTrigger.addEventListener("click", () => {
    resetPrompt(false);
    showDialog(displayDialog);
  });
  // Never share a local file path. The two buttons always target the published edition.
  const published = document.querySelector('link[rel="canonical"]').href;
  const shareUrl = get("share-url");
  let shareAddress;
  function setShareRoute(mode) {
    shareUrl.value = published + "#" + mode + "/" + shareAddress;
    get("share-words").setAttribute("aria-pressed", String(mode === "read"));
    get("share-rhythm").setAttribute("aria-pressed", String(mode === "rhythm"));
    get("copy-status").textContent = "";
  }
  get("share-words").addEventListener("click", () => setShareRoute("read"));
  get("share-rhythm").addEventListener("click", () => setShareRoute("rhythm"));
  for (const button of document.querySelectorAll("[data-share]")) {
    button.addEventListener("click", () => {
      shareAddress = button.dataset.share;
      get("share-title").textContent = "Link to pāda " + shareAddress.replace("/", "");
      const row = button.closest(".line");
      setShareRoute(row.querySelector(".rhythm-help").open && !row.querySelector(".unpack").open ? "rhythm" : "read");
      button.focus({ preventScroll: true });
      showDialog(shareDialog);
    });
  }
  get("copy-link").addEventListener("click", async () => {
    const value = shareUrl.value;
    let copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch { /* Selecting the URL also works on local files and restricted browsers. */ }
    if (!shareDialog.open || shareUrl.value !== value) return;
    if (!copied) {
      shareUrl.focus();
      shareUrl.select();
    }
    get("copy-status").textContent = copied ? "Link copied." : "Link selected. Use your device’s Copy command.";
  });

  // Card paging can end on the same address that launched a review.
  // A same-address Back/Forward step emits popstate without hashchange.
  window.addEventListener("popstate", event => {
    if (!event.state?.fallback) get("route-message").hidden = true;
    if (location.hash === current.path && (!get("session-label").hidden || event.state?.review)) {
      displayedCard = null;
      navigate(true);
    }
  });
  window.addEventListener("hashchange", () => navigate(true));
  document.body.classList.add("ready");
  document.body.classList.toggle("starting", false);
  modebar.inert = false;
  if (["#text", "#study", "#about-content", "#about-body"].includes(location.hash.toLowerCase())) render(false);
  navigate(false);
})();
