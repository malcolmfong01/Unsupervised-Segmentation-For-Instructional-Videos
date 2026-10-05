# Unsupervised Action Segmentation and Scene Understanding in Instructional Videos

**Submitted in Partial Fulfilment of the Requirements for the Degree of Bachelor of Computer Science of Nanyang Technological University**


| Field      | Value                                 |
| ---------- | ------------------------------------- |
| Student    | Malcolm Fong                          |
| College    | College of Computing and Data Science |
| Supervisor | A/P Yeo Chai Kiat                     |
| Examiner   | A/P Lu Shi Jian                       |
| Project ID |                                       |


---

## Abstract

On the committed list of 30 HTM-Align videos, a speech-clock pipeline whose prompt asks for one alignable sentence of about 5–15 seconds per group, without training on the labels and without being given the test sentences, scores an unweighted start-in-interval rate of 0.654, an unweighted Hungarian IoU@0.5 of 0.537, and an unweighted pred/GT of 2.584. The 95% ranges beside the first two numbers are the seed-0 percentile spread of this fixed list, not a draw from all 80.

**Keywords:** instructional video, HTM-Align, start-in-interval recall, Hungarian intersection-over-union, speech clocks

---



## Acknowledgements

I thank Associate Professor Yeo Chai Kiat for supervision. Errors in the pipeline and in this write-up remain mine.

An AI assistant was used for drafting and for code. I checked the scores in this report against the stored predictions and the HTM-Align intervals.

---



## List of Figures

- Figure 3-1. From the video to scored JSON
- Figure 5-1. Four setups on ten videos
- Figure 5-2. The 30 videos: density, recall, and overlap
- Figure 5-3. Timeline for the Paniaram video
- Figure 5-4. Timeline where the counts are close and the locations are not
- Figure 5-5. Timeline with many predicted rows
- Figure A-1. Stored replay: words, phrases, and titles
- Figure A-2. The same intervals as a table
- Figure A-3. The player for the stored result
- Figure A-4. The expanded title list



## List of Tables

- Table 2-1. What each cited work scores
- Table 3-1. The four comparison setups
- Table 5-1. Four setups on ten videos
- Table 5-2. The committed list of 30 videos
- Table A-1. Each of the 30 videos

---



## 1. Introduction

The registered title is unsupervised action segmentation and scene understanding in instructional videos. In this report those words mean the following. The system proposes time intervals for an instructional video. It does not train on HTM-Align labels. The test sentences and their timestamps are not inputs. The grouping prompt does name the benchmark and asks for one alignable sentence of about 5–15 seconds per group, so the procedure is aware of the unit it will be scored on. Scene understanding, as a measured result, is not claimed. The scorer reads timestamps and ignores titles. A title is a label a person can read. It is not a visual-understanding score.

HowTo100M showed that narrated instructional video is large enough to learn a joint embedding of speech and picture [1]. HTM-Align, released with Temporal Alignment Networks, marks alignable sentences inside a subset of that collection and scores whether a predicted time falls inside the sentence’s window [2]. This project uses those sentences as ground truth and asks a different question: if a system proposes its own intervals from the video’s speech clocks, how often does a predicted start land inside a sentence, and how often does the best-matched interval overlap that sentence above 0.5.

The system does this in a fixed order. Word-level speech recognition writes a start and an end on every recognised word. A deterministic packer turns those words into phrases. A text-only call groups the phrases. A second call, which does see the video, writes a title while the timestamps stay fixed. A third call asks for a boundary edit. The times from before that call were not saved.

### 1.1 What this report scores

On the committed list of 30 HTM-Align videos, a speech-clock pipeline whose prompt asks for one alignable sentence of about 5–15 seconds per group, without training on the labels and without being given the test sentences, scores an unweighted start-in-interval rate of 0.654, an unweighted Hungarian IoU@0.5 of 0.537, and an unweighted pred/GT of 2.584. The 95% ranges beside the first two numbers are the seed-0 percentile spread of this fixed list, not a draw from all 80. Chapter 5 prints those ranges.

