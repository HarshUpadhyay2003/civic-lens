/**
 * Native IndexedDB Image Store for CivicLens Clean
 * Solves QuotaExceededError when storing high-resolution photographic evidence.
 */

const DB_NAME = "civiclens_db_v0";
const DB_VERSION = 1;
const STORE_NAME = "report_images";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this environment"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Save an image base64 data URL to IndexedDB under the report ID.
 */
export async function saveImageToIDB(id: string, dataUrl: string): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(dataUrl, id);

      req.onsuccess = () => resolve(true);
      req.onerror = () => {
        console.error("Failed to store image in IndexedDB", req.error);
        reject(req.error);
      };
    });
  } catch (e) {
    console.error("IndexedDB open error during saveImageToIDB", e);
    return false;
  }
}

/**
 * Retrieve an image base64 data URL from IndexedDB by report ID.
 */
export async function getImageFromIDB(id: string): Promise<string | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        resolve(req.result || null);
      };
      req.onerror = () => {
        console.error("Failed to fetch image from IndexedDB", req.error);
        resolve(null);
      };
    });
  } catch (e) {
    console.error("IndexedDB open error during getImageFromIDB", e);
    return null;
  }
}

/**
 * Delete an image from IndexedDB by report ID.
 */
export async function deleteImageFromIDB(id: string): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);

      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/**
 * Clear all images from IndexedDB.
 */
export async function clearAllImagesFromIDB(): Promise<boolean> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();

      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}
