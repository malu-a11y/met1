const tempoNumber = document.querySelector("#tempo-number");
const tempoSlider = document.querySelector("#tempo-slider");
const beatIndicators = document.querySelector("#beat-indicators");
const meterValue = document.querySelector("#meter-value");
const playButton = document.querySelector("#play-button");
const playLabel = document.querySelector("#play-label");
const playStatus = document.querySelector("#play-status");

let bpm = 120;
let beatsPerBar = 4;
let currentBeat = 0;
let isPlaying = false;
let audioContext;
let nextNoteTime = 0;
let schedulerTimer;
let tapTimes = [];

function updateTempo(value) {
  bpm = Math.min(240, Math.max(40, Number(value)));
  tempoNumber.textContent = bpm;
  tempoSlider.value = bpm;
  const progress = ((bpm - 40) / 200) * 100;
  tempoSlider.style.setProperty("--progress", `${progress}%`);
}

function renderBeatIndicators() {
  beatIndicators.replaceChildren();
  for (let beat = 0; beat < beatsPerBar; beat += 1) {
    const dot = document.createElement("span");
    dot.className = `beat-dot${beat === 0 ? " downbeat" : ""}`;
    dot.setAttribute("aria-hidden", "true");
    beatIndicators.append(dot);
  }
  meterValue.textContent = beatsPerBar;
}

function scheduleClick(time, beat) {
  const isDownbeat = beat === 0;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = isDownbeat ? 1320 : 880;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(isDownbeat ? 0.7 : 0.42, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.06);

  const delay = Math.max(0, (time - audioContext.currentTime) * 1000);
  window.setTimeout(() => {
    if (!isPlaying) return;
    const dots = beatIndicators.children;
    for (const dot of dots) dot.classList.remove("active");
    dots[beat]?.classList.add("active");
    currentBeat = (beat + 1) % beatsPerBar;
  }, delay);
}

function scheduler() {
  while (nextNoteTime < audioContext.currentTime + 0.1) {
    scheduleClick(nextNoteTime, currentBeat);
    nextNoteTime += 60 / bpm;
    currentBeat = (currentBeat + 1) % beatsPerBar;
  }
}

async function startMetronome() {
  audioContext ??= new AudioContext();
  await audioContext.resume();
  currentBeat = 0;
  nextNoteTime = audioContext.currentTime + 0.05;
  isPlaying = true;
  playButton.classList.add("is-playing");
  playButton.setAttribute("aria-label", "停止");
  playLabel.textContent = "ストップ";
  playStatus.textContent = "再生中";
  scheduler();
  schedulerTimer = window.setInterval(scheduler, 25);
}

function stopMetronome() {
  isPlaying = false;
  window.clearInterval(schedulerTimer);
  playButton.classList.remove("is-playing");
  playButton.setAttribute("aria-label", "再生");
  playLabel.textContent = "スタート";
  playStatus.textContent = "準備完了";
  for (const dot of beatIndicators.children) dot.classList.remove("active");
}

playButton.addEventListener("click", async () => {
  if (isPlaying) {
    stopMetronome();
    return;
  }
  try {
    await startMetronome();
  } catch (error) {
    stopMetronome();
    playStatus.textContent = "音声を開始できませんでした";
    console.error("Unable to start metronome audio.", error);
  }
});

tempoSlider.addEventListener("input", (event) => updateTempo(event.target.value));
document.querySelector("#tempo-down").addEventListener("click", () => updateTempo(bpm - 1));
document.querySelector("#tempo-up").addEventListener("click", () => updateTempo(bpm + 1));
document.querySelector("#tempo-down-10").addEventListener("click", () => updateTempo(bpm - 10));
document.querySelector("#tempo-up-10").addEventListener("click", () => updateTempo(bpm + 10));

document.querySelector("#meter-down").addEventListener("click", () => {
  beatsPerBar = Math.max(1, beatsPerBar - 1);
  currentBeat = 0;
  renderBeatIndicators();
});
document.querySelector("#meter-up").addEventListener("click", () => {
  beatsPerBar = Math.min(12, beatsPerBar + 1);
  currentBeat = 0;
  renderBeatIndicators();
});

document.querySelector("#tap-button").addEventListener("click", () => {
  const now = performance.now();
  tapTimes = [...tapTimes.filter((time) => now - time < 2500), now].slice(-5);
  if (tapTimes.length > 1) {
    const intervals = tapTimes.slice(1).map((time, index) => time - tapTimes[index]);
    const average = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    updateTempo(Math.round(60000 / average));
  }
});

updateTempo(bpm);
renderBeatIndicators();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Unable to register offline support.", error);
    });
  });
}
