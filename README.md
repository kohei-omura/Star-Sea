# ASTRAL ORDER：星海のオラクル

星をつないで仲間と戦う、縦持ちのパズルRPG。広告・課金・データ収集はなく、オフラインで遊べます。

| 遊び | 内容 |
|---|---|
| ストーリー | 6章48ステージ。星をなぞって消すパズルバトル |
| 星塔 | 上限のない登り詰め |
| 曜日の冒険 | 1日3回、強化素材を集める |
| 星海進軍 | 片手で遊べる3分サバイバル |
| 星詠み育成 | 12ターンで仲間を鍛え、能力ボーナスを得る |

## 動かす

| やること | コマンド |
|---|---|
| 遊ぶ | `npm start` → http://localhost:8080 |
| テスト | `npm test` |
| 通しプレイの確認 | `npm start` を動かしたまま `npm run e2e`（Playwright が必要） |
| 難易度の確認 | `npm run balance` |
| iPhoneアプリ | [docs/APPSTORE.md](docs/APPSTORE.md) |

ビルドは不要で、そのまま GitHub Pages で公開できます。**ファイルを変えたら `sw.js` の `VER` を上げてください。** 上げないと、遊んだことのある端末には古い版が表示され続けます。

## ファイル

| 場所 | 役割 |
|---|---|
| `js/data.js` `js/story.js` | 仲間・ステージ・確率・物語。調整はここ |
| `js/puzzle.js` `js/battle.js` | ルール（画面なし） |
| `js/battleui.js` `js/board.js` | バトル画面 |
| `js/models.js` `js/stage.js` | 3Dキャラクターと背景 |
| `js/toon.js` | アニメ調の質感（段階影・顔の影・天使の輪・輪郭線） |
| `js/motion.js` | 揺れもの・足の接地・動きのつなぎ・武器の軌跡 |
| `js/post.js` | 画面の仕上げ（ブルーム・ACES・放射ブラー） |
| `js/march.js` `js/train.js` | 進軍と育成 |
| `js/screens.js` `js/main.js` | ホームなどの画面と起動 |
| `js/state.js` | 保存・召喚・引き継ぎ |
| `tools/gallery.html` | キャラクターの一覧確認 |

使用ライブラリ：three.js（MIT）、Zen Maru Gothic・Shippori Mincho（SIL OFL 1.1）