The times in that score include a later boundary edit. The prompt asks for a shift of at most three seconds. The code keeps the returned times whenever the count matches, and it does not clamp them. The times from before that call were not saved, so this report cannot separate the grouping step from the edit.

A second measurement, on ten videos, compares four ways of proposing the intervals. Seven of those ten are also in the list of 30. That comparison does not identify the cause of the 30-video mean.

### 1.2 What this report does not score

Titles are not scored. There is no visual scene-understanding metric. The full set of 80 HTM-Align videos was not scored. The system was not trained, so there is no held-out training split. A browser that replays one stored result is described in the appendix. It is not a result.

Published HTM-Align recall scores one predicted time for a given sentence [2]. The recall in this report is 1 when any predicted start falls inside the interval. Extra starts can only raise it. The two hit rules answer different questions. This report does not rank them.

---



## 2. Related work



### 2.1 Narrated instructional video

HowTo100M collects more than a hundred million narrated clips and learns a text–video embedding by treating narration and picture as a paired signal [1]. The practical consequence for this project is the source of the videos: instructional footage in which someone talks through a procedure. HTM-Align sits inside that collection. It is not a new recording for this report.

### 2.2 HTM-Align and a different hit rule

Temporal Alignment Networks align a long instructional video with the sentences of a how-to article [2]. HTM-Align is the benchmark released with that work. An alignable sentence has a start and an end. The published recall asks whether the single time predicted for that sentence falls inside the window.

This report uses the same sentences and a different hit rule. A prediction is a closed interval. Start-in-interval for a sentence is 1 when any predicted start falls inside it, counting a start that equals either endpoint. The Hungarian assignment maximises the sum of intersection-over-union values [4]. Each ground-truth interval is paired with at most one prediction, and each prediction is used at most once. A sentence with no match scores 0. IoU@0.5 counts a match only when that value is strictly above 0.5. The means below are unweighted across videos. A video with 5 sentences weighs the same as a video with 39.

The prompt that groups phrases tells the model to match one HTM-Align ground-truth step, a single procedural utterance of about 5–15 seconds. The labels for these videos were not shown. The unit the model was asked to emit was chosen because of the benchmark.

### 2.3 A different chapter benchmark

VidChapters-7M studies video chapters at a different scale and with a different annotation [6]. This report does not run that benchmark and does not place a chapter F1 beside the HTM-Align numbers.

### 2.4 Last year’s project

Last year’s project, under the same title, scored whether the number of generated rows matched a handwritten list [3]. A matching count can still have every timestamp wrong. This report scores start-in-interval and Hungarian IoU@0.5 on HTM-Align.

**Table 2-1. What each cited work scores.**


| Work                    | What is scored                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| HowTo100M [1]           | A text–video embedding from narrated clips. Not a segmentation score.                                                           |
| TAN / HTM-Align [2]     | One predicted time for a given alignable sentence.                                                                              |
| This report             | Any predicted start inside the sentence, and Hungarian IoU above 0.5, on 30 of those videos. The test sentences are not inputs. |
| Last year’s project [3] | Whether the row count matched a handwritten list.                                                                               |
| VidChapters-7M [6]      | Chapters on a different benchmark. Not run here.                                                                                |


---



## 3. Pipeline

Figure 3-1 is the scored path. Word clocks come first. Phrase packing is deterministic. Grouping is a text call. Titles are a video call that is told not to move the clocks. A last prompt asks for a boundary edit. The JSON that is scored still contains titles. The scorer ignores them.

![Pipeline from video through Whisper, phrases, Gemini titles, an unclamped refinement prompt, and JSON](fyp-submission/figures/3-1-pipeline.png)

**Figure 3-1.** The scored path. The refinement box states the prompt’s request and the fact that the code does not clamp the returned times.

### 3.1 Speech clocks

Faster Whisper writes a start and an end on each recognised word [5]. The implementation used for these clocks is the distil-large-v3 model. The saved prediction files do not record that model string, so the name is the configuration that produced the word files, not a field recovered from the scored JSON.

### 3.2 Phrase packing

A phrase ends when the current word ends in a full stop, a question mark, or an exclamation mark, when the phrase reaches 15 words, or when it has lasted 10 seconds. Commas do not split phrases on this setting. Silence is not a break at this step.

