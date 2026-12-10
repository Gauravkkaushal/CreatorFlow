/** Settings must really be saved, per account, and reach the AI prompts. */
jest.mock('@/lib/auth', () => ({ auth: jest.fn() }))
const mockGenerate = jest.fn()
jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel = () => ({ generateContent: mockGenerate })
  },
}))

// CI sets this; without a database only the checks that need none run
const uri = process.env.TEST_MONGODB_URI
process.env.DEMO_MODE = 'false'
process.env.GEMINI_API_KEY = 'test'
if (uri) process.env.MONGODB_URI = uri
else delete process.env.MONGODB_URI

import mongoose from 'mongoose'
import { NextRequest } from 'next/server'

jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), connection: jest.fn() }))

const { auth } = require('@/lib/auth') as { auth: jest.Mock }
const { GET, PUT } = require('@/app/api/settings/route') as typeof import('@/app/api/settings/route')

const send = (method: string, url: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const put = (body: unknown) => PUT(send('PUT', '/api/settings', body))
const persona = { niche: 'Street food', tone: 'Warm and funny', targetAudience: 'Home cooks in Delhi' }

describe('/api/settings without a saved account', () => {
  it('needs a sign-in', async () => {
    auth.mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
    expect((await put(persona)).status).toBe(401)
  })

  it('never claims to have saved when it could not', async () => {
    auth.mockResolvedValue({ user: { id: 'not-in-the-database' } })
    const res = await put(persona)
    expect(res.status).toBe(400)
    expect((await res.json()).success).toBe(false)
  })
})

;(uri ? describe : describe.skip)('/api/settings with a database', () => {
  const ids = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()]
  const signInAs = (id: mongoose.Types.ObjectId) => auth.mockResolvedValue({ user: { id: String(id) } })

  beforeAll(async () => {
    await mongoose.connect(uri!)
    // Written the way the sign-in adapter writes them
    await mongoose.connection.collection('users').deleteMany({})
    await mongoose.connection.collection('users').insertMany(ids.map((_id, i) => ({ _id, name: 'A', email: `${i}@example.com`, emailVerified: null })))
  })
  afterAll(() => mongoose.disconnect())

  it('saves for this account only, and keeps the rest of the account', async () => {
    signInAs(ids[0])
    expect((await (await GET()).json()).data).toEqual({ niche: '', tone: '', targetAudience: '' })
    expect((await put({ ...persona, role: 'admin' })).status).toBe(200)
    expect((await (await GET()).json()).data).toEqual(persona)
    expect(await mongoose.connection.collection('users').findOne({ _id: ids[0] })).toMatchObject({ name: 'A', email: '0@example.com', persona })

    signInAs(ids[1])
    expect((await (await GET()).json()).data.niche).toBe('')
  })

  it('rejects text that is too long, and an account that no longer exists', async () => {
    signInAs(ids[0])
    expect((await put({ ...persona, tone: 'x'.repeat(101) })).status).toBe(400)
    signInAs(new mongoose.Types.ObjectId())
    expect((await put(persona)).status).toBe(404)
  })

  it('reaches the AI prompt', async () => {
    signInAs(ids[0])
    mockGenerate.mockResolvedValue({ response: { text: () => '["A title"]' } })
    const { POST } = require('@/app/api/ai/titles/route') as typeof import('@/app/api/ai/titles/route')
    expect((await POST(send('POST', '/api/ai/titles', { topic: 'Chole' }))).status).toBe(200)
    expect(JSON.stringify(mockGenerate.mock.calls)).toContain('Tone: Warm and funny. Content niche: Street food. Target audience: Home cooks in Delhi')
  })
})
