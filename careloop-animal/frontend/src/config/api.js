const configuredUrl = import.meta.env.VITE_API_BASE_URL?.trim()

export const API = (
  configuredUrl || 'http://localhost:8080/api'
).replace(/\/+$/, '')
