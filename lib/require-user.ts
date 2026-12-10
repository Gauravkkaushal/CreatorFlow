import type { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { auth } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import { fail } from '@/lib/api-helpers'

/** The signed-in user's database id, or an error response. */
export async function requireUser(): Promise<string | NextResponse> {
  const session = await auth()
  if (!session?.user) return fail('Unauthorized', 401)
  if (!mongoose.isValidObjectId(session.user.id)) {
    return fail('Your account is not linked to the database yet. Make sure MONGODB_URI is set, then sign out and sign in again.', 400)
  }
  if (!(await connectDB())) return fail('MONGODB_URI is empty in .env, so nothing can be saved.', 500)
  return session.user.id
}
