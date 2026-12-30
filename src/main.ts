// The window side of the app. It handles the buttons and asks Rust to do the file work.
import "./styles.css";
import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

// The shapes of the data Rust sends. Keep them in step with the structs in `lib.rs`.
type Progress = { done: number; total: number; name: string };
type Resized = { name: string; before: number; after: number; path: string };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const resizeButton = $<HTMLButtonElement>("resize");
const status = $("status");

// The current choices on the screen.
let paths: string[] = [];
let maxWidth = 640;

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

function showError(error: unknown) {
  status.textContent = String(error);
  status.classList.add("error");
}

function setProgress(done: number, total: number) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  $("bar-fill").style.width = `${percent}%`;
  $("percent").textContent = `${percent}%`;
}

$("width").addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest("button");
  if (!button) return;
  maxWidth = Number(button.dataset.width);
  $("width").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === button));
});

// Opens the system's file dialog (the dialog plugin). We get back file paths, not file contents.
$("choose").addEventListener("click", async () => {
  try {
    const selected = await open({
      multiple: true,
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg"] }],
    });
    if (!selected) return;
    paths = selected;
    $("selected").textContent = `${paths.length} images selected`;
    resizeButton.disabled = paths.length === 0;
  } catch (error) {
    showError(error);
  }
});

resizeButton.addEventListener("click", async () => {
  // The receiving end of the channel. `onmessage` runs each time Rust calls `send`.
  const onProgress = new Channel<Progress>();
  onProgress.onmessage = ({ done, total, name }) => {
    setProgress(done, total);
    status.textContent = `${done} / ${total}  ${name}`;
  };

  status.classList.remove("error");
  $("results").replaceChildren();
  $("summary").textContent = "";
  setProgress(0, paths.length);
  resizeButton.disabled = true;
  try {
    // Calls the Rust command. The promise resolves when every image is done.
    const results = await invoke<Resized[]>("resize_images", { paths, maxWidth, onProgress });
    for (const { name, before, after, path } of results) {
      const item = document.createElement("li");
      item.innerHTML = `<span class="name">${name}</span>
        <span class="sizes">${formatSize(before)} → <b>${formatSize(after)}</b></span>
        <span class="saved">-${Math.round((1 - after / before) * 100)}%</span>
        <button class="open">Open →</button>`;
      // The opener plugin shows the file, selected, in Explorer / Finder.
      item.querySelector("button")!.onclick = () => revealItemInDir(path).catch(showError);
      $("results").append(item);
    }
    const before = results.reduce((sum, r) => sum + r.before, 0);
    const after = results.reduce((sum, r) => sum + r.after, 0);
    $("summary").textContent = `${formatSize(before)} → ${formatSize(after)}`;
    status.textContent = `Done: ${results.length} images`;
    // When everything is done, show all the new files at once.
    await revealItemInDir(results.map((r) => r.path));
  } catch (error) {
    showError(error);
  } finally {
    resizeButton.disabled = false;
  }
});

// Waits for the event that Rust sends with `emit`.
listen<number>("resized-count", (event) => {
  $("count").textContent = String(event.payload);
});
