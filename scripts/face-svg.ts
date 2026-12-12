/**
 * resources/index.view を, ブラウザなどで表示できる普通の SVG に変換する.
 * Fitbit の実機とは文字のフォントや細かい描画が違うので, 配置や大きさの目安として使う
 */
import {
  batteryBarWidth,
  batteryColor,
  type Birthday,
  dateTexts,
  defaultBirthday,
  formatSteps,
  timeTexts,
} from "../app/face.ts";
import {
  effectCenter,
  type EffectFrame,
  effectFrame,
  type EffectKind,
  restFrame,
} from "../app/effects.ts";

/** Versa 3 / Sense の画面の大きさ */
export const screenSize = 336;

type XmlNode = {
  readonly tag: string;
  readonly attributes: Map<string, string>;
  readonly children: Array<XmlNode | string>;
};

/** index.view を読むための, 最小限の XML パーサー */
const parseXml = (source: string): XmlNode => {
  const withoutComments = source.replace(/<!--[\s\S]*?-->/g, "");
  const tokenPattern = /<\/?([a-zA-Z][\w-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;
  const root: XmlNode = { tag: "#root", attributes: new Map(), children: [] };
  const stack: Array<XmlNode> = [root];
  for (const match of withoutComments.matchAll(tokenPattern)) {
    const [token, tag, attributeText, selfClosing, text] = match;
    const parent = stack[stack.length - 1];
    if (text !== undefined) {
      if (text.trim() !== "") {
        parent.children.push(text.trim());
      }
      continue;
    }
    if (token.startsWith("</")) {
      stack.pop();
      continue;
    }
    const attributes = new Map<string, string>();
    for (const [, key, value] of attributeText.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      attributes.set(key, value);
    }
    const node: XmlNode = { tag, attributes, children: [] };
    parent.children.push(node);
    if (selfClosing !== "/") {
      stack.push(node);
    }
  }
  const svg = root.children.find((c): c is XmlNode => typeof c !== "string");
  if (svg === undefined) {
    throw new Error("index.view に <svg> がありません");
  }
  return svg;
};

/** "50%+30" のような Fitbit の座標の式を数値にする */
const evaluateLength = (value: string): number => {
  const match = value.match(/^\s*(-?[\d.]+)(%?)\s*(?:([+-])\s*([\d.]+))?\s*$/);
  if (match === null) {
    throw new Error("座標の式を読めません: " + value);
  }
  const [, base, percent, sign, offset] = match;
  const baseValue = percent === "%"
    ? (Number(base) / 100) * screenSize
    : Number(base);
  if (sign === undefined) {
    return baseValue;
  }
  return sign === "+" ? baseValue + Number(offset) : baseValue - Number(offset);
};

const lengthAttributes = new Set([
  "x",
  "y",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "x1",
  "x2",
  "y1",
  "y2",
  "arc-width",
]);

const escapeXml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fontFamily = "Inter, 'DejaVu Sans', sans-serif";

/** id ごとに上書きする値 */
export type Overrides = ReadonlyMap<
  string,
  { readonly text?: string; readonly attributes?: Record<string, string> }
>;

const renderNode = (node: XmlNode, overrides: Overrides): string => {
  const id = node.attributes.get("id");
  const override = id === undefined ? undefined : overrides.get(id);
  const attributes = new Map(node.attributes);
  for (const [key, value] of Object.entries(override?.attributes ?? {})) {
    attributes.set(key, value);
  }
  if (attributes.get("display") === "none") {
    return "";
  }
  const numbers = new Map<string, number>();
  for (const [key, value] of attributes) {
    if (lengthAttributes.has(key)) {
      numbers.set(key, evaluateLength(value));
    }
  }

  if (node.tag === "arc") {
    // 360 度の arc だけに対応. 外側の大きさが width/height で, 内側へ arc-width の太さ
    const width = numbers.get("width") ?? 0;
    const arcWidth = numbers.get("arc-width") ?? 0;
    const cx = (numbers.get("x") ?? 0) + width / 2;
    const cy = (numbers.get("y") ?? 0) + (numbers.get("height") ?? 0) / 2;
    const opacity = attributes.get("opacity") ?? "1";
    return `<circle cx="${cx}" cy="${cy}" r="${
      Math.max(0, width / 2 - arcWidth / 2)
    }" fill="none" stroke="${attributes.get("fill")}" stroke-width="${arcWidth}" opacity="${opacity}"/>`;
  }

  const outputAttributes: Array<string> = [];
  for (const [key, value] of attributes) {
    if (key === "text-length" || key === "id") {
      continue;
    }
    if (key === "font-family") {
      outputAttributes.push(`font-family="${fontFamily}"`);
      continue;
    }
    const number = numbers.get(key);
    outputAttributes.push(
      `${key}="${number === undefined ? escapeXml(value) : number}"`,
    );
  }
  const content = node.tag === "text"
    ? escapeXml(override?.text ?? node.children.filter((c) => typeof c === "string").join(""))
    : node.children.map((c) => typeof c === "string" ? "" : renderNode(c, overrides)).join("");
  return `<${node.tag} ${outputAttributes.join(" ")}>${content}</${node.tag}>`;
};

export type FaceState = {
  readonly date: Date;
  readonly chargeLevel: number;
  readonly charging: boolean;
  /** 今日の歩数. 省略すると 8432 歩 */
  readonly steps?: number;
  readonly birthday?: Birthday;
  readonly effect?: { readonly kind: EffectKind; readonly elapsed: number };
};

/** app/index.ts が要素に設定するのと同じ値を id ごとにまとめる */
export const faceOverrides = (state: FaceState): Overrides => {
  const overrides = new Map<
    string,
    { text?: string; attributes?: Record<string, string> }
  >();
  const dates = dateTexts(state.date, state.birthday ?? defaultBirthday);
  const times = timeTexts(state.date);
  const frame: EffectFrame = state.effect === undefined
    ? restFrame
    : effectFrame(state.effect.kind, state.effect.elapsed);
  overrides.set("steps", { text: formatSteps(state.steps ?? 8432) });
  for (const [id, text] of Object.entries({ ...dates, ...times })) {
    overrides.set(id, { text });
  }
  for (const id of ["hours", "minutes", "seconds"]) {
    overrides.set(id, {
      text: overrides.get(id)?.text,
      attributes: { fill: frame.timeColor },
    });
  }
  overrides.set("battery", {
    attributes: {
      width: batteryBarWidth(state.chargeLevel).toString(),
      fill: batteryColor(state.chargeLevel, state.charging),
    },
  });
  frame.rings.forEach((ring, i) => {
    overrides.set("effectRing" + i, {
      attributes: ring.opacity <= 0 ? { display: "none" } : {
        display: "inline",
        x: (effectCenter.x - ring.r).toString(),
        y: (effectCenter.y - ring.r).toString(),
        width: (ring.r * 2).toString(),
        height: (ring.r * 2).toString(),
        "arc-width": ring.arcWidth.toString(),
        fill: ring.color,
        opacity: ring.opacity.toString(),
      },
    });
  });
  frame.sparkles.forEach((sparkle, i) => {
    overrides.set("sparkle" + i, {
      attributes: sparkle.opacity <= 0 ? { display: "none" } : {
        display: "inline",
        cx: sparkle.cx.toString(),
        cy: sparkle.cy.toString(),
        r: sparkle.r.toString(),
        fill: sparkle.color,
        opacity: sparkle.opacity.toString(),
      },
    });
  });
  return overrides;
};

/** index.view の中身と状態から SVG の文字列を作る */
export const renderFaceSvg = (viewSource: string, state: FaceState): string => {
  const svg = parseXml(viewSource);
  const overrides = faceOverrides(state);
  const background = svg.attributes.get("viewport-fill") ?? "black";
  const body = svg.children
    .map((c) => typeof c === "string" ? "" : renderNode(c, overrides))
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${screenSize}" height="${screenSize}" viewBox="0 0 ${screenSize} ${screenSize}"><rect width="${screenSize}" height="${screenSize}" fill="${background}"/>${body}</svg>`;
};
