import { api } from "./api.js";
import { opening } from "./opening.js";

const app = document.getElementById("app");
const saved = {
  get id() { try { return localStorage.getItem("learner"); } catch { return null; } },
  set id(value) { try { value ? localStorage.setItem("learner", value) : localStorage.removeItem("learner"); } catch { /* private mode */ } },
};
let state = null;
let me = null;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const dadi = (pose) => el("img", { src: `avatar/dadi-${pose}.svg`, alt: "" });
const button = (label, onclick, kind = "") => el("button", { type: "button", class: `btn ${kind}`, onclick }, label);
const show = (...nodes) => { app.replaceChildren(...nodes); scrollTo(0, 0); };

// Name slots like "मेरा नांऽ ... ऐ।" are taught with Dadi's own name.
const phrase = (id) => {
  const p = state.phrases.find((x) => x.id === id);
  return { ...p, dogri: p.dogri.replace("...", "दादी"), roman: p.roman.replace("...", "dadi"), en: p.en.replace("...", "Dadi").split(" / ")[0] };
};
// Only a real Dogri recording is ever played. There is no Hindi computer voice.
let sound = null;
const playAll = (urls) => {
  sound?.pause(); // never two lines at once
  const [url, ...rest] = urls.filter(Boolean);
  sound = url ? new Audio(url) : null;
  if (!sound) return;
  sound.onended = () => playAll(rest);
  sound.play().catch(() => {});
};
const clipOf = (p) => p.voice?.url || p.clip;
const play = (...items) => playAll(items.map(clipOf));
const hearButton = (p) => (p.voice || p.clip ? el("button", { type: "button", class: "link", onclick: () => play(p) }, "Listen") : null);

