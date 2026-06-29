# FeedGuard

**Chainlink Oracle Integration Safety Toolkit**

A monorepo toolkit for auditing, verifying, and monitoring Chainlink Data Feed integrations across EVM chains.

## Packages

| Package | Description |
|---|---|
| `@feedguard/core` | Core library — ABI, chain configs (20 chains), provider utilities, feed querying, price formatting, and staleness evaluation |
| `@feedguard/registry` | Feed reference registry — generate from Chainlink reference data, verify on-chain, manage JSON registries |
| `@feedguard/monitor` | Liveness monitoring — feed heartbeat checks, L2 sequencer uptime, Prometheus `/metrics` endpoint |
| `@feedguard/linter` | Feed integration linter (coming soon) |

## Install

```bash
pnpm install
pnpm build
```

## Usage

```bash
# Query a feed price
feedguard price 0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419 --chain ethereum

# Watch a feed
feedguard watch 0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419 --interval 30

# List supported chains
feedguard list

# Generate a feed registry
feedguard registry generate --chains ethereum,polygon --output feed-registry.json

# Verify a registry on-chain
feedguard registry verify feed-registry.json

# Check feed liveness
feedguard monitor check --feed 0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419

# Check L2 sequencer status
feedguard monitor sequencer --all

# Start Prometheus metrics endpoint
feedguard monitor prometheus --port 9090
```

## Development

```bash
pnpm test          # Run all tests
pnpm build         # Build all packages
pnpm -r test       # Run tests per package
```

## Author

Michael Mann <michaelmann@disroot.org>

## License

MIT
