# Spatial Intelligence & Incident Consolidation Architecture

## Overview

CivicLens Clean operates in dense urban environments where multiple reports of garbage may be filed near each other. Location accuracy and spatial intelligence are foundational to preventing duplicate confusion without incorrectly merging separate physical incidents.

---

## 1. Core Spatial Principles

1. **Distance $\neq$ Identity**: Geolocation distance is a candidate matching signal, NOT proof of incident identity.
2. **Never Fabricate Accuracy**: Store and display the actual device-reported accuracy (`gps_accuracy_meters`). If accuracy is $\pm 27\text{m}$, store and display $\pm 27\text{m}$.
3. **Report $\neq$ Incident**:
   ```text
   Citizen -> Evidence -> Report -> Spatial/Evidence Matching -> Physical Incident (1:N Reports)
   ```

---

## 2. Location Acquisition Strategy (V0.2 Pipeline)

```text
User enters capture flow
        │
Request device location (navigator.geolocation)
        │
Receive GPS reading + accuracy radius
        │
Check accuracy threshold (Target: ≤10m)
    ├── Yes: Accept reading immediately
    └── No:  Briefly wait for additional stable reading (Timeout: 5s)
        │
Select best available reading & store reported accuracy
```

---

## 3. Spatial Matching Zones (Initial Calibration Thresholds)

These zones represent starting points for candidate identification and will be calibrated using pilot ground-truth data:

| Zone | Distance Range | Strategy | Primary Treatment |
|---|---|---|---|
| **Zone A (Very Close)** | 0 – 15m | Strong candidate candidate match | Evaluate category + timing + context before grouping |
| **Zone B (Nearby)** | 15 – 40m | Potential candidate relationship | Multi-signal evaluation required |
| **Zone C (Broadly Nearby)** | 40 – 100m+ | Default: Separate physical incidents | Requires high multi-signal evidence to associate |

---

## 4. Multi-Signal Candidate Matching Architecture

Incident consolidation evaluates multiple spatial and temporal signals rather than a simple distance cutoff:

```text
New Report
    │
    ▼
PostGIS Spatial Radius Query (ST_DWithin)
    │
    ▼
For each candidate incident within 100m:
    ├── 1. Distance & Combined GPS Uncertainty (Overlap score)
    ├── 2. Category Compatibility (Same category vs distinct)
    ├── 3. Temporal Proximity (Time delta in hours/days)
    ├── 4. Spatial Context (Same street segment / bin location)
    └── 5. Visual Evidence Similarity (V1 CLIP/SigLIP embeddings)
    │
    ▼
Multi-Signal Candidate Match Score
    │
    ├── Score >= Threshold: Candidate Match (Groups into Incident)
    └── Score < Threshold:  New Physical Incident Record
```

---

## 5. Administrative Geography & Hierarchy

Administrative structure is defined flexibly via `AdministrativeArea` to accommodate different municipal organizational structures:

```text
City / ULB
   │
   └── Ward
         │
         └── Block / Locality / Area
               │
               └── Physical Incident
                     │
                     └── Supporting Reports (1:N)
```

### Server-Side Administrative Assignment
Client devices send `latitude`, `longitude`, and `accuracy`. The backend PostGIS layer performs spatial polygon lookup (`ST_Contains`) to assign the authoritative `ward_id` and `block_id`. The client is **never trusted** to assign administrative boundaries.

---

## 6. False Merge vs. False Split Evaluation Framework

System evaluation tracks two distinct failure modes:

- **False Merge (Over-consolidation)**: Two separate physical garbage locations incorrectly merged into 1 incident. (High operational risk: causes missed cleanups).
- **False Split (Under-consolidation)**: Multiple citizen reports of the same physical garbage site created as separate incidents. (Causes duplicate sanitation dispatch).

Target Evaluation Metrics:
$$\text{Precision} = \frac{\text{True Merges}}{\text{True Merges} + \text{False Merges}}$$
$$\text{Recall} = \frac{\text{True Merges}}{\text{True Merges} + \text{False Splits}}$$
