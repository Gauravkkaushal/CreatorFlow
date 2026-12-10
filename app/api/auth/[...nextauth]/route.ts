import { NextRequest, NextResponse } from "next/server"
import { handlers } from "@/lib/auth"

/**
 * The Google access token can post on the creator's channel, so it stays on the server: routes read it
 * through auth(). The session sent to the browser must not carry it.
 */
const hideAccessToken = (handler: (req: NextRequest) => Promise<Response>) => async (req: NextRequest) => {
  const res = await handler(req)
  if (!req.nextUrl.pathname.endsWith("/session") || !res.ok) return res
  const session = await res.json()
  if (session) delete session.accessToken
  const headers = new Headers(res.headers)
  headers.delete("content-length")
  return NextResponse.json(session, { status: res.status, headers })
}

export const GET = hideAccessToken(handlers.GET)
export const POST = hideAccessToken(handlers.POST)
