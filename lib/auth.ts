import NextAuth from "next-auth"
import Google from "next-auth/providers/google"
import { MongoDBAdapter } from "@auth/mongodb-adapter"
import client from "@/lib/mongodb-client"
import { logger } from "@/lib/logger"
import { missingYouTubeScopes, YT_ANALYTICS_SCOPE, YT_READ_SCOPE, YT_WRITE_SCOPE } from "@/lib/youtube-access"

const isDemoMode = process.env.DEMO_MODE === 'true'
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build' || process.env.npm_lifecycle_event === 'build'
const hasMongo = Boolean(process.env.MONGODB_URI)
const log = logger.child({ component: 'auth' })

// Without these Google rejects sign-in with "Missing required parameter: client_id"
if (!isDemoMode && !isBuildPhase && (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET)) {
  log.error('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set in .env — Google sign-in will fail.')
}

// The server reads DEMO_MODE, the browser reads NEXT_PUBLIC_DEMO_MODE. If they differ, pages mix sample and real data.
if (!isBuildPhase && (process.env.DEMO_MODE ?? 'false') !== (process.env.NEXT_PUBLIC_DEMO_MODE ?? 'false')) {
  log.error('DEMO_MODE and NEXT_PUBLIC_DEMO_MODE differ in .env.local. Set both to false for your real channel, then restart.')
}

async function refreshAccessToken(token: Record<string, unknown>) {
  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken as string,
      }),
      method: 'POST',
    })

    const refreshedTokens = await response.json()
    if (!response.ok) throw refreshedTokens

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      accessTokenExpires: Date.now() + (refreshedTokens.expires_in ?? 3600) * 1000,
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      // A refresh that works clears an earlier failed one; a missing-scope problem stays until re-consent
      error: token.error === 'MissingYouTubeScope' ? token.error : undefined,
    }
  } catch (error) {
    // The Google error body is safe to log (no token in it); the refresh token itself is never logged
    log.warn('google token refresh failed', { error: error instanceof Error ? error.message : (error as { error?: string })?.error })
    return {
      ...token,
      error: 'RefreshAccessTokenError',
    }
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Auth.js only trusts the request host on Vercel or in dev. Outside those, `next start`
  // fails every session call with UntrustedHost unless the app's URL is set explicitly.
  trustHost: process.env.AUTH_TRUST_HOST === 'true' || Boolean(process.env.AUTH_URL || process.env.NEXTAUTH_URL),
  // connect() every time: it is free once connected, and a client whose first connection failed never retries by itself
  ...(hasMongo ? { adapter: MongoDBAdapter(() => client.connect()) } : {}),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      authorization: {
        params: {
          // readonly: channel, videos, comments. force-ssl: post comment replies.
          // yt-analytics.readonly: watch time, retention and subscribers per video.
          scope: ['openid', 'email', 'profile', YT_READ_SCOPE, YT_WRITE_SCOPE, YT_ANALYTICS_SCOPE].join(' '),
          // Without these two Google returns no refresh token, and the session dies after an hour
          access_type: 'offline',
          // select_account lets the creator pick the right Google account or Brand Account
          prompt: 'consent select_account',
        },
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async jwt({ token, account, user }) {
      if (account) {
        token.accessToken = account.access_token
        // Google sends a refresh token only on consent; keep the old one if this sign-in had none
        token.refreshToken = account.refresh_token ?? token.refreshToken
        token.accessTokenExpires = account.expires_at ? account.expires_at * 1000 : Date.now() + 3600 * 1000
        token.googleId = account.providerAccountId
        token.scope = account.scope
        // Google lets people untick scopes on the consent screen. Without YouTube read access nothing works.
        const missing = missingYouTubeScopes(account.scope)
        token.error = missing.includes(YT_READ_SCOPE) ? 'MissingYouTubeScope' : undefined
        if (missing.length) log.warn('google did not grant scopes', { missing })
      }
      if (user) {
        token.userId = user.id
      }

      // Refresh a minute early so a request never starts with a token that expires mid-flight
      if (!token.accessTokenExpires || Date.now() < (token.accessTokenExpires as number) - 60_000) {
        return token
      }

      if (token.refreshToken) {
        return refreshAccessToken(token)
      }

      return { ...token, error: token.error ?? 'RefreshAccessTokenError' }
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = (token.userId as string) ?? (token.sub as string)
        session.user.googleId = token.googleId as string
        session.accessToken = token.accessToken as string
        session.error = token.error as string | undefined
      }
      return session
    },
    async signIn({ account, profile }) {
      if (account?.provider === 'google' && profile) {
        return true
      }
      return false
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  debug: process.env.NODE_ENV === 'development',
})
