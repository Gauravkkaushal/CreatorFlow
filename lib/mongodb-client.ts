// MongoDB client for the Auth.js adapter. Connects on first use: a client connected here instead would
// crash the process, or leave sign-in broken until a restart, if the database were down at startup.

import { MongoClient } from "mongodb"

declare global {
  var _mongoClient: MongoClient | undefined
}

// The placeholder is never connected to: lib/auth.ts only adds the adapter when MONGODB_URI is set
const client = global._mongoClient ?? new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost')
// Reuse one client across hot reloads in development
if (process.env.NODE_ENV === 'development') global._mongoClient = client

export default client
