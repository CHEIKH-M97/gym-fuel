// Generates a VAPID key pair for Web Push. Run once: npm run vapid
// Then store the private key as a Worker secret (it never goes into git or the app).
const { privateKey, publicKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const jwk = await crypto.subtle.exportKey('jwk', privateKey)
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))
const publicB64 = Buffer.from(raw).toString('base64url')
const secret = JSON.stringify({ kty: jwk.kty, crv: jwk.crv, d: jwk.d, x: jwk.x, y: jwk.y })

console.log(`
VAPID keys generated.

1) Store the PRIVATE key as a Worker secret. Run this and paste the line below when asked:

   npx wrangler secret put VAPID_PRIVATE_JWK

${secret}

2) Public key (for reference; the app fetches it from the Worker automatically):

${publicB64}
`)