A phrase shorter than 3 seconds is then merged into the previous phrase when the combined span is under 15 seconds and the previous phrase does not already end a sentence. There is no gap limit on that merge. On the Paniaram video the break rules alone produce 36 phrases, and this merge brings the count to 34, which is the number in Figure A-1.

A following pass then joins neighbours. It fills a gap of at most 1.5 seconds by extending the earlier phrase’s end up to the next phrase’s start. It merges a phrase shorter than 2 seconds into the previous phrase when the gap is at most 0.8 seconds and the previous phrase does not already end a sentence. It can join a phrase whose previous word ends in a comma or a semicolon when the gap is at most 1 second and the combined span is at most 18 seconds.

If grouping is skipped or the grouping call fails, a deterministic merge joins phrases across a gap of at most 1.5 seconds when the previous phrase does not end a sentence and the combined span is under 18 seconds. A second join then merges two neighbouring pieces when both are shorter than 12 seconds, the gap is at most 3 seconds, and the combined span is under 30 seconds. Setup C is that whole path.

### 3.3 Grouping

The grouping call does not attach the video. It sends numbered phrases, each with its clock and its text, in batches of 80. Indices restart inside each batch, so a group cannot cross a batch boundary. The video name and the phrase list are filled in for that batch. The prompt is:

> You are grouping Whisper speech phrases into HTM-Align alignable sentences for "<video name>".
>
> ## Task
> Watch the transcript and partition the numbered phrases below into alignable spoken sentences.
> Each group should match one HTM-Align ground-truth step: a single procedural utterance (~5–15 seconds typical).
>
> ## Rules
> - Every phrase index from 0 to N−1 must appear in exactly one group.
> - Groups must list contiguous ascending indices (e.g. [2,3,4], not [2,4]).
> - Merge consecutive phrases that belong to one spoken sentence or single instructional step.
> - Start a new group on clear topic/action changes, long pauses, or new step transitions.
> - Do NOT group phrases separated by non-narrated gaps or unrelated actions.
>
> ## Phrases
> <one line per phrase: index, clock, text>
>
> ## Output
> Return ONLY valid JSON: { "groups": [[0,1],[2],...] }

The model sees the clocks in the text. It does not see the picture.

### 3.4 Titles

Labeling is a separate call. The video is attached. The segments, with their clocks and spoken text, are filled in for that batch. Labeling is sent in batches of 30 segments. The prompt is:

> You are labeling pre-segmented alignable sentences for HTM-Align step-localization evaluation.
>
> ## Task
> Watch the video "<video name>" and write a Title and Description for each segment below.
> Timestamps are FIXED from Whisper speech alignment — do NOT change, add, remove, or reorder segments.
> Each segment is one alignable spoken sentence (~5–15 seconds typical).
>
> ## Segments
> <one line per segment: index, clock, spoken text>
>
> ## Title rules
> - Paraphrase the spoken sentence in under 8 words (e.g. "Add garlic", "Heat olive oil").
> - Use an active verb when possible. Avoid generic titles like "Introduction".
>
> ## Description rules
> - One sentence summarizing the alignable spoken sentence and visible action in that time range.
>
> ## Output
> Return ONLY valid JSON with a "segments" array of exactly N objects.
> Each object must have "Title" and "Description" only (no Timestamps field).

Titles are paraphrases of the spoken sentence. They are not scored.

### 3.5 The boundary edit

After titles exist, a further call attaches the video. The current titles and clocks are filled in for that batch. The prompt is:

> You are refining segment boundary timestamps for the instructional video "<video name>".
>
> ## Task
> Watch the video and compare each segment's current timestamps to where the physical action ACTUALLY begins and ends visually. Adjust start and end times to better align with visible action transitions.
>
> ## Current Segments
> <one line per segment: index, clock, title>
>
> ## Rules
> - Adjust each segment's start/end by up to ±3 seconds to match where the action visually begins/ends.
> - Do NOT add, remove, or reorder segments. Return exactly N segments.
> - Keep the same Titles — only change Timestamps.
> - Use "M:SS-M:SS" format.
> - A segment should START when the action becomes visible (hand reaches for tool, body moves to position).
> - A segment should END when the action visually completes (tool is put down, object is in final position).
>
> ## Output
> Return ONLY valid JSON: { "segments": [{"Title": "...", "Timestamps": "M:SS-M:SS"}, ...] }
> Return exactly N objects in the same order.

