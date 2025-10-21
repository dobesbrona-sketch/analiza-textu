const input = document.getElementById("input");
const wordCountEl = document.getElementById("wordCount");
const charCountEl = document.getElementById("charCount");
const readabilityEl = document.getElementById("readability");
const analyzeBtn = document.getElementById("analyzeBtn");
const silentBtn = document.getElementById("silentBtn");
const speakBtn = document.getElementById("speakBtn");
const preview = document.getElementById("silentPreview");
const progressBar = document.getElementById("progressBar");
const readTimeSilentEl = document.getElementById("readTimeSilent");
const readTimeSpeakEl = document.getElementById("readTimeSpeak");

let silentState = { running: false, idx: 0, tokens: [], timer: null };
let speaking = false;

function tokenize(text) {
  return (text.match(/\S+|\s+/g) || []).map(t => ({ t, ws: /^\s+$/.test(t) }));
}
function stats(text) {
  const chars = text.length;
  const words = (text.trim().match(/\b[^\s]+\b/g) || []).length;
  const sentences = (text.match(/[.!?…]+|\n{2,}/g) || []).length || (words ? 1 : 0);
  const avgWPS = sentences ? words / sentences : 0;
  const avgCPW = words ? Math.round((text.replace(/\s/g, "").length / words) * 10) / 10 : 0;
  let label = "–";
  if (!words) label = "–";
  else if (avgWPS <= 14 && avgCPW <= 5.5) label = "snadné k čtení";
  else if (avgWPS <= 20 && avgCPW <= 6.5) label = "středně náročné";
  else label = "složité";
  return { chars, words, label };
}
function updateStats() {
  const t = input.value;
  const { chars, words, label } = stats(t);
  wordCountEl.textContent = words;
  charCountEl.textContent = chars;
  readabilityEl.textContent = label;
  const silentSec = Math.ceil((words / 200) * 60), speakSec = Math.ceil((words / 130) * 60);
  const fmt = s => s < 60 ? `${s} s` : `${Math.floor(s/60)} min ${s%60} s`;
  readTimeSilentEl.textContent = fmt(silentSec);
  readTimeSpeakEl.textContent = fmt(speakSec);
}
function buildPreview(text) {
  const toks = tokenize(text);
  preview.innerHTML = "";
  const frag = document.createDocumentFragment();
  toks.forEach((k, i) => {
    if (k.ws) { frag.append(document.createTextNode(k.t)); return; }
    const span = document.createElement("span");
    span.textContent = k.t;
    span.className = "word";
    span.dataset.i = i;
    frag.append(span);
  });
  preview.append(frag);
  return toks;
}
function stepSilent() {
  if (!silentState.running) return;
  const { tokens } = silentState;
  while (silentState.idx < tokens.length && tokens[silentState.idx].ws) silentState.idx++;
  if (silentState.idx >= tokens.length) return stopSilent();
  const i = silentState.idx;
  const node = preview.querySelector(`.word[data-i="${i}"]`);
  if (node) {
    node.classList.add("active");
    const prev = preview.querySelector(`.word.done:not(.active)`);
    if (prev) prev.classList.remove("active");
    if (i > 0) {
      const last = preview.querySelector(`.word[data-i="${i-1}"]`);
      if (last) { last.classList.remove("active"); last.classList.add("done"); }
    }
  }
  const doneWords = preview.querySelectorAll(".word.done").length + 1;
  const totalWords = preview.querySelectorAll(".word").length || 1;
  progressBar.style.width = `${Math.min(100, (doneWords / totalWords) * 100)}%`;
  silentState.idx++;
  const delay = calcDelay(tokens[i]);
  silentState.timer = setTimeout(stepSilent, delay);
}
function calcDelay(tok) {
  const baseWPM = 250, base = 60000 / baseWPM;
  const extra = /[.,;:!?…]$/.test(tok.t) ? 140 : 0;
  return Math.max(80, base + extra);
}
function startSilent() {
  if (silentState.running) return stopSilent();
  silentState.tokens = buildPreview(input.value);
  silentState.idx = 0; progressBar.style.width = "0%";
  if (!silentState.tokens.some(t => !t.ws)) return;
  silentState.running = true; silentBtn.textContent = "Zastavit";
  stepSilent();
}
function stopSilent() {
  silentState.running = false;
  clearTimeout(silentState.timer);
  preview.querySelectorAll(".word").forEach(w => w.classList.remove("active"));
  preview.querySelectorAll(".word").forEach(w => w.classList.remove("done"));
  progressBar.style.width = "0%";
  silentBtn.textContent = "Číst potichu";
}
function speak() {
  if (speaking) { window.speechSynthesis.cancel(); speaking = false; speakBtn.textContent = "Číst nahlas"; return; }
  const text = input.value.trim();
  if (!text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "cs-CZ";
  u.rate = 1.0; u.pitch = 1.0;
  u.onend = () => { speaking = false; speakBtn.textContent = "Číst nahlas"; };
  u.onerror = () => { speaking = false; speakBtn.textContent = "Číst nahlas"; };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  speaking = true; speakBtn.textContent = "Zastavit";
}

/* events */
const debounced = (fn, d = 150) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), d); }; };
input.addEventListener("input", debounced(() => { updateStats(); if (!silentState.running) buildPreview(input.value); }, 120));
analyzeBtn.addEventListener("click", () => { updateStats(); if (!silentState.running) buildPreview(input.value); });
silentBtn.addEventListener("click", () => { silentState.running ? stopSilent() : startSilent(); });
speakBtn.addEventListener("click", speak);
document.addEventListener("visibilitychange", () => { if (document.hidden) { stopSilent(); if (speaking) speak(); } });

/* init */
updateStats();
buildPreview("");