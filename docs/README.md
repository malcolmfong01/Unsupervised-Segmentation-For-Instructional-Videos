# FYP Documentation Index

Documentation for **Unsupervised Action Segmentation and Scene Understanding in Instructional Videos**.

## Quick start

```bash
./scripts/setup.sh
# Set GEMINI_API_KEY in apps/web/.env.local
./scripts/run-all.sh
```

Open http://localhost:3000. See [README.md](../README.md) for troubleshooting.

**Defaults:** `gemini-2.5-flash` + `distil-large-v3` (free tier / local).

## Documentation map

| Doc | Contents |
|-----|----------|
| [01-project-overview.md](01-project-overview.md) | Goals, video domains, benchmark notes |
| [02-architecture.md](02-architecture.md) | System diagrams, components, dependencies |
| [03-production-pipeline.md](03-production-pipeline.md) | Upload → Whisper → Gemini → UI |
| [04-data-and-benchmarks.md](04-data-and-benchmarks.md) | Benchmark videos, ground truths, data formats |
| [05-api-and-json-contracts.md](05-api-and-json-contracts.md) | API routes, JSON schemas, env vars |
| [06-model-recommendations.md](06-model-recommendations.md) | Model choices per pipeline stage |
| [07-codebase-map.md](07-codebase-map.md) | Source file layout |
| [08-evaluation-pipeline.md](08-evaluation-pipeline.md) | HTM-Align eval: metrics, modes, scripts |
| [09-experiment-log.md](09-experiment-log.md) | Chronological record of eval runs and pipeline changes |
