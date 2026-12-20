import {
  validateApplication,
  type ApplicationRecord,
  type ApplicationRepository,
} from './application'

const databaseName = 'hookem-applicant-2027'
const storeName = 'applications'
const recordKey = 'current'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onerror = () => reject(new Error('Browser storage is unavailable. Keep this page open and try saving again.'))
    request.onblocked = () => reject(new Error('Close other application tabs and try again.'))
    request.onsuccess = () => resolve(request.result)
  })
}

function checkRecord(value: unknown): ApplicationRecord | null {
  if (value === undefined) return null
  const record = value as ApplicationRecord
  if (!record || record.version !== 1 || record.event !== '2027' || !record.responses || !record.id || !['draft', 'submitted'].includes(record.status)) {
    throw new Error('Your saved application could not be read. It has not been overwritten.')
  }
  return record
}

async function write(application: ApplicationRecord): Promise<void> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    const store = transaction.objectStore(storeName)
    const request = store.get(recordKey)
    let failure: Error | null = null
    request.onsuccess = () => {
      try {
        const previous = checkRecord(request.result)
        if (previous?.status === 'submitted') {
          throw new Error('This application is already submitted. Reload to view your receipt.')
        }
        store.put(application, recordKey)
      } catch (error) {
        failure = error instanceof Error ? error : new Error('Could not save your application.')
        transaction.abort()
      }
    }
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onabort = transaction.onerror = () => {
      database.close()
      reject(failure ?? new Error('Your application could not be saved. Keep this page open and try again.'))
    }
  })
}

// IndexedDB preserves the actual résumé as well as the text draft on this device.
// No applicant information or files are transmitted by this prototype.
export const browserApplicationRepository: ApplicationRepository = {
  async load() {
    const database = await openDatabase()
    try {
      return await new Promise<ApplicationRecord | null>((resolve, reject) => {
        const request = database.transaction(storeName, 'readonly').objectStore(storeName).get(recordKey)
        request.onerror = () => reject(new Error('Your saved application could not be loaded. Please reload to try again.'))
        request.onsuccess = () => {
          try { resolve(checkRecord(request.result)) } catch (error) { reject(error) }
        }
      })
    } finally { database.close() }
  },
  async saveDraft(application) {
    if (application.status !== 'draft') throw new Error('Submitted applications cannot be edited.')
    await write(application)
  },
  async submit(application) {
    const error = validateApplication(application)
    if (error) throw new Error(error)
    const now = new Date().toISOString()
    const submitted: ApplicationRecord = { ...application, status: 'submitted', updatedAt: now, submittedAt: now }
    await write(submitted)
    return submitted
  },
}
