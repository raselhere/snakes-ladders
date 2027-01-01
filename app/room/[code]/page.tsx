import type { Metadata } from 'next'
import Link from 'next/link'

import RoomView from '@/components/snakes/RoomView'
import { normalizeRoomCode, ROOM_CODE_LENGTH } from '@/lib/snakes/room'

type RoomPageProps = {
  params: Promise<{ code: string }>
  searchParams: Promise<{ host?: string | string[] }>
}

export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
  const { code } = await params
  const roomCode = normalizeRoomCode(code)
  return {
    title: `Room ${roomCode || '—'}`,
    description: 'Join a private Snakes & Ladders room and race to square 100.',
  }
}

export default async function RoomPage({ params, searchParams }: RoomPageProps) {
  const { code } = await params
  const { host } = await searchParams
  const roomCode = normalizeRoomCode(code)
  const isHost = (Array.isArray(host) ? host[0] : host) === '1'

  if (roomCode.length !== ROOM_CODE_LENGTH) {
    return (
      <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-display text-3xl font-bold">That room code looks off</h1>
        <p className="text-sm text-muted-foreground">
          Room codes are six characters long, like ABC123. Head back and create a new room or enter
          the code again.
        </p>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back to home
        </Link>
      </main>
    )
  }

  return <RoomView code={roomCode} isHost={isHost} />
}
