import 'dotenv/config'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Workspace from '../models/Workspace.js'
import Board from '../models/Board.js'

const mongoUri = process.env.MONGODB_URI
if (!mongoUri) throw new Error('MONGODB_URI is required.')

await mongoose.connect(mongoUri)

const accounts = [
  ['owner@taskflow.demo', 'Demo Owner', 'Owner'],
  ['admin@taskflow.demo', 'Demo Admin', 'Admin'],
  ['member@taskflow.demo', 'Demo Member', 'Member'],
  ['viewer@taskflow.demo', 'Demo Viewer', 'Viewer'],
]

const users = []
for (const [email, name, role] of accounts) {
  let user = await User.findOne({ email })
  if (!user) {
    user = await User.create({
      email,
      name,
      passwordHash: await User.hashPassword('TaskflowDemo!2026'),
    })
  }
  users.push({ user: user._id, role })
}

let workspace = await Workspace.findOne({ name: 'Taskflow Demo Workspace' })
if (!workspace) {
  workspace = await Workspace.create({ name: 'Taskflow Demo Workspace', members: users })
} else {
  workspace.members = users
  await workspace.save()
}

if (!await Board.exists({ workspace: workspace._id, title: 'Demo launch board' })) {
  await Board.create({
    workspace: workspace._id,
    title: 'Demo launch board',
    lists: [
      { id: 'todo', title: 'To do', position: 0, archived: false },
      { id: 'progress', title: 'In progress', position: 1, archived: false },
      { id: 'review', title: 'In review', position: 2, archived: false },
      { id: 'done', title: 'Done', position: 3, archived: false },
    ],
    cards: [
      {
        id: crypto.randomUUID(),
        title: 'Plan the release',
        description: 'Agree on scope and launch milestones.',
        status: 'todo',
        priority: 'high',
        labels: ['planning'],
        assignees: [users[2].user],
        position: 0,
        revision: 1,
      },
      {
        id: crypto.randomUUID(),
        title: 'Review the dashboard',
        description: 'Validate the final board experience with the team.',
        status: 'review',
        priority: 'medium',
        labels: ['design'],
        assignees: [users[1].user],
        position: 0,
        revision: 1,
      },
    ],
  })
}

console.log('Demo workspace ready.')
console.log('Login password for every demo account: TaskflowDemo!2026')
for (const [email, , role] of accounts) console.log(`${role}: ${email}`)

await mongoose.disconnect()
