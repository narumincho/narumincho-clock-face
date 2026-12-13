/**
 * 文字盤の見た目をブラウザで確かめるためのプレビューを作る.
 *
 *   npm run preview
 *
 * preview/index.html に, いくつかの時刻と電池残量の画面と,
 * 毎時 (24 通り), ゾロ目の時刻, ゾロ目の日, 時が変わる前のカウントダウンの演出のアニメーションを書き出す.
 * フォントは実機の System-Regular ではなく Inter などで代用するので, 配置や大きさの目安として使う
 */
import * as fs from "node:fs";
import * as path from "node:path";
import {
  type Effect,
  effectDuration,
  hourStyle,
  hourStyleNames,
} from "../app/effects.ts";
import { type FaceState, renderFaceSvg } from "./face-svg.ts";

const root = path.join(import.meta.dirname, "..");
const outDir = path.join(root, "preview");
const view = fs.readFileSync(path.join(root, "resources/index.view"), "utf8");

const scenes: ReadonlyArray<{ readonly title: string; readonly state: FaceState }> = [
  {
    title: "ふだん",
    state: { date: new Date(2026, 11, 10, 18, 36, 12), chargeLevel: 72, charging: false, steps: 8432 },
  },
  {
    title: "ゾロ目の日 (12/12)",
    state: { date: new Date(2026, 11, 12, 14, 52, 40), chargeLevel: 58, charging: false, steps: 6021 },
  },
  {
    title: "電池 30% 以下",
    state: { date: new Date(2026, 11, 9, 9, 41, 3), chargeLevel: 24, charging: false, steps: 1203 },
  },
  {
    title: "電池 15% 以下",
    state: { date: new Date(2026, 11, 8, 7, 5, 48), chargeLevel: 12, charging: false, steps: 0 },
  },
  {
    title: "充電中",
    state: { date: new Date(2026, 11, 7, 23, 59, 30), chargeLevel: 45, charging: true, steps: 15620 },
  },
];

const fps = 15;

/** 演出のアニメーション. 毎時は 24 時間ぶん全部 */
export const animations: ReadonlyArray<
  { readonly title: string; readonly effect: Effect; readonly date: Date }
> = [
  ...Array.from({ length: 24 }, (_, hour) => ({
    title: `${hour}:00 ${hourStyleNames[hourStyle(hour)]}`,
    effect: { type: "hour", hour } as const,
    date: new Date(2026, 11, 10, hour, 0, 0),
  })),
  {
    title: "13:13:13 ゾロ目 (その時間の動きを虹色で)",
    effect: { type: "zorome", hour: 13 },
    date: new Date(2026, 11, 10, 13, 13, 13),
  },
  {
    title: "12/12 10:10:10 ゾロ目の日の紙吹雪",
    effect: { type: "zoromeDay" },
    date: new Date(2026, 11, 12, 10, 10, 10),
  },
  {
    title: "12/12 12:12:12 全部そろう瞬間",
    effect: { type: "allAligned" },
    date: new Date(2026, 11, 12, 12, 12, 12),
  },
  {
    title: "18:59:50 時が変わる前のカウントダウン (19 時の色)",
    effect: { type: "countdown", hour: 19 },
    date: new Date(2026, 11, 10, 18, 59, 50),
  },
];

const effectFrames = (effect: Effect, date: Date): Array<string> => {
  const frameCount = Math.ceil(((effectDuration(effect) + 600) / 1000) * fps);
  return Array.from({ length: frameCount }, (_, i) =>
    renderFaceSvg(view, {
      // 実機と同じように, 演出の間も時計は進む
      date: new Date(date.getTime() + Math.floor(i / fps) * 1000),
      chargeLevel: 72,
      charging: false,
      effect: { effect, elapsed: (i * 1000) / fps },
    }));
};

const animationFrames = animations.map((animation) => ({
  title: animation.title,
  frames: effectFrames(animation.effect, animation.date),
}));

fs.mkdirSync(outDir, { recursive: true });
for (const [i, scene] of scenes.entries()) {
  fs.writeFileSync(path.join(outDir, `scene-${i}.svg`), renderFaceSvg(view, scene.state));
}

const html = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<title>narumincho-clock-face preview</title>
<style>
  body { background: #222; color: #eee; font-family: sans-serif; }
  .grid { display: flex; flex-wrap: wrap; gap: 24px; }
  figure { margin: 0; }
  .face { width: 336px; height: 336px; border-radius: 48px; overflow: hidden; }
</style>
<p>Fitbit Versa 3 / Sense (336 × 336) の目安です. フォントは実機と違います.</p>
<div class="grid">
${scenes.map((scene, i) => `<figure><div class="face"><img src="scene-${i}.svg" width="336" height="336"></div><figcaption>${scene.title}</figcaption></figure>`).join("\n")}
${animationFrames.map((animation, i) => `<figure><div class="face" id="animation-${i}"></div><figcaption>${animation.title}</figcaption></figure>`).join("\n")}
</div>
<script>
const animations = ${JSON.stringify(animationFrames.map((a) => a.frames))};
animations.forEach((frames, i) => {
  const element = document.getElementById("animation-" + i);
  let index = 0;
  setInterval(() => {
    element.innerHTML = frames[index];
    index = (index + 1) % frames.length;
  }, ${1000 / fps});
});
</script>
</html>
`;
fs.writeFileSync(path.join(outDir, "index.html"), html);
console.log("wrote " + path.join(outDir, "index.html"));
