# fitbit-clock-face

Fitbit Versa 3 / Sense 向けの文字盤です.

- 年月日と曜日 (エスペラント)
- 時:分:秒
- 右端の電池残量バー (30% 以下でオレンジ, 15% 以下で赤, 充電中は水色)
- 生まれてからの日数 (tagoj) と年数 (jaroj)

## 設定

スマホの Fitbit アプリの文字盤の設定画面で誕生日 (年, 月, 日) を入力すると,
日数と年数の計算に使われます. 未入力のときは 1998-10-28 として計算します.

## 開発

```sh
npm ci
npm run build
```

Fitbit OS Simulator を起動した状態で

```ps1
npm run debug
bi
```
