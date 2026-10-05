# Unsupervised Segmentation For Instructional Videos

NTU FYP: turn a how-to video into **titled chapters** with a start and an end, then click a chapter to play that span.

The method is pipeline **E** (`full-refined`): local Whisper writes word clocks, phrases are packed without Gemini, then Gemini groups phrases, writes titles, and may nudge boundaries by about ±3 seconds. Clocks stay on ASR. That is **chapter discovery** from the video, not “given a narration sentence, find a time.”

**Homepage (**`/`**)** replays a recorded E run on HTM-Align clip `-0XlcSx1lNs` (Masala Egg Paniaram). No live Gemini. `/lab` is live upload using the instructional Gemini path, not E.

## Results (HTM-Align)

Supervisor metrics: **R@1** (any predicted start inside a GT interval) and **[IoU@0.5](mailto:IoU@0.5)** (Hungarian match on spans). The n=30 split is a random 30 from the HTM-Align pool. The n=40 split is those 30 plus 10 additional videos.

| Method     | n   | R@1   | [IoU@0.5](mailto:IoU@0.5) | pred/GT |
| ---------- | --- | ----- | ------------------------- | ------- |
| Pipeline E | 30  | 0.654 | 0.537                     | 2.58    |

Published VINA / NSVA / TAN numbers are sentence **grounding** on 80 videos. Do not claim E beats them. Tables and ablation: [results/htm_align/comparison.md](results/htm_align/comparison.md).

## Docs

| Doc                                                | What it is                                                     |
| -------------------------------------------------- | -------------------------------------------------------------- |
| [SETUP.md](SETUP.md)                               | Install, run, `/lab`, eval commands, troubleshooting           |
| [docs/REPORT.md](docs/REPORT.md)                   | Full FYP-style academic report                                 |
| [docs/00-requirements.md](docs/00-requirements.md) | Supervisor spec (product + Eval 1 / [IoU@0.5](mailto:IoU@0.5)) |
| [docs/README.md](docs/README.md)                   | Architecture, pipeline, eval, experiment log                   |

**Repository:** [Unsupervised-Segmentation-For-Instructional-Videos](https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos)

## License

MIT — see [LICENSE](LICENSE).
