import "./styles.css";
import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";

type Progress = { done: number; total: number; name: string };
type Resized = { name: string; before: number; after: number };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const resizeButton = $<HTMLButtonElement>("resize");
const status = $("status");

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
    const results = await invoke<Resized[]>("resize_images", { paths, maxWidth, onProgress });
    for (const { name, before, after } of results) {
      const item = document.createElement("li");
      item.innerHTML = `<span class="name">${name}</span>
        <span class="sizes">${formatSize(before)} → <b>${formatSize(after)}</b></span>
        <span class="saved">-${Math.round((1 - after / before) * 100)}%</span>`;
      $("results").append(item);
    }
    const before = results.reduce((sum, r) => sum + r.before, 0);
    const after = results.reduce((sum, r) => sum + r.after, 0);
    $("summary").textContent = `${formatSize(before)} → ${formatSize(after)}`;
    status.textContent = `Done: ${results.length} images`;
  } catch (error) {
    showError(error);
  } finally {
    resizeButton.disabled = false;
  }
});

listen<number>("resized-count", (event) => {
  $("count").textContent = String(event.payload);
});
