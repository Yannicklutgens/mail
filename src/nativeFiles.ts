import {Directory, Filesystem} from "@capacitor/filesystem";
import {FileOpener} from "@capacitor-community/file-opener";

// Android app: the WebView can't download a blob: url or show a pdf, so files are written with the
// Filesystem plugin and handed to Android

// where downloads go, in the public Documents folder (visible in the Files app)
export const SAVE_FOLDER = "Mail";

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    // a data: url, the base64 part comes after the comma
    reader.onload = () => resolve((reader.result as string).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// the name comes from the mail: no folders, nothing the filesystem chokes on
function safeName(filename: string) {
  // eslint-disable-next-line no-control-regex
  const name = filename.replace(/[/\\:*?"<>|\u0000-\u001f]/g, "_").replace(/^\.+/, "").trim();
  return name || "attachment";
}

async function exists(path: string, directory: Directory) {
  try {
    await Filesystem.stat({path, directory});
    return true;
  } catch {
    return false;
  }
}

// "report.pdf", then "report (1).pdf", ...
async function freePath(folder: string, filename: string, directory: Directory) {
  const dot = filename.lastIndexOf(".");
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  const ext = dot > 0 ? filename.slice(dot) : "";
  for (let i = 0; ; i++) {
    const path = `${folder}/${i === 0 ? filename : `${base} (${i})${ext}`}`;
    if (!(await exists(path, directory))) return path;
  }
}

// Opens the file in another app (Android asks which one). Throws when no app can open it.
export async function openFileNative(blob: Blob, filename: string, contentType: string) {
  const {uri} = await Filesystem.writeFile({
    path: `attachments/${safeName(filename)}`,
    data: await blobToBase64(blob),
    directory: Directory.Cache,
    recursive: true,
  });
  await FileOpener.open({filePath: uri, contentType: contentType || blob.type || "application/octet-stream"});
}

// Saves the file in Documents/Mail, returns the path shown to the user
export async function saveFileNative(blob: Blob, filename: string) {
  // only asks on Android 9 and older, newer versions don't need a permission for the app's own files
  await Filesystem.requestPermissions();
  const path = await freePath(SAVE_FOLDER, safeName(filename), Directory.Documents);
  await Filesystem.writeFile({
    path,
    data: await blobToBase64(blob),
    directory: Directory.Documents,
    recursive: true,
  });
  return `Documents/${path}`;
}
