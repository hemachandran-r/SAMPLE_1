import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import pool from './db.js'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'

const app = express()
const port = Number(process.env.PORT || 5000)

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
}))

app.use(express.json({ limit: '16kb' }))  // Existing line above

async function requireUser(req, res, next) {
  const authorization = req.get('Authorization') ?? ''
  const match = /^Bearer (\S+)$/i.exec(authorization)

  if (!match) {
    return res.status(401).json({ message: 'Please log in.' })
  }

  let accountId

  try {
    const token = jwt.verify(match[1], process.env.AUTH_SECRET, {
      algorithms: ['HS256'],
    })

    accountId = token.accountToken === true ? token.sub : ''
  } catch {
    return res.status(401).json({ message: 'Please log in again.' })
  }

  if (typeof accountId !== 'string' || !/^\d+$/.test(accountId)) {
    return res.status(401).json({ message: 'Please log in again.' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT role FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [accountId],
    )

    if (!rows[0]) {
      return res.status(401).json({ message: 'Please log in again.' })
    }

    req.accountId = accountId
    req.userRole = rows[0].role
    return next()
  } catch (error) {
    return next(error)
  }
}

function requireAdmin(req, res, next) {
  if (req.userRole !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' })
  }

  return next()
}  // Last line to paste
app.post('/api/auth', async (req, res, next) => {
  const { username, password, confirmPassword } = req.body ?? {}
  const name = typeof username === 'string' ? username.trim() : ''

  if (!name || Array.from(name).length > 64) {
    return res.status(400).json({ message: 'Enter a username of 1–64 characters.' })
  }

  if (
    typeof password !== 'string' ||
    password.length < 4 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'Use at least 4 characters and at most 72 UTF-8 bytes.',
    })
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords must match.' })
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12)
    await pool.execute(
      'INSERT INTO users (username, password_hash) VALUES (?, ?)',
      [name, passwordHash],
    )
    return res.status(201).json({ message: 'Account created. You can log in now.' })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'That username is already taken.' })
    }
    return next(error)
  }
})

app.post('/api/auth/login', async (req, res, next) => {
  const { userId, password } = req.body ?? {}
  const username = typeof userId === 'string' ? userId.trim() : ''

  if (
    !username ||
    typeof password !== 'string' ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({ message: 'Enter a valid User ID and password.' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT CAST(id AS CHAR) AS account_id, username, password_hash, role FROM users WHERE username = ? AND deleted_at IS NULL LIMIT 1',
      [username],
    )
    const user = rows[0]

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'User ID or password is incorrect.' })
    }

   const token = jwt.sign({ accountToken: true }, process.env.AUTH_SECRET, {
  subject: user.account_id,
  expiresIn: '1h',
})

return res.json({
  username: user.username,
  role: user.role,
  token,
})
  } catch (error) {
    return next(error)
  }
})

app.get('/api/books', requireUser, async (req, res, next) => {
  try {
    const [books] = await pool.query(`
      SELECT book_id, chapter, isbn, cluster,
             DATE_FORMAT(received_date, '%Y-%m-%d') AS received_date,
             DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date
      FROM books
      ORDER BY received_date DESC, book_id
    `)

    return res.json(books)
  } catch (error) {
    console.error('GET /api/books:', error.code, error.message)
    return next(error)
  }
})

