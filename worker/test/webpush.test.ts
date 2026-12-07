import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createECDH, randomBytes } from 'node:crypto'
// @ts-expect-error -- no type definitions for http_ece (the reference RFC 8188/8291 implementation)
import ece from 'http_ece'
import { b64urlDecode, b64urlEncode, encryptPayload, publicKeyFromJwk, vapidAuthorization } from '../src/webpush.ts'

function receiver() {
  const ecdh = createECDH('prime256v1')
  ecdh.generateKeys()
  const auth = randomBytes(16)
  return {
    ecdh,
    auth,
    sub: {
      endpoint: 'https://web.push.apple.com/QExample',
      keys: { p256dh: b64urlEncode(ecdh.getPublicKey()), auth: b64urlEncode(auth) },
    },
  }
}

test('RFC 8291 payload decrypts with the reference implementation', async () => {
  const r = receiver()
  const message = JSON.stringify({ web_push: 8030, notification: { title: 'Lunch 🍽️', body: 'Time to log lunch.' } })
  const body = await encryptPayload(r.sub, new TextEncoder().encode(message))
  const plain = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: r.ecdh, authSecret: b64urlEncode(r.auth) })
  assert.equal(plain.toString('utf8'), message)
})

test('each message uses a fresh key and salt', async () => {
  const r = receiver()
  const a = await encryptPayload(r.sub, new TextEncoder().encode('x'))
  const b = await encryptPayload(r.sub, new TextEncoder().encode('x'))
  assert.notDeepEqual(a.slice(0, 86), b.slice(0, 86))
})

test('VAPID JWT is ES256-signed with the right claims', async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const jwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey
  const now = Date.UTC(2026, 11, 7, 12, 0, 0)
  const value = await vapidAuthorization('https://web.push.apple.com/QExample', { privateJwk: jwk, subject: 'https://example.org/' }, now)
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(value)
  assert.ok(m, value)
  const [, h, c, s, k] = m
  assert.deepEqual(JSON.parse(new TextDecoder().decode(b64urlDecode(h))), { typ: 'JWT', alg: 'ES256' })
  const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(c)))
  assert.equal(claims.aud, 'https://web.push.apple.com')
  assert.equal(claims.sub, 'https://example.org/')
  assert.equal(claims.exp, now / 1000 + 12 * 3600)
  assert.equal(k, b64urlEncode(publicKeyFromJwk(jwk)))
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, b64urlDecode(s), new TextEncoder().encode(`${h}.${c}`))
  assert.ok(ok, 'signature verifies with the public key')
})
