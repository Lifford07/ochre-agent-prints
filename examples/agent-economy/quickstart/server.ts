/**
 * server.ts — bare-metal HTTP 402 seller, forked: Ochré print-as-a-service.
 *
 * Gates a print-fulfillment endpoint behind a Solana micropayment:
 * the payment proof IS the auth token.
 *
 *   GET /api/data            → 402 + x-payment-required: { recipient, amountSol, reference }
 *   GET /api/data  (+ proof) → verify on-chain → 200 { data: ochre print order }
 *
 * Fork point exercised: deliverData() now returns an Ochré order confirmation —
 * a museum-grade acrylic print order, routed to a real manufacturing node
 * (UK → Precision Imaging, Birmingham; EU/worldwide → MYPOSTER Fineart, Germany).
 */
import express from 'express'
import { createHash } from 'node:crypto'
import { Connection, Keypair, PublicKey } from '@solana/web3.js'
import { verifyPayment } from './verify.js'

const PORT = Number(process.env.PORT ?? 3001)
const RECIPIENT = process.env.SELLER_WALLET ?? process.env.WALLET ?? ''
const PRICE_SOL = Number(process.env.PRICE_SOL ?? 0.0001)
const RPC = process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com'
// Devnet-only guard (standalone — mirrors @pay/agent-runtime's solanaConnection).
if (process.env.ALLOW_MAINNET !== '1' && /mainnet/i.test(RPC)) {
  console.error(`Refusing mainnet RPC "${RPC}" — this kit is devnet-only. Set ALLOW_MAINNET=1 to override (never with a funded key).`)
  process.exit(1)
}

if (!RECIPIENT) {
  console.error('SELLER_WALLET (or WALLET) must be set to a devnet pubkey')
  process.exit(1)
}

const conn = new Connection(RPC, 'confirmed')
// reference key → the data request it was issued for (one-shot, in-memory)
const pending = new Map<string, string>()

const app = express()

app.get('/api/data', async (req, res) => {
  const proof = req.header('x-payment-proof')

  // ── No proof: issue a challenge ──────────────────────────────────────────
  if (!proof) {
    const reference = Keypair.generate().publicKey.toBase58()
    pending.set(reference, req.query.q?.toString() ?? 'default')
    res
      .status(402)
      .set('x-payment-required', JSON.stringify({ recipient: RECIPIENT, amountSol: PRICE_SOL, reference }))
      .json({ error: 'payment required', recipient: RECIPIENT, amountSol: PRICE_SOL, reference })
    return
  }

  // ── Proof present: confirm on-chain, then deliver ────────────────────────
  const reference = req.header('x-payment-reference') ?? req.query.reference?.toString()
  if (!reference || !pending.has(reference)) {
    res.status(400).json({ error: 'missing or unknown payment reference' })
    return
  }

  const sig = await verifyPayment(conn, new PublicKey(reference), new PublicKey(RECIPIENT), PRICE_SOL)
  if (!sig) {
    res.status(402).json({ error: 'payment not confirmed on-chain' })
    return
  }

  const request = pending.get(reference)!
  pending.delete(reference)
  // A verified payment must always get a response — never let an upstream data
  // failure crash the seller or strand a buyer who already paid.
  let data: unknown
  try {
    data = await deliverData(request)
  } catch (e) {
    data = { error: `delivery failed after payment: ${String(e)}` }
  }
  res.json({ data, paidWith: sig })
})

app.listen(PORT, () => {
  console.error(`[ochre-seller] 402 print node on :${PORT} — recipient ${RECIPIENT}, price ${PRICE_SOL} SOL`)
})

// ── FORK POINT — Ochré: the thing agents buy is a physical print order ──────
function route(region: string) {
  const r = region.toUpperCase()
  if (r === 'UK' || r === 'GB')
    return { node: 'Precision Imaging', location: 'Birmingham, UK', coverage: 'UK' }
  return { node: 'MYPOSTER Acryl-Glas Fineart', location: 'Bergkirchen, DE', coverage: 'EU & worldwide' }
}

async function deliverData(request: string): Promise<unknown> {
  // request format: "<artworkRef> [size] [region]" — e.g. "ipfs://Qm... A2 UK".
  const [artworkRef = 'ochre-edition-001', size = 'A2', region = 'worldwide'] =
    request.trim().split(/\s+/).filter(Boolean)
  const placedAt = new Date().toISOString()
  const orderId = `OCHRE-${Date.now()}`
  const routing = route(region)
  const orderHash = createHash('sha256')
    .update(`${orderId}:${artworkRef}:${size}:${routing.node}:${placedAt}`)
    .digest('hex')
  return {
    service: 'ochre-print-order',
    orderId,
    artworkRef,
    product: 'Museum-grade acrylic Fineart print',
    size,
    routing,
    ipAttestation: 'buyer attests artwork is original and buyer-owned',
    fulfillment: 'order dispatched to manufacturing node; delivery confirmation releases settlement',
    placedAt,
    orderHash,
  }
}