In code, a batch is 30 intervals. If the model returns a different count, the original times for that batch are kept. If the count matches, the returned times are kept with no clamp. The times from before that call were not saved. The size of the edit on the 30 videos is unknown. This report does not describe the edit as a search limited to three seconds, because the code does not enforce that limit.

If the primary path throws, a fallback prompt can watch the video and propose intervals itself. That prompt says to optimise for HTM-Align scoring at alignable-sentence length, and that each line of the transcript hint must become exactly one segment. The saved files do not record which videos, if any, used that fallback. They also do not record the Gemini model name or the sampling temperature. The 30-video numbers and the ten-video comparison were not shown to have used the same model.

### 3.6 Four comparison setups

The 30-video result includes grouping, titles, and the boundary edit. The ten-video comparison stops before that edit and changes the proposer. Table 3-1 names the four setups. Setups A and B ask for a visual step of about 5–30 seconds. That is a different boundary request from the 5–15 second sentence in the grouping prompt. Setup C already receives titles. From video only to speech rules, the clocks, the duration request, and the grouper all change. From speech rules to Gemini grouping, both the grouper and the 5–15 second instruction change.

**Table 3-1. The four comparison setups.**


| Setup               | What proposes the intervals                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------- |
| A. Video only       | The picture. No transcript. Steps of about 5–30 seconds.                                      |
| B. Video plus words | The picture and the transcript text, without word clocks. Steps of about 5–30 seconds.        |
| C. Speech rules     | The phrase packer, the deterministic merge, and the second join of short pieces. Grouping is skipped. Titles are still written. |
| D. Gemini grouping  | The text-only grouping prompt, then titles. No boundary-edit call.                            |


---



## 4. How the numbers are computed



### 4.1 The list of 30

The scored list is 30 HTM-Align videos, identified in Table A-1. The list was assembled as a draw from the 80. The draw cannot be reconstructed, so this report does not call the list a verified random sample. The 95% ranges in Chapter 5 describe this fixed list. They are not a draw from all 80, and they are not a test against another paper.

The 30 videos contain 476 alignable sentences and 1,193 predicted intervals. Dividing those two totals gives 2.506. The number in the abstract is 2.584, the unweighted mean of the 30 per-video ratios. A short video weighs the same as a long one in that mean.

### 4.2 Start-in-interval, overlap, and density

For one video, start-in-interval is the fraction of ground-truth intervals that contain at least one predicted start. A start counts when it is greater than or equal to the ground-truth start and less than or equal to the ground-truth end. Adding a prediction cannot lower this fraction for that video: the old starts remain, and a new start can only cover a sentence that was previously missed.

Intersection-over-union for one pair of intervals is the length of the overlap divided by the length of the union. The Hungarian method assigns predictions to ground-truth intervals so that the sum of those values is maximised [4]. Each ground-truth interval is paired with at most one prediction, and each prediction is used at most once. An unmatched ground-truth interval scores 0. IoU@0.5 is the fraction of ground-truth intervals whose assigned value is strictly above 0.5. Mean IoU is the mean of the assigned values, with an unmatched interval as 0. Adding a prediction cannot lower the maximum sum, because the previous assignment remains available. That statement is about the sum. The fraction of matches above 0.5 can still change if the new assignment pairs different intervals.

A worked case: the ground-truth interval is 10–20 seconds and the prediction is 12–13. The start 12 falls inside 10–20, so start-in-interval is 1. The overlap is 1 second and the union is 10 seconds, so IoU is 0.1. Start-in-interval does not say that the intervals cover each other.

pred/GT for one video is the number of predictions divided by the number of ground-truth intervals. The reported 2.584 is the unweighted mean of those 30 ratios.

### 4.3 The ranges

