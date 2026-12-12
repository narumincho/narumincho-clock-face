import clock from "clock";
import document from "document";
import { display } from "display";
import * as fs from "fs";
import { peerSocket } from "messaging";
import { battery, charger } from "power";
import { me as appbit } from "appbit";
import { today } from "user-activity";
import {
  batteryBarWidth,
  batteryColor,
  type Birthday,
  dateKey,
  dateTexts,
  defaultBirthday,
  formatSteps,
  isValidBirthday,
  timeTexts,
} from "./face";
import {
  dateEffectKind,
  effectDuration,
  type EffectFrame,
  effectFrame,
  type EffectKind,
  effectKindAt,
  gold,
  restFrame,
  white,
} from "./effects";

/** コンパニオンから受け取った誕生日を保存するファイル */
const birthdayFileName = "birthday.cbor";

const loadBirthday = (): Birthday => {
  try {
    if (fs.existsSync(birthdayFileName)) {
      const saved: unknown = fs.readFileSync(birthdayFileName, "cbor");
      if (isValidBirthday(saved)) {
        return saved;
      }
    }
  } catch (e) {
    console.error("failed to load birthday: " + e);
  }
  return defaultBirthday;
};

let birthday = loadBirthday();

const yearElement = document.getElementById("year");
const monthElement = document.getElementById("month") as TextElement;
const dayElement = document.getElementById("day") as TextElement;
const dateSeparatorElements = [0, 1].map(
  (i) => document.getElementById("dateSeparator" + i) as TextElement,
);
const hoursElement = document.getElementById("hours") as TextElement;
const minutesElement = document.getElementById("minutes") as TextElement;
const secondsElement = document.getElementById("seconds") as TextElement;
const dayOfWeekElement = document.getElementById("dayOfWeek");
const batteryElement = document.getElementById("battery") as RectElement;
const stepsElement = document.getElementById("steps");
const lifeDateElement = document.getElementById("lifeDate");
const lifeYearElement = document.getElementById("lifeYear");
const ringElements = restFrame.rings.map(
  (_, i) => document.getElementById("effectRing" + i) as ArcElement,
);
const particleElements = restFrame.particles.map(
  (_, i) => document.getElementById("particle" + i) as CircleElement,
);

/** 書き換えが必要なときだけ text を代入して描画の負荷を減らす */
const setText = (element: Element, text: string): void => {
  if (element.text !== text) {
    element.text = text;
  }
};

/** 日付が変わったか調べるための値. 誕生日が変わったときは -1 にして再計算させる */
let lastDateKey = -1;

/** 今日がゾロ目の日ならその演出. ゾロ目の日は月日を金色にする */
let todayEffectKind: EffectKind | undefined = undefined;

const dateSeparatorColor = "#aaaaaa";

const applyDateColor = (color: string | undefined): void => {
  const numberColor = color ?? (todayEffectKind === undefined ? white : gold);
  monthElement.style.fill = numberColor;
  dayElement.style.fill = numberColor;
  for (const element of dateSeparatorElements) {
    element.style.fill = todayEffectKind === undefined
      ? dateSeparatorColor
      : numberColor;
  }
};

const updateDate = (today: Date): void => {
  const key = dateKey(today);
  if (key === lastDateKey) {
    return;
  }
  lastDateKey = key;
  const texts = dateTexts(today, birthday);
  yearElement.text = texts.year;
  monthElement.text = texts.month;
  dayElement.text = texts.day;
  dayOfWeekElement.text = texts.dayOfWeek;
  lifeDateElement.text = texts.lifeDate;
  lifeYearElement.text = texts.lifeYear;
  todayEffectKind = dateEffectKind(today.getMonth() + 1, today.getDate());
  applyDateColor(undefined);
};

/** 今日の歩数. 歩数を読む許可 (access_activity) がないときは "--" */
const updateSteps = (): void => {
  setText(
    stepsElement,
    formatSteps(
      appbit.permissions.granted("access_activity")
        ? today.adjusted.steps
        : undefined,
    ),
  );
};

const updateBattery = (): void => {
  batteryElement.width = batteryBarWidth(battery.chargeLevel);
  batteryElement.style.fill = batteryColor(
    battery.chargeLevel,
    charger.connected,
  );
};

/* ---------- 毎正時とゾロ目の演出 ---------- */

