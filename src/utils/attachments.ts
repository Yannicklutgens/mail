import {isNative} from "../platform.ts";
import {saveFileNative} from "../nativeFiles.ts";

// the backend's upload limit (backend/services/attachmentStore.ts)
export const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function isImage(type: string) {
  return /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(type)
}

// types the browser shows by itself in a new tab, without running anything from the mail
// (no html or svg: a blob: url runs in the app's origin)
export function opensInTab(type: string) {
  return /^(application\/pdf|text\/plain|audio\/[\w.+-]+|video\/[\w.+-]+)$/i.test(type)
}

export function attachmentIcon(type: string) {
  if (type.startsWith("image/")) return "image"
  if (type.startsWith("audio/")) return "musical-notes"
  if (type.startsWith("video/")) return "film"
  if (type === "application/pdf") return "document-text"
  if (/zip|compressed|tar|rar|7z/i.test(type)) return "archive"
  return "document"
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // the download has started by the time the click returns, but give slow browsers a moment
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// Download: the browser's download, in the Android app a file in Documents/Mail.
// Returns where the app saved it (nothing in the browser, it shows its own download)
export async function saveAttachment(blob: Blob, filename: string): Promise<string | undefined> {
  if (isNative) return await saveFileNative(blob, filename)
  downloadBlob(blob, filename)
  return undefined
}