Each range is the 2.5th and 97.5th percentiles of 10,000 resamples of the 30 video-level scores, drawn with replacement from a generator seeded at 0. It is the spread of the mean of this fixed list. Chapter 5 places a range beside start-in-interval and beside IoU@0.5, which are the two ranges named in the abstract, and one further range beside pred/GT.

### 4.4 The ten-video comparison

The four setups in Table 3-1 were each run once, on 4 October 2026, on the same ten videos. Seven of the ten are also in the committed 30. The comparison uses the same start-in-interval rate, the same Hungarian overlap, and the same unweighted means. It does not include the boundary edit. Because the ten are nested in this way, and because setups A and B ask for a different interval length, the bars do not explain the 30-video mean.

### 4.5 Reading one number as a percentage of sentences

The unweighted mean is not the fraction of the 476 sentences. A video with 5 sentences and a video with 39 sentences each contribute one score. “65.4% of sentences” is the wrong reading of 0.654. “More than half the interval” is the wrong reading of 0.537. IoU above 0.5 is a property of the matched pair. It is not a measurement of a click.

---



## 5. Results



### 5.1 Four setups on ten videos

Table 5-1 and Figure 5-1 are four different proposers on the same ten videos. Video only scores 0.221 start-in-interval and 0.784 pred/GT. Video plus words scores 0.232 and 0.946. Speech rules scores 0.479 and 2.407. Gemini grouping scores 0.632 and 3.754. IoU@0.5 is 0.181, 0.206, 0.247, and 0.371. In every row, start-in-interval is higher than IoU@0.5. The grouping setup has more predictions per sentence than the speech-rule setup. Both are above one prediction per sentence on this average. From video only to speech rules, the clocks, the duration request, and the grouper all change. From speech rules to Gemini grouping, both the grouper and the 5–15 second instruction change. The table shows that the scores differ. It does not explain Table 5-2.

**Table 5-1. Unweighted means on the ten videos.**


| Setup               | Start-in-interval | mIoU  | IoU@0.5 | pred/GT |
| ------------------- | ----- | ----- | ------------------------- | ------- |
| A. Video only       | 0.221 | 0.205 | 0.181                     | 0.784   |
| B. Video plus words | 0.232 | 0.221 | 0.206                     | 0.946   |
| C. Speech rules     | 0.479 | 0.327 | 0.247                     | 2.407   |
| D. Gemini grouping  | 0.632 | 0.436 | 0.371                     | 3.754   |


![Two panels: recall and IoU for four setups, and prediction density for the same four](fyp-submission/figures/5-1-ablation-bars.png)

**Figure 5-1.** Each setup on the same ten videos. The left panel is start-in-interval and IoU@0.5. The right panel is the unweighted mean of pred/GT.

### 5.2 The committed list of 30

The times in Table 5-2 include the boundary edit. The prompt asks for a shift of at most three seconds. The code keeps the returned times whenever the count matches, and it does not clamp them. The times from before that call were not saved, so this report cannot separate the grouping step from the edit. The three numbers in the abstract are the three cells in the point row. The ranges beside start-in-interval and IoU@0.5 are the ones named in the abstract. The range beside pred/GT is the same kind of spread for the third number.

**Table 5-2. Unweighted means on the 30 videos, with the seed-0 percentile spread of this list.**


|           | Start-in-interval | IoU@0.5 | pred/GT     |
| --------- | ----------- | ------------------------- | ----------- |
| Point     | 0.654       | 0.537                     | 2.584       |
| 95% range | 0.599–0.709 | 0.475–0.600               | 2.253–2.929 |


Three further unweighted means of per-video rates, without a range in this table: mean IoU is 0.500, the rate of assigned IoU above 0.1 is 0.878, and the rate of assigned IoU above 0.3 is 0.777. Table A-1 lists every video for start-in-interval, mean IoU, and IoU@0.5. It does not repeat the 0.1 and 0.3 thresholds.

The ranges on start-in-interval and IoU@0.5 are about a tenth wide. That is the spread of these 30 scores. It is not a statement about the other videos in the 80.

### 5.3 Density and the low scores

