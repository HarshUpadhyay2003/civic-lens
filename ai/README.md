# CivicLens Clean AI Subsystem

This directory contains the AI pipeline components for CivicLens Clean.

## Directory Structure

- `models/`: Model definitions and local weight references.
- `inference/`: Provider interfaces (`VisionProvider` abstraction).
- `preprocessing/`: Image validation, scaling, EXIF geolocation extraction.
- `evaluation/`: Accuracy, precision/recall, and uncertainty metrics.
- `datasets/`: Dataset annotations and data split references.

## Note

Heavy AI dependencies (PyTorch, OpenCV, Transformers) are omitted during the initial V0 setup phase and will be added during V0 AI development.
