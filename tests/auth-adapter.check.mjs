// The Auth.js adapter declares mongodb ^6 but package.json overrides it to v7 (GHSA-qmhq-mh7j-xr7c has no v6 fix).
// CI runs this against a real MongoDB to prove a sign-in still works. Drop it when the adapter supports v7.
import assert from 'node:assert/strict'
import { MongoDBAdapter } from '@auth/mongodb-adapter'
import { MongoClient } from 'mongodb'

const client = new MongoClient('mongodb://127.0.0.1:27017/adapter-check')
const adapter = MongoDBAdapter(() => client.connect())
const google = { provider: 'google', providerAccountId: 'g1' }

const user = await adapter.createUser({ name: 'A', email: 'a@example.com', emailVerified: null })
await adapter.linkAccount({ ...google, type: 'oidc', userId: user.id, access_token: 'x' })
assert.equal((await adapter.getUserByAccount(google)).id, user.id)
assert.equal((await adapter.getUserByEmail('a@example.com')).id, user.id)
assert.equal((await adapter.updateUser({ id: user.id, name: 'B' })).name, 'B')

await adapter.createSession({ sessionToken: 't', userId: user.id, expires: new Date(Date.now() + 60_000) })
assert.equal((await adapter.getSessionAndUser('t')).user.name, 'B')
await adapter.deleteSession('t')
assert.equal(await adapter.getSessionAndUser('t'), null)

await client.close()
console.log('Auth adapter works with the installed MongoDB driver')
