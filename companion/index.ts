import { me as companion } from "companion";
import { peerSocket } from "messaging";
import { settingsStorage } from "settings";

/**
 * TextInput の値は `{"name":"10月 October oktobro","value":"10"}` (候補から選んだとき)
 * や `{"name":"10"}` (直接入力したとき) のような JSON 文字列で保存される.
 * そこから数値を取り出す
 */
const readNumberSetting = (key: string): number | undefined => {
  const raw = settingsStorage.getItem(key);
  if (raw === null) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    let text: string;
    if (typeof parsed === "object" && parsed !== null) {
      const option = parsed as { name?: unknown; value?: unknown };
      text = String(option.value !== undefined ? option.value : option.name);
    } else {
      text = String(parsed);
    }
    const value = Number.parseInt(text, 10);
    return Number.isFinite(value) ? value : undefined;
  } catch (e) {
    return undefined;
  }
};

const daysInMonth = (year: number, month: number): number =>
  new Date(year, month, 0).getDate();

/** 設定画面の値から誕生日を読む. 未入力や不正な日付なら undefined */
const readBirthday = ():
  | { year: number; month: number; day: number }
  | undefined => {
  const year = readNumberSetting("birthYear");
  const month = readNumberSetting("birthMonth");
  const day = readNumberSetting("birthDay");
  if (year === undefined || month === undefined || day === undefined) {
    return undefined;
  }
  if (
    year < 1900 || year > new Date().getFullYear() ||
    month < 1 || month > 12 ||
    day < 1 || day > daysInMonth(year, month)
  ) {
    return undefined;
  }
  return { year, month, day };
};

/** 誕生日を時計に送る. 未設定のときは value を null にして既定値に戻させる */
const sendBirthday = (): void => {
  if (peerSocket.readyState !== peerSocket.OPEN) {
    return;
  }
  peerSocket.send({ type: "birthday", value: readBirthday() || null });
};

settingsStorage.addEventListener("change", (evt) => {
  if (
    evt.key === "birthYear" || evt.key === "birthMonth" ||
    evt.key === "birthDay"
  ) {
    sendBirthday();
  }
});

// 設定の変更時に時計と接続していなかった場合のため, 接続したときにも送る
peerSocket.addEventListener("open", sendBirthday);

if (companion.launchReasons.settingsChanged) {
  sendBirthday();
}
