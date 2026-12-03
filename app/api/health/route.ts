import mongoose from 'mongoose'
import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import { logger } from '@/lib/logger'

type Check = 'ok' | 'not_configured' | 'error'

/**
 * Liveness and readiness probe for Docker, uptime monitors and load balancers.
 * Public (no session needed) and free of secrets: it reports only whether each dependency is reachable.
 */
export async function GET(request: Request) {
  // Reading the request keeps Next from prerendering this route: health must be computed live
  void request.url
  let database: Check = 'not_configured'
  if (process.env.MONGODB_URI) {
    try {
      await connectDB()
      database = mongoose.connection.readyState === 1 ? 'ok' : 'error'
    } catch (err) {
      logger.warn('health check: database unreachable', { err })
      database = 'error'
    }
  }

  const checks = {
    database,
    ai: process.env.GEMINI_API_KEY || process.env.DEMO_MODE === 'true' ? 'ok' : 'not_configured',
    auth: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? 'ok' : 'not_configured',
  }
  const healthy = database !== 'error'

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      demoMode: process.env.DEMO_MODE === 'true',
      uptimeSeconds: Math.round(process.uptime()),
      checks,
    },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
  )
}
