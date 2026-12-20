use std::{fs, path::Path, sync::Mutex};

use image::imageops::FilterType;
use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, Emitter, State};

/// Sent to the window after each image, so the progress bar can move.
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
}

/// How many images this app has resized since it started.
type ResizedCount = Mutex<u32>;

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
        let image = image::open(src).map_err(|e| e.to_string())?;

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
        });
        on_progress
            .send(Progress { done: i + 1, total: paths.len(), name })
            .map_err(|e| e.to_string())?;
    }

    let total = {
        let mut count = count.lock().unwrap();
        *count += results.len() as u32;
        *count
    };
    app.emit("resized-count", total).map_err(|e| e.to_string())?;
    Ok(results)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(ResizedCount::default())
        .invoke_handler(tauri::generate_handler![resize_images])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