function diya(lit, size) {
  const box = el("span", { class: `diya ${lit ? "" : "off"}` });
  box.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><g class="flame"><path d="M24 3c7 8 9 13 9 17a9 9 0 0 1-18 0c0-4 2-9 9-17z" fill="#ff9d1f"/><path d="M24 13c3 4 4.500 7 4.500 9a4.500 4.500 0 0 1-9 0c0-2 1.500-5 4.500-9z" fill="#ffe27a"/></g><path class="bowl" d="M4 28h40c-1 10-9 16-20 16S5 38 4 28z" fill="#c4532d"/><path class="rim" d="M4 28h40l-2 5H6z" fill="#8f3517"/></svg>`;
  return box;
}

const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
const week = () => el("ul", { class: "week" }, me.streak.week.map((d, i) => el("li", { class: i === 6 ? "today" : null, "aria-label": `${d.day}: ${d.done ? "done" : "not done"}` },
  diya(d.done, 34), new Date(`${d.day}T12:00`).toLocaleDateString("en", { weekday: "short" }))));

// ---------- welcome ----------

function welcome() {
  const problem = el("p", { role: "alert" });
  const input = el("input", { name: "name", maxlength: 30, required: true, autocomplete: "off" });
  const enter = async (work) => { try { me = await work(); saved.id = me.id; home(); } catch (error) { problem.textContent = error.message; } };
  play(phrase("naam-puchho"));
  show(el("div", { class: "center" }, dadi("hello"), el("h1", { lang: "doi" }, "तुं'दा केह् नांऽ ऐ?"), el("p", { class: "note" }, "“What is your name?”"),
    el("form", { onsubmit: (event) => { event.preventDefault(); enter(() => api("api/learners", { name: input.value })); } },
      el("label", {}, "Your name", input), el("button", { class: "btn red" }, "Start learning"), problem),
    state.learners.length ? el("p", { class: "note" }, "Continue as ", state.learners.slice(0, 5).flatMap((l, i) => [i ? ", " : "", el("button", { type: "button", class: "link", onclick: () => enter(() => api(`api/learners/${l.id}`)) }, l.name)])) : null));
}

// ---------- home: the path and the streak ----------

function home() {
  const all = state.course.flatMap((u) => u.lessons);
  const next = all.find((l) => !me.finished.includes(l.id));
  const { current, best, done_today: safe } = me.streak;
  const message = safe ? "Your diya is lit for today. Come back tomorrow!"
    : current ? "Finish one lesson today to keep your diya lit."
      : best ? "Your diya went out! Finish a lesson to light it again." : "Finish your first lesson to light your diya.";
  const streak = el("aside", { class: "streak" },
    el("div", { class: "streak-head" }, diya(safe, 64), el("div", {}, el("b", {}, `${current} day streak`), el("span", { class: "note" }, `Best: ${days(best)}`))),
    week(), el("p", {}, message),
    el("div", { class: "demo" }, el("button", { type: "button", class: "link", onclick: async () => { me = await api(`api/learners/${me.id}/next-day`, {}); home(); } }, "Demo: skip to the next day"),
      el("br"), el("button", { type: "button", class: "link", onclick: () => startOpening(home) }, "Demo: play Dadi's opening"),
      me.demo_days ? el("p", { class: "note" }, `The app is pretending it's ${days(me.demo_days)} later.`) : null));
  const units = state.course.map((unit) => el("section", { class: `unit ${unit.color}` },
    el("div", { class: "unit-head" }, el("h2", {}, unit.title), el("p", {}, unit.goal)),
    el("ol", { class: "path" }, unit.lessons.map((lesson, i) => {
      const done = me.finished.includes(lesson.id);
      const isNext = lesson === next;
      return el("li", { class: done || isNext ? null : "locked", style: `--x: ${[0, -56, -20, 36][i % 4]}px` },
        el("button", { type: "button", class: `node ${done ? "done" : ""}`, disabled: !done && !isNext, "aria-label": `${lesson.title}: ${done ? "done, practise again" : isNext ? "start" : "locked"}`, onclick: () => startLesson(lesson) }, done ? "Done" : isNext ? "Start" : "Locked"),
        lesson.title, isNext ? dadi(current && !safe ? "worried" : "hello") : null);
    }))));
  show(el("div", { class: "home" },
    el("header", { class: "top" }, el("h1", {}, "Dogri Dadi"), el("div", {}, el("b", {}, `${me.name}: ${me.laddoos} laddoos`), " ", el("button", { type: "button", class: "link", onclick: async () => { saved.id = null; state = await api("api/state"); welcome(); } }, "Switch learner"))),
    el("div", {}, units, next ? null : el("p", {}, "You finished every lesson! Tap any one to practise and keep your streak.")), streak,
    el("footer", { class: "note credits" }, "Dadi's voice is AI, made with ElevenLabs (elevenlabs.io). Phrases come from ",
      [["Wikivoyage", "https://en.wikivoyage.org/wiki/Dogri_phrasebook"], ["Wikipedia", "https://en.wikipedia.org/wiki/Dogri_language"], ["Wiktionary", "https://en.wiktionary.org/wiki/Category:Dogri_lemmas"]].flatMap(([name, href], i) => [i ? ", " : "", el("a", { href, target: "_blank", rel: "noopener" }, name)]), " (CC BY-SA).")));
}

// ---------- lesson ----------

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const words = (text) => text.replace(/[।?!.,]/g, "").split(/\s+/).filter(Boolean);
// Everything Dadi says is Dogri, with English as the translation.
// These lines were written for the app and confirmed by the team.
// Each one is recorded, in this order, as voice/praise-1.mp3 to -3 and voice/scold-1.mp3 to -3.
const PRAISE = [["शाबाश! तुं'दे आस्तै इक लड्डू!", "Well done! A laddoo for you!"], ["वाह! तुस बड़ी शैल डोगरी बोलदे ओ!", "Wow! You speak beautiful Dogri!"], ["बड़ा शैल! इस्सै चाल्ली सिक्खदे र'वो!", "Lovely! Keep learning like this!"]];
const SCOLD = [["फ्ही फोन दिक्खा करदे हे?", "Were you looking at your phone again?"], ["कन्न कुत्थें न? ध्यान कन्नै सुनो!", "Where are your ears? Listen carefully!"], ["इस चाल्ली लड्डू नेईं मिलदा!", "That's not how you earn a laddoo!"]];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function buildSteps(lesson) {
  const items = shuffle(lesson.items);
  const recall = (id) => ({ type: words(phrase(id).dogri).length > 2 ? "build" : "dogri", id });
  if (lesson.review) return items.slice(0, 8).map((id, i) => (i % 2 ? { type: "meaning", id } : recall(id)));
  return [...lesson.items.flatMap((id) => [{ type: "teach", id }, { type: "meaning", id }]), ...items.map(recall)];
}

