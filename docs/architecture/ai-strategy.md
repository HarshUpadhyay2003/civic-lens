# AI Architecture & Routing Strategy

## Overview

CivicLens Clean uses a tiered, cost-conscious AI vision pipeline to classify cleanliness evidence, assess severity, and handle uncertainty.

## Tiered Pipeline Strategy

```text
+-------------------------------------------------------------+
| Tier 0: Deterministic & Rule-based Validation               |
| (EXIF checks, file integrity, basic image dimensions)        |
+-------------------------------------------------------------+
                              |
                              v
+-------------------------------------------------------------+
| Tier 1: Lightweight Vision Model                            |
| (Fast classification: Garbage vs Non-garbage, bounding box) |
+-------------------------------------------------------------+
                              |
                     (Low confidence / edge cases)
                              v
+-------------------------------------------------------------+
| Tier 2: Small VLM / Multimodal Model                        |
| (Selective escalation for complex / ambiguous scenes)       |
+-------------------------------------------------------------+
                              |
                     (High uncertainty)
                              v
+-------------------------------------------------------------+
| Tier 3: Human Verification / Review Flag                    |
| (Authority operator / community validator confirmation)    |
+-------------------------------------------------------------+
```

## Abstraction Design

Inference components consume a unified `VisionProvider` interface:

```python
class VisionProvider(Protocol):
    async def analyze_image(self, image_bytes: bytes) -> AnalysisResult:
        ...
```

Concrete implementations:
- `LocalVisionProvider` (ONNX / PyTorch local inference)
- `OnDeviceVisionProvider` (Client-side TensorFlow.js / WebGL vision baseline)
- `RemoteVisionProvider` (Remote cloud endpoint)
- `VLMFallbackProvider` (Selective escalation for uncertain classifications)

## Key Rule

The system MUST NOT send every user photograph to an expensive remote multimodal API. Low-cost deterministic and lightweight vision models filter standard reports first.
