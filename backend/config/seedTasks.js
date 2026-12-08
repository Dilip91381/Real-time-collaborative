import { initialTasks } from '../../frontend/src/data/tasks.js'
import Task from '../models/Task.js'

export async function seedTasksIfEmpty() {
  const count = await Task.estimatedDocumentCount()
  if (count > 0) return

  const tasks = initialTasks.map((task) => {
    const storedTask = { ...task }
    delete storedTask.id
    return storedTask
  })
  await Task.insertMany(tasks)
  console.log(`Seeded ${tasks.length} sample tasks`)
}
