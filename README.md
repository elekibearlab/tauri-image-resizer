[English](README.en.md) | 日本語

# tauri-image-resizer

選んだ画像を Rust でまとめて縮小する、Tauri 2 のサンプルアプリです。\
解説用のため、最小限の実装にしています。

![画像を縮小したあとの画面](docs/images/app.png)

## 動かす

準備は公式の [Prerequisites](https://v2.tauri.app/start/prerequisites/) を参照してください。

```console
npm install
npm run tauri dev     # 開発
npm run tauri build   # インストーラを作る
```

縮小した画像は、元の画像と同じフォルダの `resized/` 配下に保存します。
