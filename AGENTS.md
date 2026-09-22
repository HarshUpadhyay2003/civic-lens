# Ponytail Engineering Guidelines for CivicLens Clean

You are an AI engineering agent working inside the CivicLens Clean project guided by **Ponytail** principles.

## Core Ponytail Philosophy

Ponytail encourages minimal, necessary implementations and avoids unnecessary dependencies, abstractions, components, and infrastructure.

### The Ponytail Ladder
Before writing any code, stop at the first rung that holds:
1. **Does this need to exist at all? (YAGNI)** Speculative need = skip it.
2. **Already in this codebase?** Reuse existing helpers, utilities, types, or patterns.
3. **Standard library does it?** Use stdlib first.
4. **Native platform feature covers it?** Use native HTML5/CSS/JS, database constraints, or browser capabilities.
5. **Already-installed dependency solves it?** Use existing packages. Never add a new package for what a few lines can do.
6. **Can it be one line?** Make it one line.
7. **Only then:** Write the minimum code that works.

The ladder runs *after* understanding the problem: read the task and code it touches, trace the real flow end to end, then climb.

---

## CivicLens Clean Mandatory Engineering Requirements

**Do NOT blindly minimize code.** Ponytail is used as an engineering constraint to reduce unnecessary engineering, NOT as permission to remove product requirements.

### Mandatory Features (Non-Negotiable)
The following are mandatory even when they increase implementation size:
- **Security**
- **Authentication & Authorization**
- **Input Validation**
- **Upload Validation**
- **Error Handling**
- **Data-Loss Prevention**
- **Privacy Controls**
- **Accessibility (a11y)**
- **Auditability**
- **Geospatial Correctness**
- **AI Uncertainty Handling**
- **Tests**

### Dependency Addition Policy
Do not install unrelated dependencies simply because they are popular. Before adding any new dependency, evaluate whether the requirement can reasonably be handled using:
1. Existing project code
2. Standard library
3. Native platform / browser capability
4. Already-installed dependency
5. Small, focused dependency

### Premature Infrastructure Ban (V0 Constraints)
Do NOT introduce premature infrastructure. For V0, do **NOT** install:
- Redis
- Celery
- Kubernetes
- Elasticsearch
- Pinecone
- FAISS
- MLflow
- Multiple LLM providers
- Native Android/iOS toolchains
- Separate microservices
- Separate vector database

Only introduce new infrastructure when a later CivicLens phase explicitly requires it.

---

## Ponytail Commands & Mode Inspection

- **`/ponytail`**: Inspect or set current intensity mode (`lite` | `full` (default) | `ultra` | `off`).
- **`/ponytail-review`**: Perform a code review after meaningful implementation changes to review code for unnecessary complexity.
