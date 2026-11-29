// A "new" request's Saturday time was either picked by the client on the form,
// or suggested by Jorge (and the client hasn't said yes yet).
// There's no column for it: it's read from the request's history notes, where
// each time change is logged as an event ({"k":"proposed","when":...}, "booked", "confirmed", "cancelled").

const TIME_EVENTS = ['proposed', 'booked', 'confirmed', 'cancelled']

type EventNote = { event: string | null }

/** True when the request's current time is one Jorge suggested and nobody has confirmed yet. `notes` must be oldest first. */
export function wasSuggested(notes: EventNote[], slot: string | null): boolean {
  if (!slot) return false
  for (let i = notes.length - 1; i >= 0; i--) {
    let e: { k?: string; when?: string }
    try {
      e = JSON.parse(notes[i].event ?? '')
    } catch {
      continue
    }
    if (!e?.k || !TIME_EVENTS.includes(e.k)) continue
    // The latest time change decides it
    return e.k === 'proposed' && !!e.when && new Date(e.when).getTime() === new Date(slot).getTime()
  }
  return false
}
