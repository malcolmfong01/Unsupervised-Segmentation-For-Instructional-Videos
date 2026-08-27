#!/usr/bin/env python3
"""Cluster video frames with ResNet50 features and optional BLIP captions."""

import argparse
import os
import shutil
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from torchvision import models, transforms
from transformers import BlipForConditionalGeneration, BlipProcessor


def load_frames(frames_dir: str) -> tuple[list, list[str]]:
    frame_files = sorted(
        f for f in os.listdir(frames_dir) if f.lower().endswith((".jpg", ".jpeg", ".png"))
    )
    frames = []
    for frame_file in frame_files:
        frame = cv2.imread(os.path.join(frames_dir, frame_file))
        if frame is not None:
            frames.append(frame)
    return frames, frame_files


def extract_features(frames: list, temporal_weight: float = 0.1) -> np.ndarray:
    resnet = models.resnet50(weights=models.ResNet50_Weights.IMAGENET1K_V1)
    resnet.eval()
    transform = transforms.Compose(
        [
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(
                mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]
            ),
        ]
    )

    cnn_features = []
    for frame in frames:
        frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        frame_pil = transforms.ToPILImage()(frame_rgb)
        input_tensor = transform(frame_pil).unsqueeze(0)
        with torch.no_grad():
            feature = resnet(input_tensor).flatten().numpy()
        cnn_features.append(feature)

    cnn_features = np.array(cnn_features)
    time_indices = np.arange(len(cnn_features)).reshape(-1, 1)
    return np.hstack((cnn_features, temporal_weight * time_indices))


def cluster_features(features: np.ndarray, max_clusters: int = 10) -> tuple[int, np.ndarray]:
    silhouette_scores = []
    for k in range(2, max_clusters + 1):
        kmeans = KMeans(n_clusters=k, random_state=42, n_init=10)
        labels = kmeans.fit_predict(features)
        silhouette_scores.append(silhouette_score(features, labels))
    optimal_k = int(np.argmax(silhouette_scores)) + 2
    kmeans = KMeans(n_clusters=optimal_k, random_state=42, n_init=10)
    labels = kmeans.fit_predict(features)
    return optimal_k, labels


def save_clusters(
    frames_dir: str,
    frame_files: list[str],
    labels: np.ndarray,
    output_dir: str,
    caption: bool,
) -> None:
    out = Path(output_dir)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    processor = None
    model = None
    if caption:
        processor = BlipProcessor.from_pretrained(
            "Salesforce/blip-image-captioning-base"
        )
        model = BlipForConditionalGeneration.from_pretrained(
            "Salesforce/blip-image-captioning-base"
        )

    for cluster_id in np.unique(labels):
        cluster_dir = out / f"cluster_{cluster_id}"
        cluster_dir.mkdir(parents=True, exist_ok=True)
        indices = np.where(labels == cluster_id)[0]
        rep_idx = indices[len(indices) // 2]
        rep_file = frame_files[rep_idx]
        shutil.copy(
            os.path.join(frames_dir, rep_file),
            cluster_dir / f"representative_{rep_file}",
        )
        if caption and processor and model:
            image = Image.open(cluster_dir / f"representative_{rep_file}").convert("RGB")
            inputs = processor(image, return_tensors="pt")
            out_ids = model.generate(**inputs, max_length=50)
            caption_text = processor.decode(out_ids[0], skip_special_tokens=True)
            (cluster_dir / "caption.txt").write_text(caption_text, encoding="utf-8")
            print(f"Cluster {cluster_id}: {caption_text}")


def main() -> None:
    parser = argparse.ArgumentParser(description="ResNet50 + KMeans frame clustering")
    parser.add_argument(
        "frames_dir", help="Directory containing extracted frame images"
    )
    parser.add_argument(
        "-o", "--output", default="clusters", help="Output directory for clusters"
    )
    parser.add_argument(
        "--max-clusters", type=int, default=10, help="Max K for silhouette sweep"
    )
    parser.add_argument(
        "--temporal-weight", type=float, default=0.1, help="Temporal feature weight"
    )
    parser.add_argument(
        "--caption", action="store_true", help="Generate BLIP captions per cluster"
    )
    args = parser.parse_args()

    frames, frame_files = load_frames(args.frames_dir)
    if not frames:
        raise SystemExit(f"No frames found in {args.frames_dir}")

    features = extract_features(frames, args.temporal_weight)
    optimal_k, labels = cluster_features(features, args.max_clusters)
    print(f"Optimal clusters: {optimal_k}")
    save_clusters(args.frames_dir, frame_files, labels, args.output, args.caption)


if __name__ == "__main__":
    main()
