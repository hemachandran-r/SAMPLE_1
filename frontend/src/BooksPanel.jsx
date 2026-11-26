import { useEffect, useState } from 'react'
import axios from 'axios'
import './BooksPanel.css'
import ManageUsers from './ManageUsers.jsx'

const apiUrl = import.meta.env.VITE_API_URL
const fields = [
  { name: 'book_id', label: 'Book ID', maxLength: 64 },
  { name: 'chapter', label: 'Chapter', maxLength: 64 },
  { name: 'isbn', label: 'ISBN', maxLength: 32 },
  { name: 'cluster', label: 'Cluster', maxLength: 100 },
  { name: 'received_date', label: 'Received Date', type: 'date' },
  { name: 'due_date', label: 'Due Date', type: 'date' },
]

export default function BooksPanel({ account, onSignOut }) {
  const isAdmin = account.role === 'admin'
  const [showUsers, setShowUsers] = useState(false)
  const [bookTab, setBookTab] = useState('manage')
  const [books, setBooks] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    axios.get(`${apiUrl}/api/books`, {
      headers: { Authorization: `Bearer ${account.token}` },
      signal: controller.signal,
    }).then(({ data }) => {
      setBooks(data)
      setLoadError('')
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setLoadError(error.response?.data?.message ?? 'Could not load books.')
      }
    })

    return () => controller.abort()
  }, [account.token, refresh])

  async function addBook(event) {
    event.preventDefault()
    const form = event.currentTarget
    const book = Object.fromEntries(
      [...new FormData(form)].map(([name, value]) => [name, value.trim()]),
    )

    setSaveError('')
    setNotice('')

    if (fields.some(({ name }) => !book[name])) {
      setSaveError('Fill in every book field.')
      return
    }

    book.isbn = book.isbn.replace(/[\s-]/g, '').toUpperCase()
    if (!/^(\d{9}[\dX]|\d{13})$/.test(book.isbn)) {
      setSaveError('Enter a 10- or 13-character ISBN. ISBN-10 may end in X.')
      return
    }

    if (book.due_date < book.received_date) {
      setSaveError('Due Date must be on or after Received Date.')
      return
    }

    setSaving(true)
    try {
      const { data } = await axios.post(`${apiUrl}/api/books`, book, {
        headers: { Authorization: `Bearer ${account.token}` },
      })
      form.reset()
      setBookTab('records')
      setNotice(data.message)
      setRefresh((current) => current + 1)
    } catch (error) {
      setSaveError(error.response?.data?.message ?? 'Could not save the book.')
    } finally {
      setSaving(false)
    }
  }
if (isAdmin && showUsers) {
  return (
    <ManageUsers
      account={account}
      onBack={() => {
        setBookTab('manage')
        setShowUsers(false)
      }}
      onBooks={() => {
        setBookTab('records')
        setShowUsers(false)
      }}
      onSignOut={onSignOut}
    />
  )
}
  return (
   <main className="books-page">
  <nav className="books-nav" aria-label="Library navigation">
    <strong className="books-brand">Library Portal</strong>

    {isAdmin ? (
  <>
    <button
      className={bookTab === 'manage' ? 'books-nav-link' : 'books-signout'}
      type="button"
      aria-pressed={bookTab === 'manage'}
      onClick={() => setBookTab('manage')}
    >
      Manage Books
    </button>

    <button
      className={bookTab === 'records' ? 'books-nav-link' : 'books-signout'}
      type="button"
      aria-pressed={bookTab === 'records'}
      onClick={() => setBookTab('records')}
    >
      Books
    </button>
  </>
) : (
  <a className="books-nav-link" href="#books-heading" aria-current="page">
    Books
  </a>
)}
{isAdmin && (
  <button
    className="books-signout"
    type="button"
    onClick={() => setShowUsers(true)}
  >
    Manage Users
  </button>
)}
    <button className="books-signout" type="button" onClick={onSignOut}>
      Sign out
    </button>
  </nav>

  <h1 id="books-heading">{isAdmin ? 'Manage Books' : 'Books'}</h1>
  <p className="books-account">Signed in as {account.username}</p>

     {isAdmin && bookTab === 'manage' && (
        <form onSubmit={addBook}>
          <fieldset className="books-fields" disabled={saving}>
            {fields.map(({ name, label, type = 'text', maxLength }) => (
              <p key={name}>
                <label htmlFor={name}>{label}</label>{' '}
                <input
                  id={name}
                  name={name}
                  type={type}
                  maxLength={maxLength}
                  required
                />
              </p>
            ))}
            <button type="submit">{saving ? 'Saving…' : 'Add Book'}</button>
          </fieldset>
          {saveError && <p role="alert">{saveError}</p>}
          {notice && <p role="status">{notice}</p>}
        </form>
      )}

      <section hidden={isAdmin && bookTab !== 'records'} aria-label="Saved books"></section>
      {loadError && <p role="alert">{loadError}</p>}
      {!loadError && books === null && <p>Loading books…</p>}
      {!loadError && books?.length === 0 && <p>No books have been added yet.</p>}
      {(!isAdmin || bookTab === 'records') && !loadError && books?.length > 0 && (
        <table aria-label="Book records">
          <thead>
            <tr>
              {fields.map(({ name, label }) => <th key={name} scope="col">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {books.map((book) => (
              <tr key={book.book_id}>
                {fields.map(({ name }) => <td key={name}>{book[name]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}