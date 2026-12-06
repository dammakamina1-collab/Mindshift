import { useEffect, useState } from 'react'

export const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export async function api<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(apiBase + path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    const message = typeof payload.detail === 'string' ? payload.detail : payload.detail?.[0]?.msg
    throw new Error(message || `Service indisponible (HTTP ${response.status}).`)
  }
  return response.json() as Promise<T>
}

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({
    path: null, data: null, error: '',
  })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api<T>(path, undefined, controller.signal)
      .then(data => setState({ path, data, error: '' }))
      .catch(error => { if (!controller.signal.aborted) setState({ path, data: null, error: String(error.message) }) })
    return () => controller.abort()
  }, [path, attempt])
  return {
    data: path === state.path ? state.data : null,
    error: path === state.path ? state.error : '',
    refresh: () => { setState({ path: null, data: null, error: '' }); setAttempt(value => value + 1) },
  }
}

export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try { const stored = localStorage.getItem(key); return stored ? JSON.parse(stored) as T : fallback }
    catch { return fallback }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage can be disabled */ } }, [key, value])
  return [value, setValue] as const
}

export function downloadJson(name: string, data: object) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
