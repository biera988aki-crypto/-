const STORAGE_KEY = "gomi-day-app-v1";
const MEMO_KEY = "gomi-day-memo-v1";

const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

const defaultRules = [
  {
    id: crypto.randomUUID(),
    name: "可燃ごみ",
    type: "weekly",
    days: [1, 4],
    time: "朝8:00まで",
    memo: "生ごみ・紙くずなど",
    color: "red"
  },
  {
    id: crypto.randomUUID(),
    name: "プラごみ",
    type: "weekly",
    days: [3],
    time: "朝8:00まで",
    memo: "プラマークのある容器包装",
    color: "blue"
  },
  {
    id: crypto.randomUUID(),
    name: "資源ごみ",
    type: "nth-weekday",
    weeks: [2, 4],
    weekday: 5,
    time: "朝8:00まで",
    memo: "缶・びん・ペットボトル",
    color: "green"
  },
  {
    id: crypto.randomUUID(),
    name: "不燃ごみ",
    type: "nth-weekday",
    weeks: [1],
    weekday: 2,
    time: "朝8:00まで",
    memo: "金属・ガラスなど",
    color: "gray"
  }
];

let rules = loadRules();
let calendarDate = new Date();
let deferredPrompt = null;

const todayTitle = document.querySelector("#todayTitle");
const todaySubtitle = document.querySelector("#todaySubtitle");
const todayBadges = document.querySelector("#todayBadges");
const tomorrowDate = document.querySelector("#tomorrowDate");
const tomorrowList = document.querySelector("#tomorrowList");
const weekList = document.querySelector("#weekList");
const calendarEl = document.querySelector("#calendar");
const monthTitle = document.querySelector("#monthTitle");
const rulesEditor = document.querySelector("#rulesEditor");
const memoEl = document.querySelector("#memo");
const installButton = document.querySelector("#installButton");

document.querySelector("#prevMonth").addEventListener("click", () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderAll();
});

document.querySelector("#nextMonth").addEventListener("click", () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderAll();
});

document.querySelector("#resetRules").addEventListener("click", () => {
  if (!confirm("ゴミ出しルールを初期状態に戻しますか？")) return;
  localStorage.removeItem(STORAGE_KEY);
  rules = loadRules();
  renderAll();
});

document.querySelector("#addRule").addEventListener("click", () => {
  rules.push({
    id: crypto.randomUUID(),
    name: "新しいゴミ",
    type: "weekly",
    days: [],
    time: "朝8:00まで",
    memo: "",
    color: "green"
  });
  saveRules();
  renderAll();
});

memoEl.value = localStorage.getItem(MEMO_KEY) || "";
memoEl.addEventListener("input", () => {
  localStorage.setItem(MEMO_KEY, memoEl.value);
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installButton.hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

renderAll();

function loadRules() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(defaultRules);
  try {
    return JSON.parse(saved);
  } catch {
    return structuredClone(defaultRules);
  }
}

function saveRules() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
}

function renderAll() {
  renderSummary();
  renderCalendar();
  renderRulesEditor();
}

function renderSummary() {
  const today = startOfDay(new Date());
  const tomorrow = addDays(today, 1);

  const todayEvents = eventsForDate(today);
  const tomorrowEvents = eventsForDate(tomorrow);
  const nextEvents = eventsBetween(today, addDays(today, 7)).filter(event => !sameDate(event.date, today));

  if (todayEvents.length === 0) {
    todayTitle.textContent = "今日はゴミ出しなし";
    todaySubtitle.textContent = formatDate(today);
    todayBadges.innerHTML = `<div class="empty">明日以降の予定を確認してください</div>`;
  } else {
    todayTitle.textContent = "今日はゴミ出しあり";
    todaySubtitle.textContent = formatDate(today);
    todayBadges.innerHTML = todayEvents.map(eventChip).join("");
  }

  tomorrowDate.textContent = formatDateShort(tomorrow);
  tomorrowList.innerHTML = tomorrowEvents.length
    ? tomorrowEvents.map(listItem).join("")
    : `<div class="empty">明日はゴミ出しなし</div>`;

  weekList.innerHTML = nextEvents.length
    ? nextEvents.map(listItem).join("")
    : `<div class="empty">7日以内の予定なし</div>`;
}

