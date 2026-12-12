/**
 * 文字盤に表示する値の計算.
 * Fitbit の API に依存しないので, scripts/preview.ts からも同じ計算を使う
 * (Node.js から読めるように, このファイルでは import をしない)
 */

/** 誕生日 (月は 1 始まり) */
export type Birthday = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

/** 設定で誕生日が指定されていないときに使う誕生日 */
export const defaultBirthday: Birthday = { year: 1998, month: 10, day: 28 };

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

export const format2Digit = (value: number): string =>
  value < 10 ? "0" + value.toString() : value.toString();

export const isValidBirthday = (value: unknown): value is Birthday => {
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

/** 日付が変わったかを調べるための数値 (例: 20261212) */
export const dateKey = (date: Date): number =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

export type DateTexts = {
  readonly year: string;
  readonly month: string;
  readonly day: string;
  readonly dayOfWeek: string;
  readonly lifeDate: string;
  readonly lifeYear: string;
};

export const dateTexts = (today: Date, birthday: Birthday): DateTexts => {
  // 時刻や夏時間の影響を受けないように, 日付だけを UTC として差を取る
  const lifeDate = Math.floor(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(birthday.year, birthday.month - 1, birthday.day)) /
      millisecondsPerDay,
  );
  return {
    year: today.getFullYear().toString(),
    month: format2Digit(today.getMonth() + 1),
    day: format2Digit(today.getDate()),
    dayOfWeek: dayOfWeekTexts[today.getDay()],
    lifeDate: lifeDate.toString(),
    // 28.1 と 28.10 で幅が変わらないように小数点以下は常に 2 桁表示する
    lifeYear: (Math.floor((lifeDate / 365.2425) * 100) / 100).toFixed(2),
  };
};

export type TimeTexts = {
  readonly hours: string;
  readonly minutes: string;
  readonly seconds: string;
};

export const timeTexts = (now: Date): TimeTexts => ({
  hours: format2Digit(now.getHours()),
  minutes: format2Digit(now.getMinutes()),
  seconds: format2Digit(now.getSeconds()),
});

/** 歩数を 3 桁ごとにカンマで区切る. 取得できないときは "--" */
export const formatSteps = (steps: number | undefined): string => {
  if (steps === undefined) {
    return "--";
  }
  const digits = Math.floor(steps).toString();
  let result = "";
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) {
      result += ",";
    }
    result += digits[i];
  }
  return result;
};

/** 電池残量バーの位置と大きさ. resources/index.view の batteryBackground の内側 */
export const batteryBar = {
  x: 96,
  y: 230,
  maxWidth: 144,
  height: 6,
} as const;

export const batteryBarWidth = (chargeLevel: number): number =>
  Math.round((chargeLevel * batteryBar.maxWidth) / 100);

export const batteryColor = (
  chargeLevel: number,
  charging: boolean,
): string => {
  if (charging) {
    return "deepskyblue";
  }
  if (chargeLevel <= 15) {
    return "red";
  }
  if (chargeLevel <= 30) {
    return "orange";
  }
  return "limegreen";
};
