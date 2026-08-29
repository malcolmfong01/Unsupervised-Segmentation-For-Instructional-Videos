# Ablation Table

```
Row  Mode               R@1  mIoU IoU@.1 IoU@.3 IoU@.5 Description
------------------------------------------------------------------
A    vision-only      0.326 0.264 0.531  0.408  0.232  Vision only (no ASR)
B    vision-text      0.209 0.202 0.403  0.285  0.184  Vision + text (no timing)
C    heuristic        0.495 0.326 0.763  0.502  0.280  ASR heuristic grouping
D    gemini-grouped   0.515 0.388 0.843  0.614  0.365  ASR + Gemini grouping
E    full-refined     0.621 0.388 0.772  0.570  0.389  ASR + Gemini + boundary refinement
```
