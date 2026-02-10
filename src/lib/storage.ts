import { mkdir, writeFile, BaseDirectory, readFile, exists } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';

/**
 * Ensures the existence of a directory within AppData
 */
async function ensureDir(dirName: string) {
  try {
    const isExist = await exists(dirName, { baseDir: BaseDirectory.AppData });
    if (!isExist) {
      await mkdir(dirName, { baseDir: BaseDirectory.AppData, recursive: true });
    }
  } catch (e) {
    console.error(`Failed to ensure directory ${dirName}`, e);
  }
}

/**
 * Saves a file to the local system (AppData/images/...)
 * @param file The File or Blob to save
 * @param fileName Recommended filename (e.g. product_123.jpg)
 * @returns The unique filename or null
 */
export async function saveLocalImage(file: File | Blob, fileName: string): Promise<string | null> {
  try {
    await ensureDir('images');
    
    // Create unique name to avoid collisions
    const ext = fileName.split('.').pop() || 'png';
    const timestamp = Date.now();
    const finalFileName = `img_${timestamp}_${Math.random().toString(36).substring(7)}.${ext}`;
    
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    
    await writeFile(`images/${finalFileName}`, uint8Array, { baseDir: BaseDirectory.AppData });
    
    return finalFileName;
  } catch (e) {
    console.error("Failed to save local image", e);
    return null;
  }
}

/**
 * Returns a URL for a local image stored in AppData/images
 * In Tauri v2, we use 'convertFileSrc' which might need the full path.
 */
export async function getLocalImageUrl(fileName: string): Promise<string | null> {
  if (!fileName) return null;
  try {
    // For Tauri v2, the asset protocol is usually 'asset://'
    // or we use convertFileSrc(fullPath)
    const appData = await appDataDir();
    const fullPath = await join(appData, 'images', fileName);
    
    // We import convertFileSrc dynamically to avoid SSR issues if any
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    return convertFileSrc(fullPath);
  } catch (e) {
    console.error("Failed to get local image URL", e);
    return null;
  }
}
