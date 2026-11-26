import axios from 'axios'
import './BooksPanel.css'
import { useRef, useState } from 'react'

const apiUrl = import.meta.env.VITE_API_URL

export default function ManageUsers({ account, onBack, onBooks, onSignOut }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [newUser, setNewUser] = useState(null)
  const [users, setUsers] = useState(null)
const [loadingUsers, setLoadingUsers] = useState(false)
const [usersError, setUsersError] = useState('')
const [userToDelete, setUserToDelete] = useState(null)
const deleteDialog = useRef(null)

function openDeleteDialog(user) {
  setUserToDelete(user)
  deleteDialog.current.showModal()
}

function confirmDelete() {
  const user = userToDelete
  deleteDialog.current.close()
  if (user) void deleteUser(user)
}
const [deletingUserId, setDeletingUserId] = useState(null)

async function deleteUser(user) {
  if (deletingUserId !== null || savingEdit) return
  setDeletingUserId(user.user_id)
  setUsersError('')
  setEditNotice('')

  try {
    const userId = encodeURIComponent(user.user_id)

    const { data } = await axios.delete(
      `${apiUrl}/api/managed-users/${userId}`,
      { headers: { Authorization: `Bearer ${account.token}` } },
    )

    if (editingUser?.user_id === user.user_id) {
      setEditingUser(null)
    }

    setEditNotice(data.message)
    await loadUsers()
  } catch (error) {
    setUsersError(error.response?.data?.message ?? 'Could not delete the user.')
  } finally {
    setDeletingUserId(null)
  }
}
const [editingUser, setEditingUser] = useState(null)
const [savingEdit, setSavingEdit] = useState(false)
const [editError, setEditError] = useState('')
const [editNotice, setEditNotice] = useState('')

async function updateUser(event) {
  event.preventDefault()
  if (!editingUser || savingEdit) return

  const fields = new FormData(event.currentTarget)
 const details = {
  user_id: String(fields.get('user_id') ?? '').trim(),
  full_name: String(fields.get('full_name') ?? '').trim(),
  department: String(fields.get('department') ?? '').trim(),
  gender: String(fields.get('gender') ?? ''),
  email: String(fields.get('email') ?? '').trim(),
  password: String(fields.get('password') ?? ''),
  role: String(fields.get('role') ?? ''),
}

  setEditError('')
  setEditNotice('')

  if (!details.department) {
    setEditError('Enter a Department.')
    return
  }

  setSavingEdit(true)

  try {
    const userId = encodeURIComponent(editingUser.user_id)
    const { data } = await axios.patch(
      `${apiUrl}/api/managed-users/${userId}`,
      details,
      { headers: { Authorization: `Bearer ${account.token}` } },
    )

    setEditingUser(null)
    setEditNotice(data.message)
    await loadUsers()
  } catch (error) {
    setEditError(error.response?.data?.message ?? 'Could not update the user.')
  } finally {
    setSavingEdit(false)
  }
}

async function loadUsers() {
  setLoadingUsers(true)
  setUsersError('')

  try {
    const { data } = await axios.get(`${apiUrl}/api/managed-users`, {
      headers: { Authorization: `Bearer ${account.token}` },
    })
    setUsers(data)
  } catch (error) {
    setUsersError(error.response?.data?.message ?? 'Could not load users.')
  } finally {
    setLoadingUsers(false)
  }
}

  async function addUser(event) {
    event.preventDefault()
    if (saving) return

    const form = event.currentTarget
    const fields = new FormData(form)
    const employee = {
      employee_id: String(fields.get('employee_id') ?? '').trim(),
      full_name: String(fields.get('full_name') ?? '').trim(),
      department: String(fields.get('department') ?? '').trim(),
      gender: String(fields.get('gender') ?? ''),
      email: String(fields.get('email') ?? '').trim(),
      password: String(fields.get('password') ?? ''),
      role: String(fields.get('role') ?? ''),
    }

    setError('')
    setNewUser(null)

    if (!employee.employee_id || !employee.department) {
      setError('Enter an Employee ID and Department.')
      return
    }

    if (!['Male', 'Female'].includes(employee.gender)) {
      setError('Select Male or Female.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employee.email)) {
      setError('Enter a valid email address.')
      return
    }

    setSaving(true)
    try {
      const { data } = await axios.post(`${apiUrl}/api/managed-users`, employee, {
        headers: { Authorization: `Bearer ${account.token}` },
      })

      form.reset()
      setNewUser(data)
    } catch (err) {
      setError(err.response?.data?.message ?? 'Could not create the user.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="books-page">
<nav className="books-nav" aria-label="Library navigation">
  <strong className="books-brand">Library Portal</strong>

  <button className="books-signout" type="button" onClick={onBack}>
    Manage Books
  </button>

  <button className="books-signout" type="button" onClick={onBooks}>
    Books
  </button>

  <a className="books-nav-link" href="#users-heading" aria-current="page">
    Manage Users
  </a>

  <button className="books-signout" type="button" onClick={onSignOut}>
    Sign out
  </button>
</nav>

      <h1 id="users-heading">Manage Users</h1>
      <p className="books-account">Signed in as {account.username}</p>

      <form onSubmit={addUser}>
        <fieldset className="books-fields" disabled={saving}>
          <p>
            <label htmlFor="employee_id">Employee ID</label>
            <input id="employee_id" name="employee_id" maxLength={64} required />
          </p>
          <p>
  <label htmlFor="add-full-name">Name</label>
  <input id="add-full-name" name="full_name" maxLength={100} required />
</p>
          <p>
            <label htmlFor="department">Department</label>
            <input id="department" name="department" maxLength={100} required />
          </p>
          <p>
            <label htmlFor="gender">Gender</label>
            <select id="gender" name="gender" defaultValue="" required>
              <option value="" disabled>Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </p>
          <p>
            <label htmlFor="email">Email ID</label>
            <input id="email" name="email" type="email" maxLength={254} required />
          </p>
          <p>
  <label htmlFor="new-password">Password</label>
  <input
    id="new-password"
    name="password"
    type="password"
    autoComplete="new-password"
    minLength={4}
    maxLength={72}
    required
  />
</p>
<p>
  <label htmlFor="role">Role</label>
  <select id="role" name="role" defaultValue="user" required>
    <option value="user">User</option>
    <option value="admin">Admin</option>
  </select>
</p>
        <div className="books-form-actions">
  <button type="submit">{saving ? 'Saving…' : 'Add User'}</button>

  <button type="button" onClick={loadUsers} disabled={loadingUsers}>
    {loadingUsers ? 'Loading…' : 'View Users'}
  </button>
</div>
          
        </fieldset>

        {error && <p role="alert">{error}</p>}
      </form>
      {editNotice && <p role="status">{editNotice}</p>}

{editingUser && (
  <form key={editingUser.user_id} onSubmit={updateUser}>
    <h2>Edit user {editingUser.user_id}</h2>

    <fieldset className="books-fields" disabled={savingEdit}>
      <p>
  <label htmlFor="edit-user-id">User ID</label>
  <input
    id="edit-user-id"
    name="user_id"
    defaultValue={editingUser.user_id}
    maxLength={64}
    required
  />
</p>
<p>
  <label htmlFor="edit-full-name">Name</label>
  <input
    id="edit-full-name"
    name="full_name"
    defaultValue={editingUser.full_name ?? ''}
    maxLength={100}
    required
  />
</p>
      <p>
        <label htmlFor="edit-department">Department</label>
        <input
          id="edit-department"
          name="department"
          defaultValue={editingUser.department ?? ''}
          maxLength={100}
          required
        />
      </p>

      <p>
        <label htmlFor="edit-gender">Gender</label>
        <select
          id="edit-gender"
          name="gender"
          defaultValue={editingUser.gender ?? ''}
          required
        >
          <option value="" disabled>Select gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>
      </p>

      <p>
        <label htmlFor="edit-email">Email ID</label>
        <input
          id="edit-email"
          name="email"
          type="email"
          defaultValue={editingUser.email ?? ''}
          maxLength={254}
          required
        />
      </p>
      <p>
  <label htmlFor="edit-password">New Password</label>
  <input
    id="edit-password"
    name="password"
    type="password"
    autoComplete="new-password"
    minLength={4}
    maxLength={72}
    placeholder="Leave blank to keep the current password"
  />
</p>

<p>
  <label htmlFor="edit-role">Role</label>
  <select id="edit-role" name="role" defaultValue={editingUser.role} required>
    <option value="user">User</option>
    <option value="admin">Admin</option>
  </select>
</p>

      <div className="books-form-actions">
        <button type="submit">
          {savingEdit ? 'Saving…' : 'Save Changes'}
        </button>
        <button type="button" onClick={() => setEditingUser(null)}>
          Cancel
        </button>
      </div>
    </fieldset>

    {editError && <p role="alert">{editError}</p>}
  </form>
)}
      {usersError && <p role="alert">{usersError}</p>}

{users?.length === 0 && <p role="status">No users found.</p>}

{users?.length > 0 && (
  <table aria-label="Current users">
    <thead>
      <tr>
        <th scope="col">User ID</th>
        <th scope="col">Name</th>
        <th scope="col">Department</th>
        <th scope="col">Gender</th>
        <th scope="col">Email ID</th>
        <th scope="col">Role</th>
        <th scope="col">Actions</th>
      </tr>
    </thead>
    <tbody>
      {users.map((user) => (
        <tr key={user.user_id}>
          <td>{user.user_id}</td>
          <td>{user.full_name ?? '—'}</td>
          <td>{user.department ?? '—'}</td>
          <td>{user.gender ?? '—'}</td>
          <td>{user.email ?? '—'}</td>
          <td>{user.role === 'admin' ? 'Admin' : 'User'}</td>
          <td>
  <button
    className="books-signout"
    type="button"
    disabled={savingEdit}
    onClick={() => {
      setEditError('')
      setEditNotice('')
      setEditingUser(user)
    }}
  >
    Edit
  </button>
  {' '}
<button
  className="books-signout"
  type="button"
  onClick={() => openDeleteDialog(user)}
  disabled={
    deletingUserId !== null ||
    savingEdit ||
    user.user_id === account.username
  }
>
  {deletingUserId === user.user_id ? 'Deleting…' : 'Delete'}
</button>
</td>
        </tr>
      ))}
    </tbody>
  </table>
)}

      {newUser && (
        <section>
          <p role="status">User account created.</p>
          <p>User ID <strong>{newUser.userId}</strong></p>
          <p>Initial password <code>{newUser.initialPassword}</code></p>
          <p>Give these login details privately to the employee.</p>
          <button className="books-signout" type="button" onClick={() => setNewUser(null)}>
            Hide login details
          </button>
        </section>
      )}
      <dialog
  ref={deleteDialog}
  className="delete-user-dialog"
  aria-labelledby="delete-user-title"
  aria-describedby="delete-user-description"
  onClose={() => setUserToDelete(null)}
>
  <h2 id="delete-user-title">Delete user?</h2>

  <p id="delete-user-description">
    Permanently remove the login and profile for{' '}
    <strong>{userToDelete?.user_id}</strong>?
  </p>

  <div className="delete-user-actions">
    <button
      className="books-signout"
      type="button"
      onClick={() => deleteDialog.current.close()}
    >
      Cancel
    </button>

    <button
      className="delete-user-confirm"
      type="button"
      onClick={confirmDelete}
    >
      Delete User
    </button>
  </div>
</dialog>
    </main>
  )
}