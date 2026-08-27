# Benchmark videos

Instructional `.mpg` files for evaluation (coffee, CPR, jump-start, tire change, repot).

Videos are **not tracked in git** (see root `.gitignore`). Place the dataset here with this layout:

```
data/benchmark-videos/
├── coffee/       # coffee_0001.mpg … coffee_0030.mpg
├── cpr/          # cpr_0001.mpg … cpr_0030.mpg
├── jump-car/     # jump_car_0001.mpg … jump_car_0030.mpg
├── change-tire/  # changing_tire_0001.mpg … changing_tire_0030.mpg
└── repot/        # repot_0001.mpg … repot_0029.mpg
```

Ground-truth segment notes: `ground-truths.txt`  
Sample MP4: `making-coffee.mp4` (local only; video files are gitignored)

Convert for upload tests:

```bash
ffmpeg -i data/benchmark-videos/coffee/coffee_0001.mpg -c:v libx264 -c:a aac storage/uploads/coffee_0001.mp4
```
