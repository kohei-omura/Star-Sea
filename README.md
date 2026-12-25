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
| `js/avatar.js` `js/pose.js` | 高頭身キャラの組み立て・着色・表情と、姿勢・動き |
| `js/looks.js` `js/dress.js` | キャラごとの見た目の設定と、衣装・武器・翼などの装い |
| `js/mons.js` | 敵とマスコット |
| `js/geo.js` `js/models.js` | 形づくりの道具と、組み立ての入口 |
| `js/stage.js` | 背景・カメラ・演出 |
| `js/toon.js` | アニメ調の質感（段階影・顔の影・天使の輪・輪郭線） |
| `js/motion.js` | 揺れもの・足の接地・動きのつなぎ・武器の軌跡 |
| `js/cv.js` `js/audio.js` | 声のセリフと表記、BGM・効果音・声の再生 |
| `js/world.js` | 空と雲・月・海・台座・映り込みの材質 |
| `js/post.js` | 画面の仕上げ（ブルーム・ACES・放射ブラー） |
| `js/march.js` `js/train.js` | 進軍と育成 |
| `js/screens.js` `js/main.js` | ホームなどの画面と起動 |
| `js/state.js` | 保存・召喚・引き継ぎ |
| `assets/m` `assets/p` `assets/v` | 3Dの部品・書き出した立ち絵・声。変えたら `sw.js` の `ART` も上げる |
| `tools/icon.html` | アプリアイコンの元の絵（1024px のSVG）。ここから `icons/` の各サイズを書き出す |
| `tools/avatar.html` | キャラクターと敵の一覧確認 |

## キャラを足す手順

1. `js/data.js` に性能と4つのセリフ、`js/looks.js` に見た目、`js/cv.js` に声とセリフを書く（期間限定は `lim: 1` と `LIMITED`）
2. 声：VOICEVOX を起動し、`node tools/lines.mjs > lines.json` → `python3 tools/voice.py lines.json assets/v 番号`（`pip install lameenc numpy`）
3. 立ち絵：`npm start` のまま `node tools/portraits.mjs http://localhost:8080 番号`
4. `npm test` で、声・絵・表記の抜けを確認

## 素材と権利表記

| 素材 | 出どころ |
|---|---|
| 人物の体・顔・髪の土台 | VRoid プロジェクトの CC0 サンプルモデル（[OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models)）を `tools/bake.py` で分解・加工 |
| 声 | [VOICEVOX](https://voicevox.hiroshiba.jp/)。使った声の名前は `js/cv.js` とゲーム内「ゲーム情報」に「VOICEVOX:名前」で表記。声を変えるときは、各キャラの利用規約（他キャラの声への利用可否）を確認する |

使用ライブラリ：three.js（MIT）、Zen Maru Gothic・Shippori Mincho（SIL OFL 1.1）
