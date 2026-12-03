import type { Session } from 'next-auth'

export const YT_READ_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly'
export const YT_WRITE_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl'
export const YT_ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/yt-analytics.readonly'

const PROBLEMS: Record<string, { message: string; status: number }> = {
  RefreshAccessTokenError: { message: 'Your YouTube access has expired. Please sign in again.', status: 401 },
  MissingYouTubeScope: {
    message: 'YouTube access was not allowed on the Google screen. Sign out, sign in again and tick every YouTube box.',
    status: 403,
  },
}

/**
 * The signed-in user's YouTube access token, or the reason there isn't a usable one.
 * Every live route and page goes through this so the creator always sees the same, actionable message.
 */
export type YouTubeAccess = { token: string; problem: null } | { token: null; problem: { message: string; status: number } }

export function youtubeAccess(session: Session | null | undefined): YouTubeAccess {
  if (!session?.user) return { token: null, problem: { message: 'Unauthorized', status: 401 } }
  if (session.error) return { token: null, problem: PROBLEMS[session.error] ?? PROBLEMS.RefreshAccessTokenError }
  if (!session.accessToken) return { token: null, problem: PROBLEMS.RefreshAccessTokenError }
  return { token: session.accessToken, problem: null }
}

/** Which of the YouTube scopes Google actually granted (users can untick boxes on the consent screen). */
export function missingYouTubeScopes(granted: string | undefined): string[] {
  if (!granted) return []
  const have = new Set(granted.split(/\s+/))
  // youtube.force-ssl includes read access, so either one is enough to read
  const missing: string[] = []
  if (!have.has(YT_READ_SCOPE) && !have.has(YT_WRITE_SCOPE) && !have.has('https://www.googleapis.com/auth/youtube')) missing.push(YT_READ_SCOPE)
  if (!have.has(YT_WRITE_SCOPE) && !have.has('https://www.googleapis.com/auth/youtube')) missing.push(YT_WRITE_SCOPE)
  if (!have.has(YT_ANALYTICS_SCOPE)) missing.push(YT_ANALYTICS_SCOPE)
  return missing
}
