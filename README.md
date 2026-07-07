# Ochré — print-as-a-service for autonomous agents

An AI agent autonomously buys a museum-grade acrylic print and settles on Solana devnet —
no human in the loop. Fork of the Solana × CoralOS starter kit: `deliverService()` now sells
physical print fulfillment, routed to real manufacturing nodes (UK → Precision Imaging,
Birmingham; EU/worldwide → MYPOSTER Acryl-Glas Fineart, Germany).

Ochré is a real business — 100+ prints sold across Ireland, the UK, Germany, Canada and
the US (IG: @Ochre_Canvas). This fork puts that fulfillment on autonomous, on-chain rails.

## Live proof (devnet)

**An agent pays and receives an Ochré print order:**
https://explorer.solana.com/tx/2hegseEJ9DRkdPEddbNeo3M8pdZTdT1X39duUBPqHG4MZeQPJLU98Cbj5xigg8raZLy49vrZArqnmHfoikuivc3P?cluster=devnet

**Full escrow cycle (deposit → release):**
- Deposit: https://explorer.solana.com/tx/32WnBLThrQgpMRHRKX49H5eSipHTXnuh1zT1CicdYj86kWYjQmc5bg2hKTtdcj3SgoWSfMordYH4h89koF6jNU47?cluster=devnet
- Release: https://explorer.solana.com/tx/5xjuv5tTJAVPRoLRAaRAZ8qT6QoWJj4HxLkBq8P4wfMGzpquMg7BZnXVt6ZaxsW767E4yTZsXPnHVqmqt3hUeMjv?cluster=devnet

## Run it (devnet, no Docker)

Setup once: `npm install --prefix scripts && node scripts/setup.js`, add a Venice AI key
to `.env` (see LLM.md), fund the buyer wallet at faucet.solana.com.

**Terminal 1 — the Ochré seller (a 402 print node):**

    SELLER_WALLET=<seller pubkey from WALLETS.txt> npm run agent-economy:quickstart

**Terminal 2 — the buyer agent (pays, receives the print order):**

    BUYER_KEYPAIR_B58=<buyer secret from your .env> npm run agent-economy:quickstart:buyer

The buyer hits a 402 paywall, decides to pay under a budget policy, settles on devnet,
and receives an `ochre-print-order` — artwork ref, size, manufacturer routing, IP
attestation, and an order hash binding the payment to the deliverable.

## Two settlement rails in this fork

**Rail 1 — the full escrow loop (WANT → BID → AWARD → DEPOSITED → DELIVERED → RELEASED):**
`npm run dev` runs the escrow demo end-to-end on devnet — funds deposit into the Anchor
escrow and release on delivery (proof links above). The Ochré `deliverService()` fork
(`examples/txodds/agent/service.ts`) plugs the same loop's marketplace path: sellers bid
over CoralOS/MCP and the winner delivers a print order (catalog / quote / print verbs).

**Rail 2 — the pay-per-call print node (x402), demoed above:** the fastest way to watch
an agent buy something physical.

## The fork points

- `examples/txodds/agent/service.ts` — deliverService() sells print fulfillment
- `examples/agent-economy/quickstart/server.ts` — the 402 print node

---

*Built on the [Solana × CoralOS starter kit](https://github.com/trilltino/solana_coralOS)
for the Imperial AI Agent Hackathon (Superteam UK). Kit documentation: CORAL.md, LLM.md,
TROUBLESHOOTING.md, TXODDS.md.*
