English | [日本語](README.md)

# tauri-image-resizer

A Tauri 2 sample app that shrinks a batch of images with Rust.\
It is meant for explanation, so the implementation is kept to a minimum.

![The app after resizing images](docs/images/app.png)

## Run

See the official [Prerequisites](https://v2.tauri.app/start/prerequisites/).

```console
npm install
npm run tauri dev     # develop
npm run tauri build   # make installers
```

Resized images are saved to a `resized/` folder next to the originals.
