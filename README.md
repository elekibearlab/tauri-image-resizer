[English](README.en.md) | 日本語

# tauri-image-resizer

選んだ画像を Rust でまとめて縮小する、Tauri 2 のサンプルアプリです。\
解説用のため、最小限の実装にしています。

![画像を縮小したあとの画面](docs/images/app.png)

## 入っているもの

| しくみ | 場所 |
| --- | --- |
| コマンド（`#[tauri::command]` と `invoke`） | `src-tauri/src/lib.rs` の `resize_images`、`src/main.ts` |
| チャネル（縮小の進み具合を画面へ送る） | `Channel<Progress>` |
| イベント（縮小した枚数の合計を知らせる） | `app.emit("resized-count", …)` と `listen` |
| State（アプリ全体で持つ値） | `ResizedCount`（`Mutex<u32>`） |
| プラグイン（ファイルを選ぶダイアログ） | `tauri-plugin-dialog` |
| プラグイン（Explorer などで出力先を開く） | `tauri-plugin-opener` の `revealItemInDir` |
| 権限 | `src-tauri/capabilities/default.json` |

## 動かす

準備は公式の [Prerequisites](https://v2.tauri.app/start/prerequisites/) を参照してください。

```console
npm install
npm run tauri dev     # 開発
npm run tauri build   # インストーラを作る
```

縮小した画像は、元の画像と同じフォルダの `resized/` 配下に保存します。
