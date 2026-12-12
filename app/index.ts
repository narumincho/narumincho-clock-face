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
  effectCenter,
  effectDuration,
  type EffectFrame,
  effectFrame,
  type EffectKind,
  effectKindAt,
  restFrame,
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
const monthElement = document.getElementById("month");
const dayElement = document.getElementById("day");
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
const sparkleElements = restFrame.sparkles.map(
  (_, i) => document.getElementById("sparkle" + i) as CircleElement,
);

/** 書き換えが必要なときだけ text を代入して描画の負荷を減らす */
const setText = (element: Element, text: string): void => {
  if (element.text !== text) {
    element.text = text;
  }
};

/** 日付が変わったか調べるための値. 誕生日が変わったときは -1 にして再計算させる */
let lastDateKey = -1;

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
  frame.rings.forEach((ring, i) => {
    const element = ringElements[i];
    if (ring.opacity <= 0) {
      element.style.display = "none";
      return;
    }
    element.style.display = "inline";
    element.x = effectCenter.x - ring.r;
    element.y = effectCenter.y - ring.r;
    element.width = ring.r * 2;
    element.height = ring.r * 2;
    element.arcWidth = ring.arcWidth;
    element.style.fill = ring.color;
    element.style.opacity = ring.opacity;
  });
  frame.sparkles.forEach((sparkle, i) => {
    const element = sparkleElements[i];
    if (sparkle.opacity <= 0) {
      element.style.display = "none";
      return;
    }
    element.style.display = "inline";
    element.cx = sparkle.cx;
    element.cy = sparkle.cy;
    element.r = sparkle.r;
    element.style.fill = sparkle.color;
    element.style.opacity = sparkle.opacity;
  });
};

let effectKind: EffectKind = "hour";
let effectStartTime = 0;
let effectRunning = false;

const effectStep = (): void => {
  const elapsed = Date.now() - effectStartTime;
  if (elapsed >= effectDuration || !display.on) {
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

const startEffectIfNeeded = (now: Date): void => {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const kind = effectKindAt(hours, minutes);
  if (kind === undefined) {
    return;
  }
  const minuteKey = hours * 60 + minutes;
  if (minuteKey !== lastEffectMinute) {
    lastEffectMinute = minuteKey;
    startEffect(kind);
    return;
  }
  // 11:11:11 や 22:22:22 のように秒までそろったときにもう一度
  if (kind === "zorome" && now.getSeconds() === minutes && minutes !== 0) {
    startEffect(kind);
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
