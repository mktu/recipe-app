import { createHash, randomBytes, timingSafeEqual } from 'crypto'

export function randomSecret(): string {
  return randomBytes(32).toString('base64url')
}

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('base64url')
}

export function safeEqual(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

/** PKCE の S256（RFC 7636）。計算が hashSecret と同じなのは仕様どおり */
export function verifyPkce(codeVerifier: string, codeChallenge: string): boolean {
  return safeEqual(hashSecret(codeVerifier), codeChallenge)
}
