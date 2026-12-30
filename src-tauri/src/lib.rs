//! The Rust side of the app (the "Core").
//! The window is a web page, and it cannot freely touch your files.
//! So the page asks Rust to do that work, and Rust sends the answer back.

use std::{fs, path::Path, sync::Mutex};

use image::imageops::FilterType;
use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, Emitter, State};

/// Sent to the window after each image, so the progress bar can move.
///
/// Values that cross between Rust and JavaScript travel as JSON.
/// `Serialize` turns this struct into JSON, and `camelCase` renames
/// the fields to the usual JavaScript style.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
    done: usize,
    total: usize,
    name: String,
}

/// One row of the result table.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Resized {
    name: String,
    before: u64,
    after: u64,
    /// Where the resized copy was saved. The window uses it to show the file.
    path: String,
}

/// How many images this app has resized since it started.
///
/// This is the app's "State": it stays alive between commands.
/// Several commands may run at once, so `Mutex` lets only one change it at a time.
type ResizedCount = Mutex<u32>;

/// A "command": a Rust function that JavaScript can call with `invoke("resize_images", ...)`.
///
/// - `async` keeps the window responsive while the images are processed.
/// - Tauri fills in `app` and `count` by itself. JavaScript passes only the rest,
///   using camelCase names (`max_width` here is `maxWidth` there).
/// - `Ok` resolves the promise in JavaScript, and `Err` makes it throw.
#[tauri::command]
async fn resize_images(
    app: AppHandle,
    count: State<'_, ResizedCount>,
    paths: Vec<String>,
    max_width: u32,
    on_progress: Channel<Progress>,
) -> Result<Vec<Resized>, String> {
    let mut results = Vec::new();
    for (i, path) in paths.iter().enumerate() {
        let src = Path::new(path);
        // `map_err` turns the error into text, so `?` can send it to the window.
        let image = image::open(src).map_err(|e| e.to_string())?;

        // The originals are never overwritten: copies go into `resized/`.
        // (`unwrap` is fine here because a chosen file always has a folder and a name.)
        let out_dir = src.parent().unwrap().join("resized");
        fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
        let name = src.file_name().unwrap().to_string_lossy().to_string();
        let dst = out_dir.join(&name);

        // Small images are copied as they are, so they never get blurry.
        let image = if image.width() > max_width {
            image.resize(max_width, u32::MAX, FilterType::Lanczos3)
        } else {
            image
        };
        image.save(&dst).map_err(|e| e.to_string())?;

        results.push(Resized {
            name: name.clone(),
            before: fs::metadata(src).map_err(|e| e.to_string())?.len(),
            after: fs::metadata(&dst).map_err(|e| e.to_string())?.len(),
            path: dst.to_string_lossy().to_string(),
        });
        // A "channel" sends many messages back while one command is still running.
        on_progress
            .send(Progress { done: i + 1, total: paths.len(), name })
            .map_err(|e| e.to_string())?;
    }

    // The braces release the lock as soon as the count is updated.
    let total = {
        let mut count = count.lock().unwrap();
        *count += results.len() as u32;
        *count
    };
    // An "event" is a named message. Anything listening for the name receives it.
    app.emit("resized-count", total).map_err(|e| e.to_string())?;
    Ok(results)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Plugins add features: a file picker, and showing a file in Explorer / Finder.
        // Each one also needs a permission in `capabilities/default.json`.
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        // Registers the State, so commands can receive it.
        .manage(ResizedCount::default())
        // Only the commands listed here can be called from JavaScript.
        .invoke_handler(tauri::generate_handler![resize_images])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
