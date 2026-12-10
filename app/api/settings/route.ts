import { NextRequest, NextResponse, connection } from 'next/server'
import { fail, ok, parseBody, serverError } from '@/lib/api-helpers'
import { requireUser } from '@/lib/require-user'
import User from '@/models/User'
import { PersonaBody } from '@/schemas/api'

/** The channel persona on the Settings page. The AI writing tools read it through lib/writing-style.ts. */
export async function GET() {
  // Per-user data: opt out of prerendering before the try, so the catch cannot swallow Next's signal
  await connection()
  try {
    const userId = await requireUser()
    if (userId instanceof NextResponse) return userId
    const user = await User.findById(userId, 'persona').lean()
    return ok({ niche: '', tone: '', targetAudience: '', ...user?.persona })
  } catch (err) {
    return serverError('GET /api/settings', err)
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await requireUser()
    if (userId instanceof NextResponse) return userId
    const { data, error } = await parseBody(request, PersonaBody)
    if (error) return error
    const user = await User.findByIdAndUpdate(userId, { persona: data })
    if (!user) return fail('Your account was not found. Sign out and sign in again.', 404)
    return ok(data)
  } catch (err) {
    return serverError('PUT /api/settings', err)
  }
}
