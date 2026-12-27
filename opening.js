// The stage opening: the audience shouts, the diyas light up, and Dadi wakes and speaks.
// The microphone is only used to measure loudness. Nothing is recorded or sent anywhere.

const DIYAS = 12;
// Seconds into voice/intro.mp3. Update these if that recording changes.
const CUES = [
  { at: 0, dogri: "अरे… मिगी कु'न जगा करदा ऐ?", en: "Oh… who is waking me up?" },
  { at: 3.5, dogri: "ओहो! इन्ने सारे बच्चे!", en: "Oho! So many children!" },
  { at: 7.9, dogri: "केह् हाल ऐ? अ'ऊं डोगरी दादी आं, ते तुसें सारें गी डोगरी सखाने आह्ली आं!", en: "How are you? I'm Dogri Dadi, and I'm going to teach you all Dogri." },
  { at: 14.9, dogri: "दीआ बला करदा ऐ… हून इसगी बुझन नेईं देना!", en: "The diya is burning… now don't let it go out!" },
];

export async function opening({ app, el, diya, onDone }) {
  const [asleep, talking, smiling] = await Promise.all(["sleep", "talk", "hello"].map((pose) => fetch(`avatar/dadi-${pose}.svg`).then((r) => r.text())));
  // Loaded as a blob so the browser lets us measure its loudness on any host.
  const intro = fetch("voice/intro.mp3?v=dogri").then((r) => r.blob()).then((b) => URL.createObjectURL(b)).catch(() => "");
  let alive = true;
  let awake = false;
  let energy = 0;
  let stream = null;
  let context = null;
  let audio = null;

  const figure = el("div", { class: "stage-dadi" });
  figure.innerHTML = asleep; // our own drawing, needed inline so the mouth can move
  const lamps = Array.from({ length: DIYAS }, () => diya(false, 60));
  const line = el("h1", { "aria-live": "polite" }, "Shh… Dadi is asleep.");
  const under = el("p", {}, "Wake her up! Everyone together:");
  const shout = el("p", { class: "shout", lang: "doi" }, "नमस्ते दादी!");
  const micButton = el("button", { type: "button", class: "btn red", onclick: listen }, "We're ready to shout");
  const tapButton = el("button", { type: "button", class: "link", onclick: () => { unlock(); energy += 0.2; } }, "Or tap here to wake her");
  const controls = el("div", { class: "stage-controls" }, micButton, tapButton);
  const stage = el("div", { class: "stage" },
    el("button", { type: "button", class: "link stage-skip", onclick: leave }, "Skip"),
    figure, el("div", { class: "stage-lamps", "aria-hidden": "true" }, lamps), el("div", { class: "stage-words" }, line, under, shout), controls);
  app.replaceChildren(stage);

  function leave() {
    alive = false;
    closeMic();
    audio?.pause();
    context?.close();
    onDone();
  }
  function closeMic() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  // Browsers only allow sound after a click, so both buttons call this first.
  function unlock() {
    context ??= new AudioContext();
    context.resume();
  }

  let meter = null;
  let floor = null;
  async function listen() {
    unlock();
    micButton.disabled = true;
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!alive || awake) { opened.getTracks().forEach((track) => track.stop()); return; }
      stream = opened;
      meter = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(meter);
      micButton.remove();
      under.textContent = "Louder! Every shout lights a diya:";
    } catch {
      micButton.remove();
      under.textContent = "The microphone isn't available, so tap to wake her while you shout:";
    }
  }

  const loudness = (analyser) => {
    const samples = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
  };

  let before = performance.now();
  function tick(now) {
    if (!alive || awake) return;
    const seconds = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (meter) {
      const db = Math.max(-60, 20 * Math.log10(loudness(meter) + 1e-6));
      floor = floor === null ? db : db < floor ? db : floor + seconds; // learns how noisy the room is
      energy += Math.max(0, db - floor - 14) * 0.018 * seconds;
    }
    energy = Math.min(1, Math.max(0, energy - 0.06 * seconds));
    const lit = Math.round(energy * DIYAS);
    lamps.forEach((lamp, i) => lamp.classList.toggle("off", i >= lit));
    stage.style.setProperty("--energy", energy);
    if (lit >= DIYAS) wake(); else requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function petals() {
    for (let i = 0; i < 45; i++) {
      stage.append(el("i", { class: "petal", style: `left:${Math.random() * 100}%;animation-delay:${(Math.random() * 5).toFixed(2)}s;animation-duration:${(4 + Math.random() * 4).toFixed(2)}s;--turn:${Math.round(Math.random() * 720 - 360)}deg;background:${["#ffc93c", "#ff9d1f", "#d8362a"][i % 3]}` }));
    }
  }

  async function wake() {
    awake = true;
    closeMic();
    unlock();
    stage.classList.add("awake");
    stage.style.setProperty("--energy", 1);
    figure.innerHTML = talking;
    const mouth = figure.querySelector(".mouth");
    shout.remove();
    controls.replaceChildren();
    petals();

    audio = new Audio(await intro);
    if (!alive) return;
    const voice = context.createAnalyser();
    voice.connect(context.destination);
    context.createMediaElementSource(audio).connect(voice);
    const finish = () => {
      if (!alive || figure.dataset.done) return;
      figure.dataset.done = "yes";
      figure.innerHTML = smiling;
      const go = el("button", { type: "button", class: "btn red", onclick: leave }, "Learn Dogri with Dadi");
      controls.replaceChildren(go);
      go.focus();
    };
    const caption = (cue) => { line.textContent = cue.dogri; line.lang = "doi"; under.textContent = cue.en; };
    caption(CUES[0]);
    const speak = () => {
      if (!alive || figure.dataset.done) return;
      caption(CUES.findLast((cue) => audio.currentTime >= cue.at));
      mouth.style.transform = `scaleY(${Math.min(1.25, 0.16 + loudness(voice) * 7)})`;
      requestAnimationFrame(speak);
    };
    audio.onended = finish;
    audio.play().then(speak, () => { caption(CUES[2]); finish(); });
  }
}
