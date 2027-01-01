export const EMOTES = ['GG', 'Lucky!', 'Nooo!', 'Haha!'] as const

export type Emote = (typeof EMOTES)[number]

/** Unambiguous uppercase characters for 6-character room codes. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export const ROOM_CODE_LENGTH = 6

export function generateRoomCode(): string {
  const bytes = new Uint32Array(ROOM_CODE_LENGTH)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) bytes[i] = Math.floor(Math.random() * 0xffffffff)
  }
  let code = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  }
  return code
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH)
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code)
}

/** PeerJS ids must be alphanumeric plus - or _, so the code is namespaced and lowercased. */
export function hostPeerId(code: string): string {
  return `snakes-ladders-${code.toLowerCase()}`
}

export function inviteLink(code: string): string {
  if (typeof window === 'undefined') return `/room/${code}`
  return `${window.location.origin}/room/${code}`
}
