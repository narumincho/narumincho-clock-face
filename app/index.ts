import clock from "clock";
import document from "document";
import { display } from "display";
import * as fs from "fs";
import { peerSocket } from "messaging";
import { battery, charger } from "power";

/** 誕生日 (月は 1 始まり) */
type Birthday = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

/** 設定で誕生日が指定されていないときに使う誕生日 */
const defaultBirthday: Birthday = { year: 1998, month: 10, day: 28 };

/** コンパニオンから受け取った誕生日を保存するファイル */
const birthdayFileName = "birthday.cbor";

const millisecondsPerDay = 1000 * 60 * 60 * 24;

const dayOfWeekTexts: ReadonlyArray<string> = [
  "Dimanĉo",
  "Lundo",
  "Mardo",
  "Merkredo",
  "Ĵaŭdo",
  "Vendredo",
  "Sabato",
];

const format2Digit = (value: number): string =>
  value < 10 ? "0" + value.toString() : value.toString();

const isValidBirthday = (value: unknown): value is Birthday => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { year, month, day } = value as Birthday;
  return (
    typeof year === "number" &&
    typeof month === "number" &&
    typeof day === "number" &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31
  );
};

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
const hoursElement = document.getElementById("hours");
const minutesElement = document.getElementById("minutes");
const secondsElement = document.getElementById("seconds");
const dayOfWeekElement = document.getElementById("dayOfWeek");
const batteryElement = document.getElementById("battery") as GraphicsElement;
const lifeDateElement = document.getElementById("lifeDate");
const lifeYearElement = document.getElementById("lifeYear");

/** 書き換えが必要なときだけ text を代入して描画の負荷を減らす */
const setText = (element: Element, text: string): void => {
  if (element.text !== text) {
    element.text = text;
  }
};

/** 日付が変わったか調べるための値. 誕生日が変わったときは -1 にして再計算させる */
let lastDateKey = -1;

const updateDate = (today: Date): void => {
  const dateKey = today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();
  if (dateKey === lastDateKey) {
    return;
  }
  lastDateKey = dateKey;

  yearElement.text = today.getFullYear().toString();
  monthElement.text = format2Digit(today.getMonth() + 1);
  dayElement.text = format2Digit(today.getDate());
  dayOfWeekElement.text = dayOfWeekTexts[today.getDay()];

  // 時刻や夏時間の影響を受けないように, 日付だけを UTC として差を取る
  const lifeDate = Math.floor(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(birthday.year, birthday.month - 1, birthday.day)) /
      millisecondsPerDay,
  );
  lifeDateElement.text = lifeDate.toString();
  // 28.1 と 28.10 で幅が変わらないように小数点以下は常に 2 桁表示する
  lifeYearElement.text = (Math.floor((lifeDate / 365.2425) * 100) / 100)
    .toFixed(2);
};

const batteryBarTop = 52;
const batteryBarMaxHeight = 246;

const batteryColor = (): string => {
  if (charger.connected) {
    return "deepskyblue";
  }
  const level = battery.chargeLevel;
  if (level <= 15) {
    return "red";
  }
  if (level <= 30) {
    return "orange";
  }
  return "green";
};

const updateBattery = (): void => {
  const height = Math.round(
    (battery.chargeLevel * batteryBarMaxHeight) / 100,
  );
  batteryElement.y = batteryBarTop + batteryBarMaxHeight - height;
  batteryElement.height = height;
  batteryElement.style.fill = batteryColor();
};

const updateTime = (now: Date): void => {
  setText(hoursElement, format2Digit(now.getHours()));
  setText(minutesElement, format2Digit(now.getMinutes()));
  setText(secondsElement, format2Digit(now.getSeconds()));
  updateDate(now);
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
