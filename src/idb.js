const DB_NAME = 'napraw-to-offline';
const DB_VERSION = 1;
const STORE = 'actions';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, callback) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    Promise.resolve(callback(store))
      .then((value) => {
        tx.oncomplete = () => {
          db.close();
          resolve(value);
        };
      })
      .catch((error) => {
        db.close();
        reject(error);
      });
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function queueAction(action) {
  return withStore('readwrite', (store) => {
    store.put({ ...action, queuedAt: new Date().toISOString() });
  });
}

export async function getQueuedActions() {
  return withStore('readonly', (store) =>
    new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt)));
      request.onerror = () => reject(request.error);
    })
  );
}

export async function removeQueuedAction(id) {
  return withStore('readwrite', (store) => store.delete(id));
}

export async function clearQueuedActions() {
  return withStore('readwrite', (store) => store.clear());
}
