import { useState } from 'react'

const defaultDueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)

export default function AddTaskModal({ open, onClose, onAdd }) {
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    category: 'Design',
    dueDate: defaultDueDate,
  })

  if (!open) return null

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (!form.title.trim()) return
    setSubmitting(true)
    try {
      const created = await onAdd(form)
      if (created) {
        setForm({
          title: '',
          description: '',
          status: 'todo',
          priority: 'medium',
          category: 'Design',
          dueDate: defaultDueDate,
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="modal-title">Add a new task</h2>
          <button onClick={onClose} aria-label="Close">×</button>
        </div>
        <form onSubmit={submit}>
          <label>
            Task name
            <input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Enter task name" />
          </label>
          <label>
            Description
            <textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Describe the task" />
          </label>
          <div className="form-row">
            <label>
              Category
              <select value={form.category} onChange={(event) => update('category', event.target.value)}>
                <option>Design</option>
                <option>Development</option>
                <option>Marketing</option>
                <option>Improvement</option>
              </select>
            </label>
            <label>
              Due date
              <input type="date" value={form.dueDate} onChange={(event) => update('dueDate', event.target.value)} />
            </label>
          </div>
          <div className="form-row">
            <label>
              Status
              <select value={form.status} onChange={(event) => update('status', event.target.value)}>
                <option value="todo">To Do</option>
                <option value="progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Done</option>
              </select>
            </label>
            <label>
              Priority
              <select value={form.priority} onChange={(event) => update('priority', event.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
          </div>
          <div className="modal-actions">
            <button type="button" className="cancel-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="add-task-button" disabled={submitting}>{submitting ? 'Saving...' : 'Create Task'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
