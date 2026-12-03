import mongoose from 'mongoose'
import { logger } from '@/lib/logger'

// Defense in depth against NoSQL injection: query filters built from user input
// such as { email: { $ne: null } } are cast to literal values instead of operators.
mongoose.set('sanitizeFilter', true)

declare global {
  var mongoose: {
    conn: typeof import('mongoose') | null
    promise: Promise<typeof import('mongoose')> | null
  }
}

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI && process.env.DEMO_MODE !== 'true') {
  logger.warn('MONGODB_URI is not set: ideas and analyses cannot be saved until it is.')
}

let cached = global.mongoose

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null }
}

async function connectDB(): Promise<typeof mongoose | null> {
  if (!MONGODB_URI) {
    // Demo mode: return null without throwing
    return null
  }

  if (cached.conn) {
    return cached.conn
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    }

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      return mongooseInstance
    })
  }

  try {
    cached.conn = await cached.promise
  } catch (e) {
    cached.promise = null
    throw e
  }

  return cached.conn
}

export default connectDB
