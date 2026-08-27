#!/usr/bin/env python3
"""Generate a BLIP caption for a single image."""

import argparse

from PIL import Image
from transformers import BlipForConditionalGeneration, BlipProcessor


def caption_image(image_path: str, model_name: str = "Salesforce/blip-image-captioning-base") -> str:
    processor = BlipProcessor.from_pretrained(model_name)
    model = BlipForConditionalGeneration.from_pretrained(model_name)
    image = Image.open(image_path).convert("RGB")
    inputs = processor(image, return_tensors="pt")
    out = model.generate(**inputs, max_length=50)
    return processor.decode(out[0], skip_special_tokens=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="BLIP image captioning")
    parser.add_argument("image", help="Path to input image")
    parser.add_argument(
        "--model",
        default="Salesforce/blip-image-captioning-base",
        help="Hugging Face model id",
    )
    args = parser.parse_args()
    text = caption_image(args.image, args.model)
    print(text)


if __name__ == "__main__":
    main()
