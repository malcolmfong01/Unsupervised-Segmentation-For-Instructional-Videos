# FYP documentation

**Unsupervised Action Segmentation and Scene Understanding in Instructional Videos.**

Install and run: [SETUP.md](../SETUP.md). Project summary: [README.md](../README.md).

**Requirements (source of truth):** [00-requirements.md](00-requirements.md). Do not invent extra eval rules; paste new supervisor emails there.

| Doc | Contents |
|-----|----------|
| [submission/Malcolm Fong FYP Final Report.docx](submission/Malcolm%20Fong%20FYP%20Final%20Report.docx) | Final FYP report, with the PDF beside it |
| [00-requirements.md](00-requirements.md) | Supervisor spec: product, Eval 1 R@1, IoU@0.5, in/out of scope |
| [01-project-overview.md](01-project-overview.md) | Goals, video domains, benchmark notes |
| [02-architecture.md](02-architecture.md) | System diagrams, components, dependencies |
| [03-production-pipeline.md](03-production-pipeline.md) | Upload → Whisper → Gemini → UI |
| [04-data-and-benchmarks.md](04-data-and-benchmarks.md) | Datasets, ground truths, JSON formats |
| [05-api-and-json-contracts.md](05-api-and-json-contracts.md) | API routes, JSON schemas, env vars |
| [06-model-recommendations.md](06-model-recommendations.md) | Model choices per pipeline stage |
| [07-codebase-map.md](07-codebase-map.md) | Source file layout |
| [08-evaluation-pipeline.md](08-evaluation-pipeline.md) | HTM-Align eval: metrics, modes, scripts |
| [09-experiment-log.md](09-experiment-log.md) | Eval runs and pipeline changes |