app.post('/api/books', requireUser, requireAdmin, async (req, res, next) => {
  const body = req.body ?? {}
  const readText = (key) =>
    typeof body[key] === 'string' ? body[key].trim() : ''

  const bookId = readText('book_id')
  const bookNumber = readText('chapter')
  const isbn = readText('isbn').replace(/[\s-]/g, '').toUpperCase()
  const cluster = readText('cluster')
  const receivedDate = readText('received_date')
  const dueDate = readText('due_date')

  if (
    !bookId || bookId.length > 64 ||
    !bookNumber || bookNumber.length > 64 ||
    !cluster || cluster.length > 100
  ) {
    return res.status(400).json({
      message: 'Enter a valid Book ID, Book Number, and Cluster.',
    })
  }

  if (!/^(\d{9}[\dX]|\d{13})$/.test(isbn)) {
    return res.status(400).json({
      message: 'Enter a 10- or 13-character ISBN. ISBN-10 may end in X.',
    })
  }

  function isValidDate(value) {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value)
    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
  }

  if (!isValidDate(receivedDate) || !isValidDate(dueDate) || dueDate < receivedDate) {
    return res.status(400).json({
      message: 'Enter valid dates. Due Date must be on or after Received Date.',
    })
  }

  try {
    await pool.execute(
      `INSERT INTO books
        (book_id, chapter, isbn, cluster, received_date, due_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [bookId, bookNumber, isbn, cluster, receivedDate, dueDate],
    )

    return res.status(201).json({ message: 'Book added successfully.' })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'That Book ID already exists.' })
    }

    return next(error)
  }
})
app.get('/api/managed-users', requireUser, requireAdmin, async (req, res, next) => {
  try {
   const [users] = await pool.query(`
  SELECT u.username AS user_id, m.full_name, m.department,
         m.gender, m.email, u.role
  FROM users AS u
  LEFT JOIN managed_users AS m ON m.employee_id = u.username
  WHERE u.deleted_at IS NULL
  ORDER BY u.username
`)

    return res.json(users)
 } catch (error) {
  console.error('View Users failed:', error.code ?? error.name, error.message)
  return next(error)
}
})
app.delete('/api/managed-users/:userId', requireUser, requireAdmin, async (req, res, next) => {
  let connection

  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const [admins] = await connection.execute(
      'SELECT role FROM users WHERE id = ? FOR UPDATE',
      [req.accountId],
    )

    if (admins[0]?.role !== 'admin') {
      await connection.rollback()
      return res.status(403).json({ message: 'Admin access required.' })
    }

    const [accounts] = await connection.execute(
      `SELECT CAST(id AS CHAR) AS account_id, username
       FROM users WHERE username = ? FOR UPDATE`,
      [req.params.userId],
    )

    const target = accounts[0]

    if (!target) {
      await connection.rollback()
      return res.status(404).json({ message: 'User account not found.' })
    }

    if (target.account_id === req.accountId) {
      await connection.rollback()
      return res.status(409).json({
        message: 'You cannot delete the account you are signed in with.',
      })
    }

    await connection.execute(
  'UPDATE users SET deleted_at = UTC_TIMESTAMP() WHERE id = ?',
  [target.account_id],
)

    await connection.commit()
    return res.json({ message: 'User deactivated' })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        return next(rollbackError)
      }
    }

    return next(error)
  } finally {
    connection?.release()
  }
})
app.patch('/api/managed-users/:userId', requireUser, requireAdmin, async (req, res, next) => {
  const body = req.body ?? {}
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''

if (!fullName || fullName.length > 100) {
  return res.status(400).json({
    message: 'Enter a name of 1 to 100 characters.',
  })
}
  const readText = (key) => typeof body[key] === 'string' ? body[key].trim() : ''

  const newUserId = readText('user_id')
  const department = readText('department')
  const email = readText('email')
  const { gender, role, password = '' } = body

  if (
    !newUserId || newUserId.length > 64 ||
    !department || department.length > 100 ||
    !['Male', 'Female'].includes(gender) ||
    !['user', 'admin'].includes(role) ||
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({
      message: 'Enter a valid User ID, Department, Gender, Email ID, and Role.',
    })
  }

  if (
    typeof password !== 'string' ||
    (password !== '' && Array.from(password).length < 4) ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'Leave the password blank or use at least 4 characters and at most 72 UTF-8 bytes.',
    })
  }

  let connection

  try {
    const passwordHash = password ? await bcrypt.hash(password, 12) : null
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const [admins] = await connection.execute(
      'SELECT role FROM users WHERE id = ? FOR UPDATE',
      [req.accountId],
    )

    if (admins[0]?.role !== 'admin') {
      await connection.rollback()
      return res.status(403).json({ message: 'Admin access required.' })
    }

    const [accounts] = await connection.execute(
      'SELECT CAST(id AS CHAR) AS account_id, username FROM users WHERE username = ? FOR UPDATE',
      [req.params.userId],
    )
    const current = accounts[0]

    if (!current) {
      await connection.rollback()
      return res.status(404).json({ message: 'User account not found.' })
    }

    if (current.account_id === req.accountId && role !== 'admin') {
      await connection.rollback()
      return res.status(409).json({ message: 'You cannot remove your own admin role.' })
    }

    await connection.execute(
      `UPDATE users
       SET username = ?, role = ?, password_hash = COALESCE(?, password_hash)
       WHERE id = ?`,
      [newUserId, role, passwordHash, current.account_id],
    )

    if (newUserId !== current.username) {
      const [result] = await connection.execute(
        'UPDATE managed_users SET employee_id = ? WHERE employee_id = ?',
        [newUserId, current.username],
      )

      if (result.affectedRows === 0) {
        // Create a profile for an older account with no employee record.
        await connection.execute(
          `INSERT INTO managed_users (employee_id, department, gender, email)
           VALUES (?, ?, ?, ?)`,
          [newUserId, department, gender, email],
        )
      }
    }

    await connection.execute(
  `INSERT INTO managed_users (employee_id, full_name, department, gender, email)
   VALUES (?, ?, ?, ?, ?)
   ON DUPLICATE KEY UPDATE
     full_name = VALUES(full_name),
     department = VALUES(department),
     gender = VALUES(gender),
     email = VALUES(email)`,
  [newUserId, fullName, department, gender, email],
)
    await connection.commit()
    return res.json({ message: 'User details updated.' })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        return next(rollbackError)
      }
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'That User ID already exists.' })
    }

    return next(error)
  } finally {
    connection?.release()
  }
})
app.post('/api/managed-users', requireUser, requireAdmin, async (req, res, next) => {
  const body = req.body ?? {}
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''

if (!fullName || fullName.length > 100) {
  return res.status(400).json({ message: 'Enter a name of 1 to 100 characters.' })
}
  const employeeId = typeof body.employee_id === 'string' ? body.employee_id.trim() : ''
  const department = typeof body.department === 'string' ? body.department.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const { gender, password, role } = body

if (!['user', 'admin'].includes(role)) {
  return res.status(400).json({
    message: 'Select User or Admin.',
  })
}

  if (
    !employeeId || employeeId.length > 64 ||
    !department || department.length > 100 ||
    !['Male', 'Female'].includes(gender) ||
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({
      message: 'Enter a valid Employee ID, Department, Gender, and Email ID.',
    })
  }

  let connection
  let insertTable = ''

  try {
   if (
  typeof password !== 'string' ||
  Array.from(password).length < 4 ||
  Buffer.byteLength(password, 'utf8') > 72
) {
  return res.status(400).json({
    message: 'Use at least 4 characters and at most 72 UTF-8 bytes.',
  })
}

const passwordHash = await bcrypt.hash(password, 12)

    connection = await pool.getConnection()
    await connection.beginTransaction()
await connection.execute(
  'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
  [employeeId, passwordHash, role],
)

await connection.execute(
  `INSERT INTO managed_users (employee_id, full_name, department, gender, email)
   VALUES (?, ?, ?, ?, ?)`,
  [employeeId, fullName, department, gender, email],
)

    await connection.commit()

    res.set('Cache-Control', 'no-store')
    return res.status(201).json({
      message: 'User account created.',
      userId: employeeId,
      
    })
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        return next(rollbackError)
      }
    }

    if (error.code === 'ER_DUP_ENTRY') {
      console.error('Add User duplicate:', error.sqlMessage ?? error.message)
      return res.status(409).json({
        message: 'That Employee ID already has a user record or login.',
      })
    }

    return next(error)
  } finally {
    connection?.release()
  }
})
app.use((error, req, res, next) => {
  console.error(req.method, req.path, error.code ?? error.name, error.message)

  if (res.headersSent) return next(error)

  return res.status(error.status || 500).json({
    message: 'The server could not complete the request.',
  })
})
app.listen(Number(process.env.PORT || 5000), '127.0.0.1', () => {
  console.log(`Backend running at http://127.0.0.1:${process.env.PORT || 5000}`)
})