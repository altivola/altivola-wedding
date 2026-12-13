import type { Sql } from '@app/db'
import type { NotifyOwner, OwnerAlert } from './alerts.ts'

// Every background job, by name, with its payload type. Add new jobs here.
export type JobPayloads = {
  'note.created': { noteId: string; userId: string }
  /** An email to the owner, for example that a contact message arrived. See `OwnerAlert`. */
  'owner.alert': OwnerAlert
}

export type JobName = keyof JobPayloads

export type Jobs = {
  enqueue<N extends JobName>(name: N, payload: JobPayloads[N]): Promise<void>
}

export type JobContext = {
  sql: Sql
  /** Delivers owner alerts. Missing when no Resend key or owner address is set, and then alerts are skipped. */
  notifyOwner?: NotifyOwner
}

// The work each job does. Both adapters (pg-boss on Node, Queues on Workers) call these.
export const jobHandlers: { [N in JobName]: (payload: JobPayloads[N], ctx: JobContext) => Promise<void> } = {
  'note.created': async ({ noteId, userId }) => {
    console.info(`note ${noteId} created by ${userId}`)
  },
  'owner.alert': async (alert, ctx) => {
    await ctx.notifyOwner?.(alert)
  },
}

export const jobNames = Object.keys(jobHandlers) as JobName[]
