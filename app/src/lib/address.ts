// Address suggestions from Photon, a free OpenStreetMap search service (no account or key).
// Only street addresses in Illinois or Indiana are suggested; customers can still type by hand.
export const STATES = ['IL', 'IN'] as const
export type StateCode = (typeof STATES)[number]

export type AddressSuggestion = { street: string; city: string; state: StateCode; zip: string; label: string }

type Props = Record<string, string | undefined>

const STATE_CODE: Record<string, StateCode> = { Illinois: 'IL', Indiana: 'IN' }
// Roughly Illinois + Indiana, ranked by closeness to the area between Chicago and Northwest Indiana
// (a wide bias, so Hammond, Gary, or Munster aren't crowded out by Chicago streets with the same name)
const AREA = '&bbox=-91.6,37.0,-84.7,42.6&lat=41.75&lon=-87.5&zoom=9'

async function photon(q: string, layer: 'house' | 'street', signal: AbortSignal): Promise<Props[]> {
  const url = `https://photon.komoot.io/api/?limit=10&layer=${layer}&lang=en${AREA}&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { signal })
  if (!res.ok) return []
  const data = (await res.json()) as { features: { properties: Props }[] }
  return data.features.map((f) => f.properties)
}

/** Chicago addresses sometimes come back with the township ("Lake Township") as the city; every Chicago ZIP starts with 606. */
const cityOf = (p: Props, zip: string) => (zip.startsWith('606') ? 'Chicago' : (p.city ?? p.town ?? p.village ?? ''))

export async function suggestAddresses(query: string, signal: AbortSignal): Promise<AddressSuggestion[]> {
  const seen = new Set<string>()
  const out: AddressSuggestion[] = []
  const add = (p: Props, street: string) => {
    const state = STATE_CODE[p.state ?? '']
    const zip = (p.postcode ?? '').slice(0, 5)
    const city = cityOf(p, zip)
    if (!state || !city || !/^\d{5}$/.test(zip)) return
    const label = `${street}, ${city}, ${state} ${zip}`
    if (seen.has(label)) return
    seen.add(label)
    out.push({ street, city, state, zip, label })
  }

  const typed = query.match(/^\s*(\d+[A-Za-z]?)\s+(.{3,})$/)

  // 1. Exact house addresses (only ones with the house number the customer typed;
  //    the search otherwise fills up with similar-looking addresses elsewhere)
  for (const p of await photon(query, 'house', signal)) {
    if (!p.housenumber || !p.street) continue
    if (typed && p.housenumber.toLowerCase() !== typed[1].toLowerCase()) continue
    add(p, `${p.housenumber} ${p.street}`)
  }

  // 2. Many Indiana houses aren't numbered in OpenStreetMap, so also suggest the street
  //    (with its city and ZIP) and keep the house number the customer typed.
  if (out.length < 5 && typed) {
    const [, number, rest] = typed
    for (const p of await photon(rest, 'street', signal)) {
      if (p.name) add(p, `${number} ${p.name}`)
    }
  }
  return out.slice(0, 5)
}

/** "123 Main St, Chicago, IL 60601" (state and ZIP only on requests that have them). */
export const fullAddress = (r: { address: string; city: string; state?: string | null; zip?: string | null }) =>
  `${r.address}, ${r.city}${r.state ? `, ${r.state}` : ''}${r.zip ? ` ${r.zip}` : ''}`
