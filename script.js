const STORAGE_KEY = "simple-alarm-list";

const timeEl = document.getElementById("current-time");
const dateEl = document.getElementById("current-date");
const timeInput = document.getElementById("alarm-time-input");
const labelInput = document.getElementById("alarm-label-input");
const addBtn = document.getElementById("add-alarm-btn");
const listEl = document.getElementById("alarm-list");
const emptyMsg = document.getElementById("empty-msg");

const modal = document.getElementById("ringing-modal");
const ringingLabel = document.getElementById("ringing-label");
const ringingTime = document.getElementById("ringing-time");
const snoozeBtn = document.getElementById("snooze-btn");
const stopBtn = document.getElementById("stop-btn");

let alarms = loadAlarms();
let firedThisMinute = new Set();
let ringingAlarmId = null;
let audioCtx = null;
let beepInterval = null;

function loadAlarms() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAlarms() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alarms));
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function renderClock() {
  const now = new Date();
  timeEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  dateEl.textContent = now.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
}

function renderAlarms() {
  listEl.innerHTML = "";
  emptyMsg.style.display = alarms.length === 0 ? "block" : "none";

  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time));

  for (const alarm of sorted) {
    const li = document.createElement("li");
    li.className = "alarm-item" + (alarm.enabled ? "" : " disabled");

    const info = document.createElement("div");
    info.className = "alarm-info";
    const timeSpan = document.createElement("span");
    timeSpan.className = "time";
    timeSpan.textContent = alarm.time;
    const labelSpan = document.createElement("span");
    labelSpan.className = "label";
    labelSpan.textContent = alarm.label || "";
    info.appendChild(timeSpan);
    if (alarm.label) info.appendChild(labelSpan);

    const actions = document.createElement("div");
    actions.className = "alarm-actions";

    const switchLabel = document.createElement("label");
    switchLabel.className = "switch";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = alarm.enabled;
    checkbox.addEventListener("change", () => {
      alarm.enabled = checkbox.checked;
      saveAlarms();
      renderAlarms();
    });
    const slider = document.createElement("span");
    slider.className = "slider";
    switchLabel.appendChild(checkbox);
    switchLabel.appendChild(slider);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "✕";
    deleteBtn.addEventListener("click", () => {
      alarms = alarms.filter((a) => a.id !== alarm.id);
      saveAlarms();
      renderAlarms();
    });

    actions.appendChild(switchLabel);
    actions.appendChild(deleteBtn);

    li.appendChild(info);
    li.appendChild(actions);
    listEl.appendChild(li);
  }
}

function addAlarm() {
  const time = timeInput.value;
  if (!time) return;

  alarms.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    time,
    label: labelInput.value.trim(),
    enabled: true,
  });
  saveAlarms();
  renderAlarms();

  timeInput.value = "";
  labelInput.value = "";
}

function checkAlarms() {
  const now = new Date();
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  if (now.getSeconds() === 0) {
    firedThisMinute.clear();
  }

  if (ringingAlarmId) return;

  for (const alarm of alarms) {
    if (
      alarm.enabled &&
      alarm.time === hhmm &&
      !firedThisMinute.has(alarm.id)
    ) {
      firedThisMinute.add(alarm.id);
      ring(alarm);
      break;
    }
  }
}

function ring(alarm) {
  ringingAlarmId = alarm.id;
  ringingLabel.textContent = alarm.label || "알람";
  ringingTime.textContent = alarm.time;
  modal.classList.remove("hidden");
  startBeep();
}

function startBeep() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  function beep() {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.35);
  }

  beep();
  beepInterval = setInterval(beep, 700);
}

function stopBeep() {
  if (beepInterval) {
    clearInterval(beepInterval);
    beepInterval = null;
  }
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
}

function stopRinging() {
  stopBeep();
  modal.classList.add("hidden");
  ringingAlarmId = null;
}

function snooze() {
  const alarm = alarms.find((a) => a.id === ringingAlarmId);
  stopRinging();
  if (!alarm) return;

  const future = new Date(Date.now() + 5 * 60 * 1000);
  const snoozeTime = `${pad(future.getHours())}:${pad(future.getMinutes())}`;

  alarms.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    time: snoozeTime,
    label: (alarm.label || "알람") + " (미루기)",
    enabled: true,
  });
  saveAlarms();
  renderAlarms();
}

addBtn.addEventListener("click", addAlarm);
timeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addAlarm();
});
labelInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addAlarm();
});
stopBtn.addEventListener("click", stopRinging);
snoozeBtn.addEventListener("click", snooze);

renderClock();
renderAlarms();
setInterval(renderClock, 1000);
setInterval(checkAlarms, 1000);