function choices(step, field, onReady) {
  const answer = phrase(step.id);
  const pool = state.course.flatMap((u) => u.lessons.flatMap((l) => l.items)).filter((id, i, list) => id !== step.id && list.indexOf(id) === i);
  const near = pool.filter((id) => phrase(id).cat === answer.cat);
  let picked = null;
  const options = shuffle([step.id, ...shuffle(near).slice(0, 2)]).map((id) => {
    const node = el("button", { type: "button", class: "choice", "aria-pressed": "false", lang: field === "dogri" ? "doi" : null, onclick: () => {
      options.forEach((o) => o.node.setAttribute("aria-pressed", String(o.node === node)));
      picked = id;
      onReady(true);
    } }, phrase(id)[field]);
    return { id, node };
  });
  return {
    body: el("div", { class: "choices" }, options.map((o) => o.node)),
    check() {
      options.forEach((o) => { o.node.disabled = true; if (o.id === step.id) o.node.classList.add("good"); else if (o.id === picked) o.node.classList.add("bad"); });
      return picked === step.id;
    },
  };
}

function tiles(step, onReady) {
  const target = words(phrase(step.id).dogri);
  const extras = shuffle([...new Set(state.phrases.filter((p) => p.cat === "greet" || p.cat === "intro").flatMap((p) => words(phrase(p.id).dogri)))].filter((w) => !target.includes(w))).slice(0, 2);
  const slots = el("div", { class: "slots", "aria-label": "Your answer" });
  const chosen = [];
  const bank = shuffle([...target, ...extras]).map((word) => {
    const tile = el("button", { type: "button", class: "tile", lang: "doi", onclick: () => {
      const entry = { word };
      entry.node = el("button", { type: "button", class: "tile", lang: "doi", "aria-label": `Remove ${word}`, onclick: () => {
        chosen.splice(chosen.indexOf(entry), 1);
        entry.node.remove();
        tile.classList.remove("used");
        onReady(chosen.length > 0);
      } }, word);
      chosen.push(entry);
      slots.append(entry.node);
      tile.classList.add("used");
      onReady(true);
    } }, word);
    return tile;
  });
  return {
    body: el("div", {}, slots, el("div", { class: "bank" }, bank)),
    check() {
      [...bank, ...chosen.map((c) => c.node)].forEach((t) => { t.disabled = true; });
      return chosen.map((c) => c.word).join(" ") === target.join(" ");
    },
  };
}

function quit() {
  const box = el("dialog", {}, dadi("worried"), el("h2", {}, "Leave this lesson?"), el("p", {}, "Your progress in it won't be saved."),
    el("div", { class: "dialog-buttons" }, button("Keep going", () => box.remove()), button("Leave", () => { box.remove(); sound?.pause(); home(); }, "red")));
  box.addEventListener("close", () => box.remove());
  document.body.append(box);
  box.showModal();
}

