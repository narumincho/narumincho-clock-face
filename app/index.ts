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
  countdownAt,
  type Effect,
  effectDuration,
  type EffectFrame,
  effectFrame,
  gold,
  isZoromeDay,
  restFrame,
  timeCenter,
  white,
  zoromeEffectAt,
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
const timeGroupElement = document.getElementById("timeGroup") as GroupElement;
const flashElement = document.getElementById("flash") as RectElement;
const blockElements = restFrame.blocks.map(
  (_, i) => document.getElementById("block" + i) as RectElement,
);
const arcElements = restFrame.arcs.map(
  (_, i) => document.getElementById("effectArc" + i) as ArcElement,
);
const lineElements = restFrame.lines.map(
  (_, i) => document.getElementById("line" + i) as LineElement,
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

/** 今日がゾロ目の日 (12/12 など) か. ゾロ目の日は月日を金色にする */
let zoromeDay = false;

const dateSeparatorColor = "#aaaaaa";

const applyDateColor = (color: string | undefined): void => {
  const numberColor = color ?? (zoromeDay ? gold : white);
  monthElement.style.fill = numberColor;
  dayElement.style.fill = numberColor;
  for (const element of dateSeparatorElements) {
    element.style.fill = zoromeDay ? numberColor : dateSeparatorColor;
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
  zoromeDay = isZoromeDay(today.getMonth() + 1, today.getDate());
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

/* ---------- 毎時とゾロ目の演出 ---------- */

/**
 * 見えるかどうかを切り替える. 見えないものは何もしない (毎フレーム呼ぶので負荷を減らす)
 * 戻り値は見えるかどうか
 */
const setVisible = (element: GraphicsElement, visible: boolean): boolean => {
  const display = visible ? "inline" : "none";
  if (element.style.display !== display) {
    element.style.display = display;
  }
  return visible;
};

const applyEffectFrame = (frame: EffectFrame): void => {
  hoursElement.style.fill = frame.timeColor;
  minutesElement.style.fill = frame.timeColor;
  secondsElement.style.fill = frame.timeColor;
  applyDateColor(frame.dateColor);

  const transform = timeGroupElement.groupTransform;
  if (transform !== undefined) {
    transform.translate.x = timeCenter.x + frame.time.dx;
    transform.translate.y = timeCenter.y + frame.time.dy;
    transform.scale.x = frame.time.scaleX;
    transform.scale.y = frame.time.scaleY;
    transform.rotate.angle = frame.time.rotate;
  }

  if (setVisible(flashElement, frame.flash.opacity > 0)) {
    flashElement.style.fill = frame.flash.color;
    flashElement.style.opacity = frame.flash.opacity;
  }
  frame.blocks.forEach((block, i) => {
    const element = blockElements[i];
    if (
      setVisible(element, block.opacity > 0 && block.width > 0 && block.height > 0)
    ) {
      element.x = block.x;
      element.y = block.y;
      element.width = block.width;
      element.height = block.height;
      element.style.fill = block.color;
      element.style.opacity = block.opacity;
    }
  });
  frame.arcs.forEach((arc, i) => {
    const element = arcElements[i];
    if (setVisible(element, arc.opacity > 0 && arc.r > 0)) {
      // Fitbit の arc は外側の四角で位置を決め, 線は内側に向かって太くなる
      const outer = arc.r + arc.arcWidth / 2;
      element.x = arc.cx - outer;
      element.y = arc.cy - outer;
      element.width = outer * 2;
      element.height = outer * 2;
      element.arcWidth = arc.arcWidth;
      element.startAngle = arc.startAngle;
      element.sweepAngle = arc.sweepAngle;
      element.style.fill = arc.color;
      element.style.opacity = arc.opacity;
    }
  });
  frame.lines.forEach((line, i) => {
    const element = lineElements[i];
    if (setVisible(element, line.opacity > 0 && line.width > 0)) {
      element.x1 = line.x1;
      element.y1 = line.y1;
      element.x2 = line.x2;
      element.y2 = line.y2;
      element.style.strokeWidth = line.width;
      element.style.fill = line.color;
      element.style.opacity = line.opacity;
    }
  });
  frame.particles.forEach((particle, i) => {
    const element = particleElements[i];
    if (setVisible(element, particle.opacity > 0 && particle.r > 0)) {
      element.cx = particle.cx;
      element.cy = particle.cy;
      element.r = particle.r;
      element.style.fill = particle.color;
      element.style.opacity = particle.opacity;
    }
  });
};

let currentEffect: Effect = { type: "hour", hour: 0 };
let effectStartTime = 0;
let effectRunning = false;

const effectStep = (): void => {
  const elapsed = Date.now() - effectStartTime;
  if (elapsed >= effectDuration(currentEffect) || !display.on) {
    applyEffectFrame(restFrame);
    effectRunning = false;
    return;
  }
  applyEffectFrame(effectFrame(currentEffect, elapsed));
  requestAnimationFrame(effectStep);
};

/** startTime: 演出を始めたことにする時刻 (ミリ秒). 途中から見せるときは過去の時刻 */
const startEffect = (effect: Effect, startTime: number = Date.now()): void => {
  currentEffect = effect;
  effectStartTime = startTime;
  if (!effectRunning) {
    effectRunning = true;
    requestAnimationFrame(effectStep);
  }
};

/** 毎時の演出を最後に始めた時. 画面が消えたら -1 に戻し, xx:00 のうちに点いたときにもう一度見せる */
let lastHourEffect = -1;

/** カウントダウンを最後に始めた時 (変わる前の時). 画面が消えたら -1 に戻す */
let lastCountdownHour = -1;

const startEffectIfNeeded = (now: Date): void => {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  // 時・分・秒がそろう瞬間 (13:13:13 など) のゾロ目の演出
  const zorome = zoromeEffectAt(
    now.getMonth() + 1,
    now.getDate(),
    hours,
    minutes,
    now.getSeconds(),
  );
  if (zorome !== undefined) {
    if (minutes === 0) {
      // 00:00:00 は毎時の演出の代わりにゾロ目の演出を見せる
      lastHourEffect = hours;
    }
    startEffect(zorome);
    return;
  }
  // 時が変わる直前 (xx:59:50〜) のカウントダウン.
  // 途中で画面を点けたときは, 残り秒数に合った位置から見せる
  const countdown = countdownAt(now);
  if (countdown !== undefined) {
    if (lastCountdownHour !== hours) {
      lastCountdownHour = hours;
      startEffect(countdown.effect, countdown.startTime);
    }
    return;
  }
  // 毎時 (xx:00). 1 時間ごとに違う演出
  if (minutes === 0 && lastHourEffect !== hours) {
    lastHourEffect = hours;
    startEffect({ type: "hour", hour: hours });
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
    lastHourEffect = -1;
    lastCountdownHour = -1;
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
