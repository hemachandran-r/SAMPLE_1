import bcrypt from 'bcryptjs'
import pool from './db.js'

async function createAdmin() {
  try {
    const username = (process.argv[2] ?? '').trim()

    if (!username || Array.from(username).length > 64) {
      throw new Error('Enter an Admin User ID of 1 to 64 characters.')
    }

    process.stdin.setEncoding('utf8')
    let input = ''

    for await (const chunk of process.stdin) {
      input += chunk
    }

    const password = Buffer.from(input.trim(), 'base64').toString('utf8')

    if (Array.from(password).length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('Use at least 12 characters and at most 72 UTF-8 bytes.')
    }

    const passwordHash = await bcrypt.hash(password, 12)

    await pool.execute(
      'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
      [username, passwordHash, 'admin'],
    )

    console.log(`Admin account created for ${username}.`)
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      console.error('That User ID already exists. Choose a different Admin User ID.')
    } else {
      console.error(error.message)
    }

    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

await createAdmin()