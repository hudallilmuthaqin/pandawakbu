import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, postJson } from './api.ts'

export type BidOutcome = 'OPEN' | 'CLOSED' | 'WON' | 'LOST' | 'CANCELLED'
export type PayStatus = 'UNPAID' | 'CLAIMED' | 'PAID'

export interface BidPerson {
  memberId: number
  fullName: string
  photoUrl: string | null
}

export interface BidJoin {
  id: number
  member: BidPerson
  status: PayStatus
  /** Saya yang harus mentraktir di baris ini. */
  iPay: boolean
  /** Saya penerima traktiran (bisa menandai lunas). */
  iReceive: boolean
}

export interface Bid {
  id: number
  creator: BidPerson
  stake: string
  side: 'A' | 'B'
  sideLabel: string
  opponentLabel: string
  createdAt: string
  /** Dari sisi pembuat. */
  outcome: BidOutcome
  mine: boolean
  joinedByMe: boolean
  canJoin: boolean
  joins: BidJoin[]
}

export interface BidBoard {
  enabled: boolean
  open: boolean
  /** Kenapa saya tidak bisa ikut (null = bisa). */
  reason: string | null
  teamA: string
  teamB: string
  winner: 'A' | 'B' | 'X' | null
  bids: Bid[]
}

const key = (eventId: number, matchId: number) => ['bids', eventId, matchId] as const

export function useBidBoard(eventId: number, matchId: number) {
  return useQuery({
    queryKey: key(eventId, matchId),
    queryFn: () => apiFetch<BidBoard>(`/events/${eventId}/matches/${matchId}/bids`),
    refetchInterval: 20_000,
  })
}

type Action =
  | { kind: 'create'; stake: string; side: 'A' | 'B' }
  | { kind: 'delete'; bidId: number }
  | { kind: 'join'; bidId: number }
  | { kind: 'leave'; bidId: number }
  | { kind: 'claim'; joinId: number }
  | { kind: 'paid'; joinId: number; paid: boolean }

export function useBidAction(eventId: number, matchId: number) {
  const queryClient = useQueryClient()
  const base = `/events/${eventId}/matches/${matchId}/bids`
  return useMutation({
    mutationFn: (a: Action) => {
      switch (a.kind) {
        case 'create':
          return postJson<BidBoard>(base, { stake: a.stake, side: a.side })
        case 'delete':
          return apiFetch<BidBoard>(`${base}/${a.bidId}`, { method: 'DELETE' })
        case 'join':
          return postJson<BidBoard>(`${base}/${a.bidId}/join`, {})
        case 'leave':
          return apiFetch<BidBoard>(`${base}/${a.bidId}/join`, { method: 'DELETE' })
        case 'claim':
          return postJson<BidBoard>(`/bids/joins/${a.joinId}/claim`, {})
        case 'paid':
          return apiFetch<BidBoard>(`/bids/joins/${a.joinId}/paid`, { method: 'PUT', body: JSON.stringify({ paid: a.paid }) })
      }
    },
    onSuccess: (board) => queryClient.setQueryData(key(eventId, matchId), board),
  })
}
