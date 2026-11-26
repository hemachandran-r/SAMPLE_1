import { useRef, useState } from 'react'
import axios from 'axios'
// C:\Login page app\frontend\Dashboard.jsx
import Dashboard from './Dashboard'
import BooksPanel from './BooksPanel.jsx'

const DEMO_ID = 'demo'
const DEMO_PASSWORD = 'Demo123!'
const REMEMBER_KEY = 'account-portal-demo-user'

const stars = Array.from({ length: 230 }, (_, index) => ({
  x: (index * 137.51) % 1200,
  y: (index * 61.73) % 415,
  radius: index % 13 === 0 ? 1.8 : 0.8,
  opacity: 0.25 + (index % 6) * 0.1,
}))

const forest = [
  { count: 43, base: 630, height: 118, color: '#6230a8' },
  { count: 32, base: 710, height: 160, color: '#492085' },
  { count: 24, base: 810, height: 205, color: '#30105d' },
]

function Landscape() {
  return (
    <svg
      className="landscape"
      viewBox="0 0 1200 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="night-sky" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#69269e" />
          <stop offset="58%" stopColor="#c262dc" />
          <stop offset="100%" stopColor="#57249b" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0 9 24 4 22 16 43 10 40 23 61 16 57 30 80
             21 76 36 94 5 91 5 100 -5 100 -5 91 -36 94
             -21 76 -30 80 -16 57 -23 61 -10 40 -16 43 -4 22 -9 24Z"
        />
      </defs>

      <rect width="1200" height="720" fill="url(#night-sky)" />

      {stars.map(({ x, y, radius, opacity }) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={radius}
          fill="#fff1ff"
          opacity={opacity}
        />
      ))}

      <path
        fill="#803cb3"
        d="M0 266 28 297 65 287 110 325 178 345 230 383 284 354
           330 377 391 331 427 347 482 306 544 352 601 325 668 357
           716 317 770 347 821 320 873 370 918 351 958 380
           1013 331 1057 348 1110 305 1150 320 1200 280V720H0Z"
      />

      <path
        fill="#6c31a7"
        d="M0 383 65 403 129 373 200 429 268 405 336 455 399 409
           486 430 565 398 641 437 701 408 754 441 818 403 884 448
           940 420 1000 455 1070 398 1135 423 1200 382V720H0Z"
      />

      {forest.map(({ count, base, height, color }, layer) => (
        <g key={color} fill={color}>
          {Array.from({ length: count }, (_, index) => {
            const x = -20 + (1240 * index) / (count - 1)
            const scale = (height + ((index * 43 + layer * 29) % 121)) / 100
            const y = base - scale * 100 + ((index * 19) % 47)

            return (
              <use
                key={index}
                href="#pine"
                transform={`translate(${x} ${y}) scale(${scale * 0.48} ${scale})`}
              />
            )
          })}
        </g>
      ))}
    </svg>
  )
}

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      {name === 'user' ? (
        <>
          <circle cx="12" cy="7" r="3" fill="currentColor" />
          <path d="M5 20v-2a7 7 0 0 1 14 0v2z" fill="currentColor" />
        </>
      ) : (
        <>
          <path
            d={name === 'unlocked'
              ? 'M9 11V7a3 3 0 0 1 6 0'
              : 'M8 11V8a4 4 0 0 1 8 0v3'}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor" />
        </>
      )}
    </svg>
  )
}

function PasswordField({ id, label, autoComplete }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="field">
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        placeholder={label}
        autoComplete={autoComplete}
        required
      />
      <button
        className="field-icon icon-button"
        type="button"
        aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon name={visible ? 'unlocked' : 'lock'} />
      </button>
    </div>
  )
}

export default function App() {
  const accounts = useRef(new Map([[DEMO_ID, DEMO_PASSWORD]]))
  const [registering, setRegistering] = useState(false)
  // const [signedInUser, setSignedInUser] = useState('')
  const [signedInUser, setSignedInUser] = useState(() => {
  try {
    const saved = JSON.parse(localStorage.getItem('library-login') ?? 'null')
    return typeof saved?.token === 'string' && saved.token ? saved : ''
  } catch {
    return ''
  }
})
  const [userId, setUserId] = useState(
    () => localStorage.getItem(REMEMBER_KEY) ?? '',
  )
  const [remember, setRemember] = useState(Boolean(userId))
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  function clearFeedback() {
    setError('')
    setMessage('')
  }

  function switchForm() {
    clearFeedback()
    setRegistering((current) => !current)
  }

async function handleSubmit(event) {
  event.preventDefault()
  clearFeedback()

  const form = new FormData(event.currentTarget)
  const username = String(form.get('username') ?? '').trim()
  const password = String(form.get('password') ?? '')
  const apiUrl = import.meta.env.VITE_API_URL

  try {
    if (registering) {
      const { data } = await axios.post(`${apiUrl}/api/auth/register`, {
        username,
        password,
        confirmPassword: String(form.get('confirmPassword') ?? ''),
      })

      setUserId(username)
      setRegistering(false)
      setMessage(data.message)
      return
    }

    const { data } = await axios.post(`${apiUrl}/api/auth/login`, {
      userId: username,
      password,
    })

    setUserId(data.username)
    localStorage.setItem('library-login', JSON.stringify(data))
    setSignedInUser(data)
  

    try {
      if (remember) {
        localStorage.setItem(REMEMBER_KEY, data.username)
      } else {
        localStorage.removeItem(REMEMBER_KEY)
      }
    } catch {
      // The login can still succeed if browser storage is unavailable.
    }
  } catch (error) {
    setError(
      error.response?.data?.message ??
        'Could not reach the backend. Check that Express is running on port 5000.',
    )
  }
}

  const usernameLabel = registering ? 'Username' : 'User ID'
   if (signedInUser) {
  return (
    <BooksPanel
      account={signedInUser}
      onSignOut={() => {
  localStorage.removeItem('library-login')
  setSignedInUser('')
}}
    />
  )
}

  return (
    <main className="login-page">
      <Landscape />
    
      <section className="login-card" aria-labelledby="page-title">
        {signedInUser ? (
          <>
            <h1 id="page-title">Welcome, {signedInUser}</h1>
            <p className="feedback">You’re signed in to the demo.</p>
            <button
              className="primary"
              type="button"
              onClick={() => setSignedInUser('')}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <h1 id="page-title">{registering ? 'Register' : 'Login'}</h1>

            <form
              key={registering ? 'register' : 'login'}
              onSubmit={handleSubmit}
              onChange={clearFeedback}
            >
              <div className="field">
                <label className="sr-only" htmlFor="username">
                  {usernameLabel}
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  placeholder={usernameLabel}
                  defaultValue={registering ? '' : userId}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
                <span className="field-icon"><Icon name="user" /></span>
              </div>

              <PasswordField
                id="password"
                label="Password"
                autoComplete={registering ? 'new-password' : 'current-password'}
              />

              {registering ? (
                <PasswordField
                  id="confirmPassword"
                  label="Confirm Password"
                  autoComplete="new-password"
                />
              ) : (
                <div className="options">
                  <label className="remember">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(event) => setRemember(event.target.checked)}
                    />
                    Remember me
                  </label>

              
                </div>
              )}

              {error && <p className="feedback error" role="alert">{error}</p>}
              {message && <p className="feedback" role="status">{message}</p>}

              <button className="primary" type="submit">
                {registering ? 'Register' : 'Login'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  )
}