function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  monthTitle.textContent = `${year}年${month + 1}月`;

  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  const cells = [];

  weekdays.forEach(day => {
    cells.push(`<div class="calendar-head">${day}</div>`);
  });

  for (let i = 0; i < 42; i++) {
    const date = addDays(start, i);
    const isOther = date.getMonth() !== month;
    const isToday = sameDate(date, new Date());
    const events = eventsForDate(date);
    cells.push(`
      <div class="day ${isOther ? "other" : ""} ${isToday ? "today" : ""}">
        <div class="day-number">${date.getDate()}</div>
        ${events.map(event => `<div class="day-event color-${event.color}">${escapeHtml(event.name)}</div>`).join("")}
      </div>
    `);
  }

  calendarEl.innerHTML = cells.join("");
}

function renderRulesEditor() {
  const template = document.querySelector("#ruleTemplate");
  rulesEditor.innerHTML = "";

  rules.forEach((rule, index) => {
    const node = template.content.cloneNode(true);
    const box = node.querySelector(".rule-box");

    box.dataset.type = rule.type;

    const name = node.querySelector(".rule-name");
    const time = node.querySelector(".rule-time");
    const type = node.querySelector(".rule-type");
    const color = node.querySelector(".rule-color");
    const weeks = node.querySelector(".rule-weeks");
    const weekday = node.querySelector(".rule-weekday");
    const memo = node.querySelector(".rule-memo");
    const checks = node.querySelector(".weekday-checks");

    name.value = rule.name || "";
    time.value = rule.time || "";
    type.value = rule.type || "weekly";
    color.value = rule.color || "green";
    weeks.value = (rule.weeks || []).join(",");
    memo.value = rule.memo || "";

    weekdays.forEach((day, dayIndex) => {
      const label = document.createElement("label");
      label.innerHTML = `
        <input type="checkbox" value="${dayIndex}" ${(rule.days || []).includes(dayIndex) ? "checked" : ""}>
        ${day}
      `;
      checks.appendChild(label);
    });

    weekdays.forEach((day, dayIndex) => {
      const option = document.createElement("option");
      option.value = dayIndex;
      option.textContent = day;
      weekday.appendChild(option);
    });
    weekday.value = rule.weekday ?? 1;

    type.addEventListener("change", () => {
      box.dataset.type = type.value;
    });

    node.querySelector(".save-rule").addEventListener("click", () => {
      const selectedDays = [...checks.querySelectorAll("input:checked")].map(input => Number(input.value));
      rules[index] = {
        ...rule,
        name: name.value.trim() || "名称未設定",
        time: time.value.trim() || "時間未設定",
        type: type.value,
        color: color.value,
        days: selectedDays,
        weeks: weeks.value.split(",").map(v => Number(v.trim())).filter(v => v >= 1 && v <= 5),
        weekday: Number(weekday.value),
        memo: memo.value.trim()
      };
      saveRules();
      renderAll();
    });

    node.querySelector(".delete-rule").addEventListener("click", () => {
      if (!confirm(`${rule.name} を削除しますか？`)) return;
      rules.splice(index, 1);
      saveRules();
      renderAll();
    });

    rulesEditor.appendChild(node);
  });
}

function eventsBetween(start, end) {
  const events = [];
  for (let d = startOfDay(start); d <= end; d = addDays(d, 1)) {
    events.push(...eventsForDate(d));
  }
  return events;
}

function eventsForDate(date) {
  const target = startOfDay(date);
  return rules
    .filter(rule => ruleMatchesDate(rule, target))
    .map(rule => ({ ...rule, date: target }));
}

function ruleMatchesDate(rule, date) {
  const day = date.getDay();

  if (rule.type === "weekly") {
    return (rule.days || []).includes(day);
  }

  if (rule.type === "nth-weekday") {
    const nth = Math.floor((date.getDate() - 1) / 7) + 1;
    return Number(rule.weekday) === day && (rule.weeks || []).includes(nth);
  }

  return false;
}

function eventChip(event) {
  return `
    <div class="garbage-chip color-${event.color}">
      <div class="item-name">${escapeHtml(event.name)}</div>
      <div>${escapeHtml(event.time || "")}</div>
      ${event.memo ? `<div class="muted">${escapeHtml(event.memo)}</div>` : ""}
    </div>
  `;
}

function listItem(event) {
  return `
    <div class="list-item">
      <div class="item-head">
        <div>
          <div class="item-name">${escapeHtml(event.name)}</div>
          <div class="muted">${escapeHtml(event.time || "")}</div>
          ${event.memo ? `<div class="muted">${escapeHtml(event.memo)}</div>` : ""}
        </div>
        <div class="item-date">${formatDateShort(event.date)}</div>
      </div>
    </div>
  `;
}

function formatDate(date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

function formatDateShort(date) {
  return `${date.getMonth() + 1}/${date.getDate()}（${weekdays[date.getDay()]}）`;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function sameDate(a, b) {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return map[char];
  });
}
