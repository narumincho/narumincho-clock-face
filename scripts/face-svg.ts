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
  type Effect,
  type EffectFrame,
  effectFrame,
  gold,
  isZoromeDay,
  restFrame,
  timeCenter,
  white,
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
  // 演出の計算結果は 5e-16 のような指数表記になることがある
  const plain = Number(value);
  if (value.trim() !== "" && Number.isFinite(plain)) {
    return plain;
  }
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

  const opacity = attributes.get("opacity") ?? "1";

  if (node.tag === "arc") {
    // 外側の大きさが width/height で, 内側へ arc-width の太さ.
    // 角度は 12 時の方向が 0 度で時計回り
    const width = numbers.get("width") ?? 0;
    const arcWidth = numbers.get("arc-width") ?? 0;
    const cx = (numbers.get("x") ?? 0) + width / 2;
    const cy = (numbers.get("y") ?? 0) + (numbers.get("height") ?? 0) / 2;
    const r = Math.max(0, width / 2 - arcWidth / 2);
    const stroke = `fill="none" stroke="${attributes.get("fill")}" stroke-width="${arcWidth}" opacity="${opacity}"`;
    const sweep = Number(attributes.get("sweep-angle") ?? "360");
    if (Math.abs(sweep) >= 360) {
      return `<circle cx="${cx}" cy="${cy}" r="${r}" ${stroke}/>`;
    }
    const start = Number(attributes.get("start-angle") ?? "0");
    const point = (deg: number): string => {
      const rad = (deg * Math.PI) / 180;
      return `${cx + r * Math.sin(rad)} ${cy - r * Math.cos(rad)}`;
    };
    return `<path d="M ${point(start)} A ${r} ${r} 0 ${
      Math.abs(sweep) > 180 ? 1 : 0
    } ${sweep >= 0 ? 1 : 0} ${point(start + sweep)}" ${stroke}/>`;
  }

  if (node.tag === "line") {
    // Fitbit の line は fill が線の色
    return `<line x1="${numbers.get("x1")}" y1="${numbers.get("y1")}" x2="${
      numbers.get("x2")
    }" y2="${numbers.get("y2")}" stroke="${attributes.get("fill")}" stroke-width="${
      attributes.get("stroke-width") ?? "1"
    }" stroke-linecap="round" opacity="${opacity}"/>`;
  }

  const outputAttributes: Array<string> = [];
  for (const [key, value] of attributes) {
    if (key === "text-length" || key === "id" || key === "display") {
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
  readonly effect?: { readonly effect: Effect; readonly elapsed: number };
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
    : effectFrame(state.effect.effect, state.effect.elapsed);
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
  // ゾロ目の日は月日を金色にする (app/index.ts の applyDateColor と同じ)
  const zoromeDay = isZoromeDay(state.date.getMonth() + 1, state.date.getDate());
  const dateColor = frame.dateColor ?? (zoromeDay ? gold : white);
  for (const id of ["month", "day"]) {
    overrides.set(id, {
      text: overrides.get(id)?.text,
      attributes: { fill: dateColor },
    });
  }
  if (zoromeDay) {
    for (const id of ["dateSeparator0", "dateSeparator1"]) {
      overrides.set(id, { attributes: { fill: dateColor } });
    }
  }
  overrides.set("battery", {
    attributes: {
      width: batteryBarWidth(state.chargeLevel).toString(),
      fill: batteryColor(state.chargeLevel, state.charging),
    },
  });
  // 時刻のまとまり (app/index.ts の groupTransform と同じ順番: 移動 → 回転 → 拡大)
  overrides.set("timeGroup", {
    attributes: {
      transform: `translate(${timeCenter.x + frame.time.dx},${
        timeCenter.y + frame.time.dy
      }) rotate(${frame.time.rotate}) scale(${frame.time.scaleX},${frame.time.scaleY})`,
    },
  });
  overrides.set("flash", {
    attributes: frame.flash.opacity <= 0 ? { display: "none" } : {
      display: "inline",
      fill: frame.flash.color,
      opacity: frame.flash.opacity.toString(),
    },
  });
  frame.blocks.forEach((block, i) => {
    overrides.set("block" + i, {
      attributes: block.opacity <= 0 || block.width <= 0 || block.height <= 0
        ? { display: "none" }
        : {
          display: "inline",
          x: block.x.toString(),
          y: block.y.toString(),
          width: block.width.toString(),
          height: block.height.toString(),
          fill: block.color,
          opacity: block.opacity.toString(),
        },
    });
  });
  frame.arcs.forEach((arc, i) => {
    const outer = arc.r + arc.arcWidth / 2;
    overrides.set("effectArc" + i, {
      attributes: arc.opacity <= 0 || arc.r <= 0 ? { display: "none" } : {
        display: "inline",
        x: (arc.cx - outer).toString(),
        y: (arc.cy - outer).toString(),
        width: (outer * 2).toString(),
        height: (outer * 2).toString(),
        "arc-width": arc.arcWidth.toString(),
        "start-angle": arc.startAngle.toString(),
        "sweep-angle": arc.sweepAngle.toString(),
        fill: arc.color,
        opacity: arc.opacity.toString(),
      },
    });
  });
  frame.lines.forEach((line, i) => {
    overrides.set("line" + i, {
      attributes: line.opacity <= 0 || line.width <= 0 ? { display: "none" } : {
        display: "inline",
        x1: line.x1.toString(),
        y1: line.y1.toString(),
        x2: line.x2.toString(),
        y2: line.y2.toString(),
        "stroke-width": line.width.toString(),
        fill: line.color,
        opacity: line.opacity.toString(),
      },
    });
  });
  frame.particles.forEach((particle, i) => {
    overrides.set("particle" + i, {
      attributes: particle.opacity <= 0 || particle.r <= 0
        ? { display: "none" }
        : {
          display: "inline",
          cx: particle.cx.toString(),
          cy: particle.cy.toString(),
          r: particle.r.toString(),
          fill: particle.color,
          opacity: particle.opacity.toString(),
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