Figure 5-2 plots each video’s pred/GT against its start-in-interval rate. Colour is IoU@0.5. Start-in-interval does not stay high across the densities in this list. Table A-1 includes `-3dE8WTZ1eA`, with 11 ground-truth intervals and 9 predictions, start-in-interval 0.364 and IoU@0.5 0.182, and `--3t0-oT8Y0`, with 7 and 8, start-in-interval 0.286 and IoU@0.5 0.286. A high ratio is also not itself a high score. `--8UXbprtJo` has 13 ground-truth intervals and 60 predictions, start-in-interval 0.615 and IoU@0.5 0.462. `--SjTRJyp4w` has 39 and 103, start-in-interval 0.692 and IoU@0.5 0.538.

![Scatter of 30 videos, density on the x-axis, recall on the y-axis, colour showing overlap](fyp-submission/figures/5-2-scatter.png)

**Figure 5-2.** Each of the 30 videos. The horizontal position is that video’s pred/GT. The vertical position is its start-in-interval rate. Colour is IoU@0.5.

### 5.4 Three timelines

The Paniaram video, identifier `-0XlcSx1lNs`, is one row inside the 30. It has 17 ground-truth intervals and 25 predictions, start-in-interval 0.706, IoU@0.5 0.647, and pred/GT 1.47. Those are easier than the means in Table 5-2. Figure 5-3 is that video. A stretch with no recognised words runs from about 0:26 to 0:39, and the next title begins at 0:39. Across all 30 videos, 6 of the 476 alignable sentences contain no Whisper word. Those 6 sentences sit in 5 videos. A sentence with no recognised word cannot receive a start from this packer. On this list that is 6 sentences, not the usual case.

![Ground-truth and predicted intervals for the Paniaram video](fyp-submission/figures/5-3-timeline-paniaram.png)

**Figure 5-3.** Paniaram, one video inside the 30. Ground truth is the upper row. Predictions are the lower row.

Figure 5-4 is `--3t0-oT8Y0`: 7 ground-truth intervals, 8 predictions, start-in-interval 0.286, IoU@0.5 0.286. The counts are closer than the mean ratio, and many locations still miss. Figure 5-5 is `--8UXbprtJo`: 13 ground-truth intervals, 60 predictions, start-in-interval 0.615, IoU@0.5 0.462. The three figures are examples. The means are Table 5-2.

![Ground-truth and predicted intervals where the counts nearly match](fyp-submission/figures/5-4-timeline-count-ok.png)

**Figure 5-4.** `--3t0-oT8Y0`, inside the 30: 7 ground-truth intervals and 8 predictions. The counts are close, and many locations still miss.

![Ground-truth and predicted intervals with many predicted rows](fyp-submission/figures/5-5-timeline-flooded.png)

**Figure 5-5.** `--8UXbprtJo`, inside the 30: 13 ground-truth intervals and 60 predictions.

### 5.5 What the comparison does and does not show

On the ten videos the four proposers have different scores, and pred/GT differs with them: 0.784, 0.946, 2.407, and 3.754. The grouping row is 0.632 start-in-interval at pred/GT 3.754. Table 5-2 is 0.654 at pred/GT 2.584. Those are different video sets, and the boundary edit is in the 30-video run and not in the ten-video grouping run. Its effect was not measured. Seven of the ten videos are inside the 30, so the bars are not an independent sample. From video only to speech rules, the clocks, the duration request, and the grouper all change. From speech rules to Gemini grouping, both the grouper and the 5–15 second instruction change. The comparison does not name a single cause of Table 5-2.

### 5.6 Limits

The list is 30 videos, and the sampling draw was not recorded. The ranges describe that list. The Gemini model name, the temperature, and any use of the fallback prompt were not stored with the predictions. The boundary edit was not measured. Titles were not scored. The published HTM-Align hit rule was not computed on these predictions, so there is no same-task comparison with the number reported for Temporal Alignment Networks. An earlier ten-video run from August is not reported here. Its raw responses were not kept, and it is not an explanation of Table 5-2.

---



## 6. Conclusion

