/** The Google access token must never reach the browser through the public session endpoint. */
const session = { user: { id: 'u1' }, accessToken: 'ya29.secret' }
jest.mock('@/lib/auth', () => ({
  handlers: {
    GET: jest.fn(async () => Response.json(session, { headers: { 'Set-Cookie': 'authjs.session-token=x' } })),
    POST: jest.fn(),
  },
}))

import { NextRequest } from 'next/server'
import { GET } from '@/app/api/auth/[...nextauth]/route'

describe('GET /api/auth/session', () => {
  it('drops the access token and keeps the user and the refreshed cookie', async () => {
    const res = await GET(new NextRequest('http://localhost/api/auth/session'))
    expect(await res.json()).toEqual({ user: { id: 'u1' } })
    expect(res.headers.get('set-cookie')).toContain('authjs.session-token=x')
  })

  it('leaves other auth endpoints alone', async () => {
    const res = await GET(new NextRequest('http://localhost/api/auth/providers'))
    expect(await res.json()).toEqual(session)
  })
})
