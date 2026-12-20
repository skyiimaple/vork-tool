import { createApiClient } from '@telosia/vork-sdk'

export type AnalyticsSite = 'blog' | 'tool' | 'admin'

export interface PageViewEvent {
  site: AnalyticsSite
  path: string
  title: string
  visitorId: string
  apiBase?: string
  accessToken?: string
}

const COOKIE = 'vork_visitor_id'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function cookieId() {
  try {
    const id = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1)
    return id && UUID.test(id) ? id : undefined
  } catch {
    return undefined
  }
}

/** Persist an anonymous visitor id for this site, then pass it into postPageView. */
export function readVisitorId() {
  const shared = cookieId()
  if (shared) return shared
  let stored: string | null = null
  try {
    stored = localStorage.getItem(COOKIE)
  } catch {
    /* Storage can be denied. */
  }
  const id = stored && UUID.test(stored) ? stored : crypto.randomUUID()
  try {
    const domain =
      location.hostname === 'vorkweb.cn' || location.hostname.endsWith('.vorkweb.cn')
        ? '; Domain=vorkweb.cn'
        : ''
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${COOKIE}=${id}; Path=/; Max-Age=31536000${domain}${secure}; SameSite=Lax`
  } catch {
    /* Fall back to origin storage. */
  }
  try {
    localStorage.setItem(COOKIE, id)
  } catch {
    /* The caller retains an in-memory fallback. */
  }
  return cookieId() ?? id
}

export function postPageView(event: PageViewEvent) {
  const apiBase = (event.apiBase ?? 'https://api.vorkweb.cn/api/v1').replace(/\/$/, '')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (event.accessToken) headers.Authorization = `Bearer ${event.accessToken}`
  const client = createApiClient(apiBase)
  void client
    .request('analytics/events', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        eventId: crypto.randomUUID(),
        visitorId: event.visitorId,
        site: event.site,
        path: event.path,
        title: event.title.slice(0, 240),
      }),
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    .catch(() => {
      /* Collection must never interrupt the site. */
    })
}

type Route = { path: string }

/** Register before router installation so its first navigation is observed. */
export function trackPageViews(
  router: { afterEach(callback: (to: Route, from: Route, failure?: unknown) => void): unknown },
  afterRender: () => Promise<unknown>,
  send: (path: string) => void,
) {
  let lastPath: string | undefined
  let navigation = 0
  router.afterEach((to, _from, failure) => {
    if (failure || to.path === lastPath) return
    lastPath = to.path
    const current = ++navigation
    void afterRender()
      .then(() => {
        setTimeout(() => {
          if (current === navigation) send(to.path)
        }, 0)
      })
      .catch(() => {
        /* Never propagate analytics errors into the router. */
      })
  })
}
