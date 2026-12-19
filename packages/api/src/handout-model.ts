/** Rules for handouts that the API and the Studio share. */

export const handoutPers = ['person', 'guest'] as const
export type HandoutPer = (typeof handoutPers)[number]
export const maxHandouts = 6

export type HandoutRule = { per: HandoutPer; event: string | null }
export type HandoutGuest = {
  events: string[] | null
  seats: number
  party: number | null
  checkedInParty: number | null
}

/**
 * How many of a handout a guest may take. Per person it follows the people who came,
 * then the RSVP, then the seats on the invitation. A handout for one event skips guests
 * who are invited to other events only.
 */
export function handoutAllowance(rule: HandoutRule, guest: HandoutGuest) {
  if (rule.event && guest.events?.length && !guest.events.includes(rule.event)) return 0
  if (rule.per === 'guest') return 1
  return guest.checkedInParty ?? (guest.party ? guest.party : guest.seats)
}