function startLesson(lesson) {
  const queue = buildSteps(lesson);
  let finished = 0;
  let mistakes = 0;

  function next() {
    sound?.pause();
    if (!queue.length) { complete(lesson, mistakes); return; }
    const step = queue.shift();
    const p = phrase(step.id);
    const foot = el("div", { class: "foot" });
    const main = button("Check", null);
    const setFoot = (kind, ...nodes) => { foot.className = `foot ${kind}`; foot.replaceChildren(el("div", {}, ...nodes)); };
    let body;
    let part = null;

    if (step.type === "teach") {
      body = el("div", { class: "teach" }, dadi("hello"), el("p", { class: "note" }, "New in Dogri"), el("p", { class: "dogri", lang: "doi" }, p.dogri), el("p", { class: "note" }, p.roman), el("b", {}, p.en), hearButton(p));
      main.textContent = "Got it";
      main.onclick = () => { finished += 1; next(); };
      play(p);
    } else {
      main.disabled = true;
      const onReady = (ready) => { main.disabled = !ready; };
      const fromDogri = step.type === "meaning";
      part = step.type === "build" ? tiles(step, onReady) : choices(step, fromDogri ? "en" : "dogri", onReady);
      const title = { meaning: "What does this mean?", dogri: "How do you say this in Dogri?", build: "Build this sentence in Dogri" }[step.type];
      body = el("div", {}, el("h2", {}, title), el("div", { class: "ask" }, dadi("listen"),
        el("div", { class: "says" }, el("p", { class: "dogri", lang: fromDogri ? "doi" : "en" }, fromDogri ? p.dogri : p.en), fromDogri ? hearButton(p) : null)), part.body);
      if (fromDogri) play(p);
      main.onclick = () => {
        const right = part.check();
        if (right) finished += 1; else { mistakes += 1; queue.push(step); }
        // Disabled at once, so a double click can't save the lesson twice.
        const lines = right ? PRAISE : SCOLD;
        const [line, meaning] = pick(lines);
        const reaction = `voice/${right ? "praise" : "scold"}-${lines.findIndex(([l]) => l === line) + 1}.mp3`;
        const go = button("Continue", () => { go.disabled = true; next(); }, right ? "" : "red");
        setFoot(right ? "good" : "bad", el("div", { class: "verdict", role: "status" }, dadi(right ? "proud" : "scold"),
          el("div", {}, el("h3", { lang: "doi" }, `${right ? "हां!" : "नेईं!"} ${line}`), el("p", { class: "meaning" }, meaning), right ? null : el("p", {}, "Answer: ", el("b", {}, fromDogri ? p.en : p.dogri)))), go);
        playAll([reaction, fromDogri ? null : clipOf(p)]); // her reaction, then the right Dogri
        go.focus();
      };
    }
    setFoot("", main);
    const percent = Math.round((finished / (finished + queue.length + 1)) * 100);
    show(el("div", { class: "lesson" },
      el("div", { class: "lesson-top" }, el("button", { type: "button", class: "link", onclick: quit }, "Quit"),
        el("div", { class: "bar", role: "progressbar", "aria-label": "Lesson progress", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": percent }, el("div", { style: `width: ${percent}%` }))),
      el("div", { class: "task" }, body), foot));
    if (step.type === "teach") main.focus();
  }
  next();
}

async function complete(lesson, mistakes) {
  let result;
  try {
    result = await api(`api/learners/${me.id}/lessons`, { lesson: lesson.id, mistakes });
  } catch (error) {
    show(el("div", { class: "center" }, dadi("worried"), el("h1", {}, "Your lesson isn't saved yet"), el("p", {}, error.message), button("Try again", () => complete(lesson, mistakes), "red")));
    return;
  }
  me = result;
  const done = button("Continue", home, "red");
  show(el("div", { class: "center" }, dadi("proud"), el("h1", {}, result.first_today ? `${me.streak.current} day streak!` : "Lesson complete!"),
    el("p", { class: "earned" }, `You earned ${result.earned} laddoos${mistakes ? "" : " with no mistakes"}`), week(),
    el("p", { class: "note" }, "Your diya is lit for today. Come back tomorrow to keep it burning."),
    el("p", { class: "earned", lang: "doi" }, "शुक्रिया! खरा फ्ही!"), el("p", { class: "note" }, "“Thank you! Bye for now!”"), done));
  done.focus();
  play(phrase("shukriya"), phrase("khara-phi"));
}

// If the drawings can't load, go straight on rather than block the app.
const startOpening = (onDone) => opening({ app, el, diya, onDone }).catch(onDone);

async function boot() {
  try {
    state = await api("api/state");
  } catch (error) {
    show(el("div", { class: "center" }, dadi("worried"), el("p", {}, error.message), button("Try again", boot, "red")));
    return;
  }
  if (!saved.id) { startOpening(welcome); return; }
  try { me = await api(`api/learners/${saved.id}`); home(); } catch { saved.id = null; startOpening(welcome); }
}
boot();