On the committed list of 30 HTM-Align videos, a speech-clock pipeline whose prompt asks for one alignable sentence of about 5–15 seconds per group, without training on the labels and without being given the test sentences, scores an unweighted start-in-interval rate of 0.654, an unweighted Hungarian IoU@0.5 of 0.537, and an unweighted pred/GT of 2.584. The 95% ranges beside the first two numbers are the seed-0 percentile spread of this fixed list, not a draw from all 80. Those ranges are 0.599–0.709 and 0.475–0.600.

Published HTM-Align recall scores one predicted time for a given sentence. The recall here is 1 when any predicted start falls inside the interval. The boundary edit asked for a shift of at most three seconds, the code does not clamp the returned times, and the times from before that call were not saved.

---



## References

[1] A. Miech, D. Zhukov, J.-B. Alayrac, M. Tapaswi, I. Laptev, and J. Sivic, “HowTo100M: Learning a text-video embedding by watching hundred million narrated video clips,” in *Proc. IEEE/CVF Int. Conf. Computer Vision (ICCV)*, 2019, pp. 2630–2640, doi: 10.1109/ICCV.2019.00272.

[2] T. Han, W. Xie, and A. Zisserman, “Temporal alignment networks for long-term video,” in *Proc. IEEE/CVF Conf. Computer Vision and Pattern Recognition (CVPR)*, 2022, pp. 2906–2916, doi: 10.1109/CVPR52688.2022.00292.

[3] A. W. K. Ming, “Unsupervised action segmentation and scene understanding in diverse instructional videos,” Final Year Project, Nanyang Technological University, 2025.

[4] H. W. Kuhn, “The Hungarian method for the assignment problem,” *Naval Research Logistics Quarterly*, vol. 2, nos. 1–2, pp. 83–97, 1955, doi: 10.1002/nav.3800020109.

