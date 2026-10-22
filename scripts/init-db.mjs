import { openApplicationDatabase, defaultDatabasePath } from '../lib/server/application-database.ts'

const database = openApplicationDatabase()
database.close()
console.log(`Local application database ready: ${defaultDatabasePath}`)
