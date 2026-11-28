import { useEffect, useState } from 'react'

export type Route = {
  page: string
  theme?: string
  minutes?: 3 | 5
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  if (!raw) return { page: 'home' }
  const [page, ...rest] = raw.split('/').filter(Boolean)

  if (page === 'rush') {
    return { page: 'rush', minutes: rest[0] === '5' ? 5 : 3 }
  }
  if (page === 'theme') {
    return { page: 'theme', theme: decodeURIComponent(rest[0] ?? '') }
  }
  return { page: page || 'home' }
}

export function routeKey(route: Route): string {
  return `${route.page}:${route.theme ?? ''}:${route.minutes ?? ''}`
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return route
}
