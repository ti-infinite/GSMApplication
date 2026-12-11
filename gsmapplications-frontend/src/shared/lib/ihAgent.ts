import { env } from '@/shared/config/env'

const API_KEY = env.ihApiKey

export function ihFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const isFormData = init.body instanceof FormData
  return fetch(`/ih-api${path}`, {
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...init.headers,
      'X-API-Key': API_KEY,
    },
  })
}

export class RelayError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function grossMarginFetch(path: string, init?: RequestInit): Promise<Response> {
  return ihFetch(`/gross-margin-public${path}`, init)
}

// ih-credits (FastAPI on the box, Caddy `/ih-credits/*`). Same relay as the agents; the GSM
// session cookie travels with every same-origin request and the service verifies it.
export function creditsFetch(path: string, init?: RequestInit): Promise<Response> {
  return ihFetch(`/ih-credits${path}`, init)
}
