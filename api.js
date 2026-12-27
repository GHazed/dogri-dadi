// The web version: no server. Each visitor's progress stays in their own browser.
// The rules match server.py: a streak survives until a whole day is missed.
let memory = [];
const load = () => { try { return JSON.parse(localStorage.getItem("dogri-dadi")) ?? memory; } catch { return memory; } };
const save = (learners) => { memory = learners; try { localStorage.setItem("dogri-dadi", JSON.stringify(learners)); } catch { /* private mode: kept until the page closes */ } };

let content = null;
const getContent = async () => (content ??= await (await fetch("content.json")).json());

// Days are counted as plain numbers from the visitor's own calendar date.
const today = (offset = 0) => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + offset; };
const iso = (day) => new Date(day * 864e5).toISOString().slice(0, 10);

export function streakInfo(days, now) {
  const done = new Set(days);
  let current = 0;
  for (let day = done.has(now) ? now : now - 1; done.has(day); day--) current++;
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of [...done].sort((a, b) => a - b)) {
    run = previous === day - 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best, done_today: done.has(now), week: [6, 5, 4, 3, 2, 1, 0].map((back) => ({ day: iso(now - back), done: done.has(now - back) })) };
}

const progress = (learner, order) => ({
  id: learner.id, name: learner.name, demo_days: learner.offset,
  finished: order.filter((id) => learner.log.some((entry) => entry.lesson === id)),
  laddoos: learner.log.reduce((sum, entry) => sum + entry.laddoos, 0),
  streak: streakInfo(learner.log.map((entry) => entry.day), today(learner.offset)),
});

export async function api(path, body) {
  const data = await getContent();
  const order = data.course.flatMap((unit) => unit.lessons.map((lesson) => lesson.id));
  const learners = load();
  if (path.endsWith("api/state")) return { ...data, learners: learners.map(({ id, name }) => ({ id, name })).reverse() };
  if (path.endsWith("api/learners")) {
    const name = String(body.name).trim().slice(0, 30);
    if (!name) throw new Error("Please type your name.");
    const learner = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name, offset: 0, log: [] };
    save([...learners, learner]);
    return progress(learner, order);
  }
  const [, id, action] = path.match(/learners\/([^/]+)(?:\/(.+))?$/);
  const learner = learners.find((l) => l.id === id);
  if (!learner) throw new Error("Learner not found.");
  if (!action) return progress(learner, order);
  if (action === "next-day") {
    learner.offset += 1;
    save(learners);
    return progress(learner, order);
  }
  const before = progress(learner, order);
  if (order.slice(0, order.indexOf(body.lesson)).some((lesson) => !before.finished.includes(lesson))) throw new Error("Finish the earlier lessons first.");
  const earned = body.mistakes ? 10 : 15;
  learner.log.push({ lesson: body.lesson, laddoos: earned, day: today(learner.offset) });
  save(learners);
  return { ...progress(learner, order), earned, first_today: !before.streak.done_today };
}