[5] G. Klein *et al.*, “faster-whisper,” SYSTRAN, 2023. [Online]. Available: [https://github.com/SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper)

[6] A. Yang, A. Nagrani, I. Laptev, J. Sivic, and C. Schmid, “VidChapters-7M: Video chapters at scale,” in *Advances in Neural Information Processing Systems (NeurIPS), Datasets and Benchmarks*, 2023, arXiv:2309.13952.

---



# Appendix



## A.1 How the tables were obtained

Ground truth is the alignable-sentence intervals from HTM-Align, each with a start and an end in seconds. A prediction counts toward start-in-interval when its start is inside a ground-truth interval, including either endpoint. The Hungarian assignment maximises the sum of intersection-over-union values. Each ground-truth interval is paired with at most one prediction, and each prediction is used at most once. An unmatched ground-truth interval scores 0. IoU@0.5 counts a match only when that value is strictly above 0.5. Every mean in Chapter 5 is the unweighted mean of the per-video scores. The 30 identifiers are Table A-1. The four setups in Table 5-1 used the same scoring on ten videos. Regenerating the predictions would require a new model call, and the saved files do not record the model name, so a new call is not guaranteed to match Table 5-2.

## A.2 All 30 videos

Table A-1 lists every video, sorted by start-in-interval. pred/GT is that video’s own ratio. The mean of these ratios is 2.584. The mean of the start-in-interval column is 0.654. The mean of the IoU@0.5 column is 0.537, taken before the three-decimal rounding in the table.

**Table A-1. Each video in the committed list of 30.**


| Video         | GT  | Pred | pred/GT | Start-in-interval | mIoU  | IoU@0.5 |
| ------------- | --- | ---- | ------- | ----- | ----- | ------------------------- |
| `-6loIgno1KY` | 5   | 10   | 2.00    | 1.000 | 0.700 | 0.800                     |
| `-36-t-hNl2g` | 15  | 37   | 2.47    | 0.933 | 0.652 | 0.800                     |
| `--q1-AUFbgA` | 12  | 36   | 3.00    | 0.917 | 0.528 | 0.500                     |
| `-30DKi7neew` | 14  | 48   | 3.43    | 0.857 | 0.510 | 0.571                     |
| `-3vbOxEDktY` | 10  | 29   | 2.90    | 0.800 | 0.611 | 0.700                     |
| `-0XlcSx1lNs` | 17  | 25   | 1.47    | 0.706 | 0.552 | 0.647                     |
| `-3O60sQ1pBo` | 10  | 20   | 2.00    | 0.700 | 0.481 | 0.400                     |
| `-6v4vf7L29s` | 10  | 47   | 4.70    | 0.700 | 0.610 | 0.800                     |
| `-3gqm0u9Vs8` | 23  | 48   | 2.09    | 0.696 | 0.599 | 0.565                     |
| `-3CLB-BWm0Y` | 23  | 62   | 2.70    | 0.696 | 0.447 | 0.435                     |
| `--SjTRJyp4w` | 39  | 103  | 2.64    | 0.692 | 0.511 | 0.538                     |
| `--1tgx27xrM` | 13  | 44   | 3.38    | 0.692 | 0.393 | 0.385                     |
| `-7pbccqYlM4` | 18  | 41   | 2.28    | 0.667 | 0.631 | 0.833                     |
| `-3Pu0YGVf0A` | 15  | 24   | 1.60    | 0.667 | 0.436 | 0.467                     |
| `-0wyPw5ygcQ` | 6   | 26   | 4.33    | 0.667 | 0.547 | 0.833                     |
| `-6x_RXU3A7Q` | 15  | 44   | 2.93    | 0.667 | 0.490 | 0.400                     |
| `-2vbgoZc-RI` | 32  | 86   | 2.69    | 0.656 | 0.446 | 0.406                     |
| `-2yOi-T6NHY` | 14  | 46   | 3.29    | 0.643 | 0.611 | 0.643                     |
| `-0eTOyyuAO0` | 22  | 41   | 1.86    | 0.636 | 0.433 | 0.500                     |
| `-0lIPWuuTW8` | 11  | 33   | 3.00    | 0.636 | 0.536 | 0.545                     |
| `-7I7-9Amsqk` | 13  | 49   | 3.77    | 0.615 | 0.560 | 0.769                     |
| `--8UXbprtJo` | 13  | 60   | 4.62    | 0.615 | 0.537 | 0.462                     |
| `-0ZDQJ0vLW8` | 25  | 59   | 2.36    | 0.600 | 0.461 | 0.400                     |
| `-0ajgproIzk` | 11  | 22   | 2.00    | 0.545 | 0.504 | 0.545                     |
| `-7tdCgpvDsw` | 17  | 33   | 1.94    | 0.529 | 0.509 | 0.588                     |
| `-7wzfdRptbE` | 24  | 48   | 2.00    | 0.500 | 0.440 | 0.458                     |
| `-7B6rvCRhLc` | 8   | 21   | 2.62    | 0.500 | 0.391 | 0.375                     |
| `-7E8rwRa5cE` | 23  | 34   | 1.48    | 0.435 | 0.353 | 0.261                     |
| `-3dE8WTZ1eA` | 11  | 9    | 0.82    | 0.364 | 0.254 | 0.182                     |
| `--3t0-oT8Y0` | 7   | 8    | 1.14    | 0.286 | 0.257 | 0.286                     |




## A.3 Optional viewer

A browser page can replay the stored result for the Paniaram video. It does not call the model again. A separate upload page uses a different prompt, about 15–45 seconds, and is not Table 5-2. Click-to-seek is implemented in the page. It was not measured, so it is not a result.

![Collapsed cards for word clocks, phrases, and titles](fyp-submission/figures/4-3-pipeline-stages.png)

**Figure A-1.** The stored replay for the Paniaram video: 282 words, 34 phrases, 25 titled intervals.

![Chapter table with title, timestamps, description, and transcription](fyp-submission/figures/4-1-chapter-table.png)

**Figure A-2.** The same 25 intervals as a table. The scorer reads the timestamp column and ignores the other three.

![Player on the title card](fyp-submission/figures/4-4-player.png)

**Figure A-3.** The player for the same stored result.

![Expanded list of Gemini titles](fyp-submission/figures/4-5-gemini-titles.png)

**Figure A-4.** The 25 titles. Expanding the card shows titles and timestamps only.
