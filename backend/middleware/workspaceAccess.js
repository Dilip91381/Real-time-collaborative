import Workspace from '../models/Workspace.js'

export async function getMembership(workspaceId, userId) {
  const workspace = await Workspace.findById(workspaceId)
  if (!workspace) return { workspace: null, role: null }
  const membership = workspace.members.find((member) => member.userId.equals(userId))
  return { workspace, role: membership?.role || null }
}

export function hasWriteAccess(role) {
  return role === 'Owner' || role === 'Admin' || role === 'Member'
}
