# Esmeralda scripts

Python scripts that drove the recorded Esmeralda run through a local Ootle wallet daemon (`tari_ootle_walletd` 0.57.0, JSON-RPC on `localhost:5100`). They are reference material, not a supported tool: paths, addresses and key indices in them are those of the recorded run and must be edited for another wallet.

| Script | Purpose |
|---|---|
| `rpc.py` | Minimal JSON-RPC client; reads the daemon's local cookie |
| `publish.py [real]` | Publishes the compiled WASM (`dry` by default) |
| `job.py [real]` | Creates and funds an agreement through a manifest |
| `step.py deliver\|approve [real]` | Calls `submit_delivery` or `approve`, signed by the right party |