const applyEffectFrame = (frame: EffectFrame): void => {
  hoursElement.style.fill = frame.timeColor;
  minutesElement.style.fill = frame.timeColor;
  secondsElement.style.fill = frame.timeColor;
  applyDateColor(frame.dateColor);
  frame.rings.forEach((ring, i) => {
    const element = ringElements[i];
    if (ring.opacity <= 0) {
      element.style.display = "none";
      return;
    }
    element.style.display = "inline";
    element.x = ring.cx - ring.r;
    element.y = ring.cy - ring.r;
    element.width = ring.r * 2;
    element.height = ring.r * 2;
    element.arcWidth = ring.arcWidth;
    element.style.fill = ring.color;
    element.style.opacity = ring.opacity;
  });
  frame.particles.forEach((particle, i) => {
    const element = particleElements[i];
    if (particle.opacity <= 0 || particle.r <= 0) {
      element.style.display = "none";
      return;
    }
    element.style.display = "inline";
    element.cx = particle.cx;
    element.cy = particle.cy;
    element.r = particle.r;
    element.style.fill = particle.color;
    element.style.opacity = particle.opacity;
  });
};

let effectKind: EffectKind = "hour";
let effectStartTime = 0;
let effectRunning = false;

const effectStep = (): void => {
  const elapsed = Date.now() - effectStartTime;
  if (elapsed >= effectDuration(effectKind) || !display.on) {
    applyEffectFrame(restFrame);
    effectRunning = false;
    return;
  }
  applyEffectFrame(effectFrame(effectKind, elapsed));
  requestAnimationFrame(effectStep);
};

const startEffect = (kind: EffectKind): void => {
  effectKind = kind;
  effectStartTime = Date.now();
  if (!effectRunning) {
    effectRunning = true;
    requestAnimationFrame(effectStep);
  }
};

/** 演出を最後に始めた分 (時 * 60 + 分). 画面が消えたら -1 に戻し, 次に点いたときにもう一度見せる */
let lastEffectMinute = -1;

/** ゾロ目の日の演出を最後に見せた日 (dateKey). その日に初めて画面を見たときに 1 回見せる */
let lastDateEffectKey = -1;

const startEffectIfNeeded = (now: Date): void => {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const kind = effectKindAt(hours, minutes, todayEffectKind);
  const minuteKey = hours * 60 + minutes;
  if (kind !== undefined && minuteKey !== lastEffectMinute) {
    lastEffectMinute = minuteKey;
    if (kind === todayEffectKind) {
      lastDateEffectKey = lastDateKey;
    }
    startEffect(kind);
    return;
  }
  // 11:11:11 や 22:22:22 のように秒までそろったときにもう一度
  if (
    hours === minutes && minutes !== 0 && kind !== undefined &&
    now.getSeconds() === minutes
  ) {
    startEffect(kind);
    return;
  }
  // ゾロ目の日に初めて画面を見たとき (ほかの演出が終わってから)
  if (
    todayEffectKind !== undefined && lastDateEffectKey !== lastDateKey &&
    !effectRunning
  ) {
    lastDateEffectKey = lastDateKey;
    startEffect(todayEffectKind);
  }
};

/* ---------- 時刻の更新 ---------- */

const updateTime = (now: Date): void => {
  const texts = timeTexts(now);
  setText(hoursElement, texts.hours);
  setText(minutesElement, texts.minutes);
  setText(secondsElement, texts.seconds);
  updateDate(now);
  updateSteps();
  startEffectIfNeeded(now);
};

clock.granularity = "seconds";
clock.addEventListener("tick", (evt) => {
  updateTime(evt.date);
});

// 画面が消えている間は毎秒の更新を止めて電池を節約する
display.addEventListener("change", () => {
  if (display.on) {
    clock.granularity = "seconds";
    updateTime(new Date());
    updateBattery();
  } else {
    clock.granularity = "off";
    lastEffectMinute = -1;
  }
});

// 電池残量は毎秒ではなく, 変化したときだけ描き直す
battery.addEventListener("change", updateBattery);
charger.addEventListener("change", updateBattery);
updateBattery();

// スマホの設定画面で誕生日が変更されたら受け取って保存する
peerSocket.addEventListener("message", (evt) => {
  const data: unknown = evt.data;
  if (
    typeof data !== "object" || data === null ||
    (data as { type?: unknown }).type !== "birthday"
  ) {
    return;
  }
  const value: unknown = (data as { value?: unknown }).value;
  birthday = isValidBirthday(value) ? value : defaultBirthday;
  try {
    if (birthday === defaultBirthday) {
      if (fs.existsSync(birthdayFileName)) {
        fs.unlinkSync(birthdayFileName);
      }
    } else {
      fs.writeFileSync(birthdayFileName, birthday, "cbor");
    }
  } catch (e) {
    console.error("failed to save birthday: " + e);
  }
  lastDateKey = -1;
  updateDate(new Date());
});
