# Unsupervised Segmentation For Instructional Videos

NTU FYP: turn a how-to video into **titled chapters** with a start and an end, then click a chapter to play that span.

The method is pipeline **E** (`full-refined`): local Whisper writes word clocks, phrases are packed without Gemini, then Gemini groups phrases, writes titles, and may nudge boundaries by about ±3 seconds. Clocks stay on ASR. That is **chapter discovery** from the video, not “given a narration sentence, find a time.”

**Homepage (**`/`**)** replays a recorded E run on HTM-Align clip `-0XlcSx1lNs` (Masala Egg Paniaram). No live Gemini. `/lab` is live upload using the instructional Gemini path, not E.

## Results (HTM-Align)

Supervisor metrics: **start-in-interval** (any predicted start inside a GT interval; stored as `r1`) and **IoU@0.5** (Hungarian match on spans). The scored list is 40 videos (`data/htm_align/splits/sample_40.txt`). The draw was not recorded, so it is not a verified random sample of the 80.

| Method     | n   | Start-in-interval | IoU@0.5 | pred/GT |
| ---------- | --- | ----------------- | ------- | ------- |
| Pipeline E | 40  | 0.598             | 0.475   | 2.988   |

Published VINA / NSVA / TAN numbers are sentence **grounding** on 80 videos. Do not claim E beats them. Tables and ablation: [results/htm_align/comparison.md](results/htm_align/comparison.md).

## Docs

| Doc                                                | What it is                                                     |
| -------------------------------------------------- | -------------------------------------------------------------- |
| [SETUP.md](SETUP.md)                               | Install, run, `/lab`, eval commands, troubleshooting           |
| `docs/fyp-submission/Final_Report_Malcolm_Fong_Cheng_Hong.docx` | Final FYP report (local Google Drive folder, gitignored) |
| [docs/00-requirements.md](docs/00-requirements.md) | Supervisor spec (product + Eval 1 / [IoU@0.5](mailto:IoU@0.5)) |
| [docs/README.md](docs/README.md)                   | Architecture, pipeline, eval, experiment log                   |

**Repository:** [Unsupervised-Segmentation-For-Instructional-Videos](https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos)

## License

MIT — see [LICENSE](LICENSE).
