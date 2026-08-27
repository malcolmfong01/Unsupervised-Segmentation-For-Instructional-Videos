# Supervisor check-in (send this)

Copy, edit the greeting, and send. These two decisions lock the rest of the eval write-up.

---

Subject: FYP eval — 30 vs 80 videos, and instructional vs HTM-Align profiles

Hi Prof,

I am back on the unsupervised instructional-video segmentation FYP. The demo (upload → Whisper → Gemini chapters) is working. For the paper-style benchmark I have been using **HTM-Align** (temporal R@1 and IoU), not retraining TAN/VINA.

**Current numbers** (random **30** videos, seed 42, Whisper-anchored phrase grouping):

- R@1 **82.1%**
- mIoU **45.6%**
- IoU@0.1 **94.7%** / IoU@0.3 **74.5%** / IoU@0.5 **41.1%**

Published **HTM-Align R@1 on all 80 videos** (video–text retrieval, no ASR times at test): CLIP ~17–23%, MIL-NCE ~29–34%, **TAN ~49.4–49.8%**, **VINA 66.5%**. Those papers do **not** report IoU@0.5 on HTM-Align. Our R@1 is higher largely because we **start from Whisper timestamps**; I will not claim the same protocol as TAN/VINA unless you want an 80-video retrieval setup.

Please confirm two points:

**1. Sample size.** Is a **fixed 30-video sample** (seed 42) enough for the report, or do you want **all 80** HTM-Align videos?

**2. Two profiles.** The website uses an **instructional** prompt (longer chapters for navigation). Eval uses an **htm-align** prompt (shorter alignable sentences to match GT). Same models (Gemini + Whisper), different grouping/prompt. Is that acceptable, or should one prompt be used for both demo and numbers?

I am not planning to re-implement Mavroudi/TAN; I will **cite** their tables. CrossTask is stretch unless you want it in scope.

Thanks,
Malcolm
