/**
 * Structured logger.
 *
 * Production: one JSON object per line, which every log platform (Vercel, Docker,
 * Cloud Logging, Datadog, Loki) can parse and filter by level, route or requestId.
 * Development: a short readable line.
 *
 * Secrets never reach the logs: keys that look like credentials are redacted.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export type LogFields = Record<string, unknown>

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const SECRET_KEY = /token|secret|password|authorization|cookie|api[_-]?key/i

function minLevel(): number {
  const configured = (process.env.LOG_LEVEL ?? '').toLowerCase() as LogLevel
  if (configured in LEVELS) return LEVELS[configured]
  if (process.env.NODE_ENV === 'test') return LEVELS.error + 1 // silent in tests unless LOG_LEVEL is set
  return process.env.NODE_ENV === 'production' ? LEVELS.info : LEVELS.debug
}

function serializeError(err: unknown): LogFields {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }) }
  }
  return { message: String(err) }
}

export function redact(fields: LogFields): LogFields {
  const out: LogFields = {}
  for (const [key, value] of Object.entries(fields)) {
    if (SECRET_KEY.test(key)) out[key] = '[redacted]'
    else if (value instanceof Error) out[key] = serializeError(value)
    else out[key] = value
  }
  return out
}

function write(level: LogLevel, msg: string, fields: LogFields = {}) {
  if (LEVELS[level] < minLevel()) return
  const entry = { time: new Date().toISOString(), level, msg, ...redact(fields) }
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log

  if (process.env.NODE_ENV === 'production' || process.env.LOG_FORMAT === 'json') {
    sink(JSON.stringify(entry))
    return
  }
  const rest = redact(fields)
  sink(`[${level}] ${msg}`, Object.keys(rest).length ? rest : '')
}

export interface Logger {
  debug(msg: string, fields?: LogFields): void
  info(msg: string, fields?: LogFields): void
  warn(msg: string, fields?: LogFields): void
  error(msg: string, fields?: LogFields): void
  child(fields: LogFields): Logger
}

function make(base: LogFields): Logger {
  return {
    debug: (msg, fields) => write('debug', msg, { ...base, ...fields }),
    info: (msg, fields) => write('info', msg, { ...base, ...fields }),
    warn: (msg, fields) => write('warn', msg, { ...base, ...fields }),
    error: (msg, fields) => write('error', msg, { ...base, ...fields }),
    child: (fields) => make({ ...base, ...fields }),
  }
}

export const logger = make({ service: 'creatorflow' })

/** A short id that ties a client error message to its server log line. */
export function newRequestId(): string {
  return globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)
}
