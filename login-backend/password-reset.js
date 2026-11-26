import 'dotenv/config'
import { createHash, randomBytes } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import nodemailer from 'nodemailer'
import pool from './db.js'

const router = Router()
const smtpPort = Number(process.env.SMTP_PORT || 587)

const mailer = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: smtpPort,
  secure: smtpPort === 465,
  requireTLS: smtpPort !== 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
  connectionTimeout: 10000,
  socketTimeout: 15000,
})

const resetLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { message: 'Too many reset requests. Try again in 15 minutes.' },
})

router.post('/forgot-password', resetLimit, async (req, res) => {
  const { userId, email } = req.body ?? {}
  const username = typeof userId === 'string' ? userId.trim() : ''
  const address = typeof email === 'string' ? email.trim() : ''

  if (
    !username || username.length > 64 ||
    address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
  ) {
    return res.status(400).json({ message: 'Enter your User ID and Email ID.' })
  }

  const message = 'If the details match an account, a reset link will be sent.'

  try {
    const [rows] = await pool.execute(
      `SELECT u.id, m.email
       FROM users AS u
       JOIN managed_users AS m ON m.employee_id = u.username
       WHERE u.username = ? AND m.email = ? AND u.role = 'user'
       LIMIT 1`,
      [username, address],
    )

    const user = rows[0]
    if (!user) return res.json({ message })

    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest()
    const resetUrl = new URL('/', process.env.FRONTEND_ORIGIN)
    resetUrl.hash = `reset=${token}`

    await pool.execute(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 15 MINUTE)
       ON DUPLICATE KEY UPDATE
         token_hash = VALUES(token_hash),
         expires_at = VALUES(expires_at)`,
      [user.id, tokenHash],
    )

    await mailer.sendMail({
      from: process.env.SMTP_FROM,
      to: user.email,
      subject: 'Reset your Library Portal password',
      text: `Open this link to reset your password:\n\n${resetUrl}\n\nThis link expires in 15 minutes.`,
    })
  } catch (error) {
    console.error('Password reset request failed:', error.code ?? error.name)
  }

  return res.json({ message })
})

export default router