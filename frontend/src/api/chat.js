import { jsonRequest, request } from './client'

export const getWorkspaceMessages = (workspaceId) => request(`/chat/workspaces/${encodeURIComponent(workspaceId)}/messages`)
export const sendWorkspaceMessage = (workspaceId, text) => jsonRequest(`/chat/workspaces/${encodeURIComponent(workspaceId)}/messages`, 'POST', { text })
