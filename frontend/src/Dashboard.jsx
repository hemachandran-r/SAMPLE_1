import './Dashboard.css'

const taskGroups = [
  { title: 'Fresh Tasks', description: 'New tasks ready to start', total: 8, completed: 3 },
  { title: 'Revision Tasks', description: 'Tasks that need updates', total: 4, completed: 1 },
  { title: 'Alternative Tasks', description: 'Other tasks you can work on', total: 3, completed: 0 },
]

export default function Dashboard({ username, onSignOut }) {
  const total = taskGroups.reduce((sum, group) => sum + group.total, 0)
  const completed = taskGroups.reduce((sum, group) => sum + group.completed, 0)
  const progress = Math.round((completed / total) * 100)

  return (
    <main className="task-dashboard">
      <header className="task-dashboard__header">
        <div>
          <h1>Task Dashboard</h1>
          <p>Welcome, {username}</p>
        </div>
        <button type="button" onClick={onSignOut}>Sign out</button>
      </header>

      <section className="task-dashboard__grid" aria-label="Task overview">
        {taskGroups.map((group) => (
          <article className="task-dashboard__card" key={group.title}>
            <h2>{group.title}</h2>
            <p>{group.description}</p>
            <strong>{group.total - group.completed}</strong>
            <span>Pending tasks</span>
          </article>
        ))}

        <article className="task-dashboard__card">
          <h2>Report</h2>
          <p>{completed} of {total} tasks completed</p>
          <strong>{progress}%</strong>
          <progress aria-label="Overall task completion" value={completed} max={total} />
        </article>
      </section>
    </main>
  )
}