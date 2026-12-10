import mongoose from 'mongoose'
import { isDemoMode } from '@/lib/demo-mode'
import connectDB from '@/lib/mongodb'
import { logger } from '@/lib/logger'
import User from '@/models/User'

/** The channel persona from Settings as one line for AI prompts, or undefined when there is none. */
export async function writingStyle(userId?: string | null): Promise<string | undefined> {
  if (isDemoMode() || !mongoose.isValidObjectId(userId)) return undefined
  try {
    if (!(await connectDB())) return undefined
    const persona = (await User.findById(userId, 'persona').lean())?.persona
    const parts = [
      persona?.tone && `Tone: ${persona.tone}`,
      persona?.niche && `Content niche: ${persona.niche}`,
      persona?.targetAudience && `Target audience: ${persona.targetAudience}`,
    ].filter(Boolean)
    return parts.length ? parts.join('. ') : undefined
  } catch (err) {
    // Writing without the persona beats not writing at all
    logger.warn('could not load the channel persona', { err })
    return undefined
  }
}
