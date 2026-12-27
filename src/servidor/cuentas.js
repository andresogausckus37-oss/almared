function aHex(bytes) {
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function deHex(hex) {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16)
  }
  return bytes
}

export async function cifrarClave(clave) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clave),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sal, iterations: 100000, hash: 'SHA-256' },
    material,
    256
  )
  return { sal: aHex(sal), claveCifrada: aHex(bits) }
}

export async function claveCorrecta(clave, sal, claveCifrada) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clave),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: deHex(sal), iterations: 100000, hash: 'SHA-256' },
    material,
    256
  )
  return aHex(bits) === claveCifrada
}

export function nuevoToken() {
  return aHex(crypto.getRandomValues(new Uint8Array(32)))
}

export async function huellaToken(token) {
  const bits = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token)
  )
  return aHex(bits)
}

export function tokenDePedido(request) {
  const cookies = request.headers.get('Cookie') || ''
  const parte = cookies
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('sesion='))
  return parte ? parte.slice('sesion='.length) : null
}

export function cookieSesion(token) {
  return `sesion=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`
}

export function cookieSalir() {
  return 'sesion=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'
}
