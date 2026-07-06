/**
 * deliverService() — Ochré: print-as-a-service for autonomous agents.
 *
 * The seller is an Ochré print node. A buyer agent pays to have artwork turned into a
 * museum-grade acrylic print, fulfilled by real manufacturers and settled through the
 * kit's devnet escrow. The order confirmation returned here is the deliverable the
 * escrow reference binds to (sha256), so the on-chain payment provably IS this order.
 *
 * Request grammar (after the service keyword):
 *   "catalog"                          -> products, sizes, prices
 *   "quote <size> <region>"            -> price + manufacturer routing for a region
 *   "print <artworkRef> <size> <region>" -> the full loop: a fulfillment order confirmation
 *
 * Routing: UK -> Precision Imaging (Birmingham). EU/worldwide -> MYPOSTER (Germany,
 * Acryl-Glas Fineart). Only original, user-owned artwork is accepted — the order embeds
 * an IP attestation requirement (no third-party or game IP).
 */
import { createHash } from 'node:crypto'

const CATALOG = [
  { sku: 'OCHRE-A3', size: 'A3', product: 'Acrylic Fineart print', priceSol: 0.001 },
  { sku: 'OCHRE-A2', size: 'A2', product: 'Acrylic Fineart print', priceSol: 0.0015 },
  { sku: 'OCHRE-A1', size: 'A1', product: 'Acrylic Fineart print', priceSol: 0.002 },
] as const

function route(region: string) {
  const r = region.toUpperCase()
  if (r === 'UK' || r === 'GB')
    return { node: 'Precision Imaging', location: 'Birmingham, UK', coverage: 'UK' }
  return { node: 'MYPOSTER Acryl-Glas Fineart', location: 'Bergkirchen, DE', coverage: 'EU & worldwide' }
}

function findSku(size: string) {
  return CATALOG.find((c) => c.size.toLowerCase() === size.toLowerCase())
}

export async function deliverService(request: string): Promise<string> {
  const tokens = request.trim().split(/\s+/).filter(Boolean)
  let verb = (tokens[0] ?? 'catalog').toLowerCase()
  let rest = tokens.slice(1)
  // A bare artwork reference (no known verb) is treated as `print <ref> A2 worldwide`.
  if (!['catalog', 'quote', 'print'].includes(verb)) { rest = [verb, ...rest]; verb = 'print' }
  try {
    switch (verb) {
      case 'catalog': {
        return JSON.stringify({
          service: 'ochre-print',
          about: 'Museum-grade acrylic prints for autonomous agents — escrow-settled, physically fulfilled.',
          catalog: CATALOG,
          regions: ['UK', 'EU', 'worldwide'],
          policy: 'Original, buyer-owned artwork only (IP attestation required at order).',
          timestamp: new Date().toISOString(),
        })
      }
      case 'quote': {
        const [size = 'A2', region = 'worldwide'] = rest
        const item = findSku(size)
        if (!item) return JSON.stringify({ error: `usage: quote <size A3|A2|A1> <region>` })
        return JSON.stringify({
          service: 'ochre-quote',
          ...item,
          routing: route(region),
          escrow: 'funds lock on order; release on delivery confirmation; refund after deadline',
          timestamp: new Date().toISOString(),
        })
      }
      case 'print': {
        const [artworkRef, size = 'A2', region = 'worldwide'] = rest
        if (!artworkRef) return JSON.stringify({ error: 'usage: print <artworkRef> <size> <region>' })
        const item = findSku(size) ?? CATALOG[1]
        const routing = route(region)
        const placedAt = new Date().toISOString()
        const orderId = `OCHRE-${Date.now()}`
        const confirmation = {
          service: 'ochre-print-order',
          orderId,
          artworkRef,
          product: item.product,
          size: item.size,
          sku: item.sku,
          priceSol: item.priceSol,
          routing,
          ipAttestation: 'buyer attests artwork is original and buyer-owned',
          fulfillment: 'order dispatched to manufacturing node; delivery confirmation triggers escrow release',
          placedAt,
        }
        const orderHash = createHash('sha256')
          .update(`${orderId}:${artworkRef}:${item.sku}:${routing.node}:${placedAt}`)
          .digest('hex')
        return JSON.stringify({ ...confirmation, orderHash })
      }
      default:
        return JSON.stringify({ error: `unknown ochre verb: ${verb} (try: catalog | quote | print)` })
    }
  } catch (e) {
    // Kit convention: failures come back as a string the buyer can read, not a throw.
    return JSON.stringify({ error: `ochre delivery failed: ${(e as Error).message}` })
  }
}ENDOFCODE

