English | [日本語](README.md)

# tauri-image-resizer

A Tauri 2 sample app that shrinks a batch of images with Rust.\
It is meant for explanation, so the implementation is kept to a minimum.

![The app after resizing images](docs/images/app.png)

## What's inside

| Feature | Where |
| --- | --- |
| Commands (`#[tauri::command]` and `invoke`) | `resize_images` in `src-tauri/src/lib.rs`, `src/main.ts` |
| Channels (streaming progress to the screen) | `Channel<Progress>` |
| Events (announcing the total number resized) | `app.emit("resized-count", …)` and `listen` |
| State (app-wide values) | `ResizedCount` (`Mutex<u32>`) |
| Plugins (file picker dialog) | `tauri-plugin-dialog` |
| Plugins (show output in Explorer / Finder) | `revealItemInDir` from `tauri-plugin-opener` |
| Permissions | `src-tauri/capabilities/default.json` |

## Run

See the official [Prerequisites](https://v2.tauri.app/start/prerequisites/).

```console
npm install
npm run tauri dev     # develop
npm run tauri build   # make installers
```

Resized images are saved to a `resized/` folder next to the originals.
