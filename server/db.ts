import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const { Pool } = pg

const here = dirname(fileURLToPath(import.meta.url))

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://screenwell:screenwell@127.0.0.1:55432/screenwell',
  max: 8,
})

export async function migrate(): Promise<void> {
  const directory = join(here, 'migrations')
  const files = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort()
  for (const file of files) {
    await pool.query(await readFile(join(directory, file), 'utf8'))
  }
}

export async function closeDatabase(): Promise<void> {
  await pool.end()
}
