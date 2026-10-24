# Technical References

Checked October 22, 2026. These primary sources inform candidate choices, not Tiny Robot test results. Pin actual tool/runtime/model revisions during feasibility and recheck documentation for those revisions. No claim is made that these candidate models are the newest or best available.

| Source | What it supports | What it does not establish |
| --- | --- | --- |
| [Tauri v2: embedding external binaries](https://v2.tauri.app/develop/sidecar/) | Sidecar packaging uses platform-specific executable identities and scoped execution permissions | Our installer, child-process cleanup, memory use or cross-platform compatibility |
| [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) and [distribution](https://v2.tauri.app/distribute/) (checked October 23) | Platform-specific desktop dependencies and packaging paths | That Windows tests qualify Linux/macOS or that a VM represents physical-device performance |
| [PixiJS v8: scene graph](https://pixijs.com/8.x/guides/concepts/scene-graph) | Containers, transforms and display ordering are available for a small 2D scene | Direction A fidelity or frame rate on target hardware |
| [llama.cpp server documentation](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) | Local inference serving, structured response options and server configuration | Semantic correctness, safe deployment defaults or Tiny Robot cancellation behavior |
| [Qwen local llama.cpp guide](https://qwen.readthedocs.io/en/latest/run_locally/llama.cpp.html) | A documented Qwen GGUF/local-runtime integration route | Compatibility of a particular quantized artifact and pinned runtime build |
| [Qwen quickstart](https://qwen.readthedocs.io/en/stable/getting_started/quickstart.html) | Qwen3 chat formatting and non-thinking configuration | That our runtime actually applies the intended settings |
| [Qwen3-1.7B model card](https://huggingface.co/Qwen/Qwen3-1.7B) | Candidate identity and Apache-2.0 license metadata | Tested Light performance or third-party quantizer provenance |
| [Qwen3-4B model card](https://huggingface.co/Qwen/Qwen3-4B) | Candidate identity and Apache-2.0 license metadata | Tested Balanced performance or artifact integrity |
| [Qwen3-8B model card](https://huggingface.co/Qwen/Qwen3-8B) | Candidate identity and Apache-2.0 license metadata | Better gameplay outcomes or a Larger hardware support claim |

The architecture, lesson design, hardware hypotheses, effort estimates and acceptance thresholds in this package are project recommendations. They are not quoted vendor guarantees or project-effort caps. Exact artifact licensing and redistribution obligations must be checked against the selected version's files before release.
