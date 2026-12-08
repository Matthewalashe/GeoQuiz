/**
 * Keeps picked photos on this device while a form is unfinished, so a phone that reloads the page
 * (switching apps, opening the camera) doesn't lose them. Uses IndexedDB, which holds files;
 * every call fails quietly when storage is blocked.
 */
const DB = 'wanda_files', STORE = 'files'

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no storage')); return }
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req?.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

/** Keep a file (or forget it when file is empty). */
export function keepFile(key, file) {
  return run('readwrite', (s) => (file ? s.put({ file, name: file.name || 'image.jpg', type: file.type }, key) : s.delete(key))).catch(() => {})
}

/** The kept file as a File, or null. */
export async function keptFile(key) {
  try {
    const v = await run('readonly', (s) => s.get(key))
    if (!v?.file) return null
    return v.file instanceof File ? v.file : new File([v.file], v.name, { type: v.type })
  } catch { return null }
}

export const forgetFile = (key) => keepFile(key, null)
