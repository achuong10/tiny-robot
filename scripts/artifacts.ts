// P1 development artifacts, pinned by immutable URL, byte length and SHA-256.
// Candidates for the inference proof only; this is not a release catalog.
// Only Windows x64 runtimes are pinned; other targets remain unpinned.

export type Artifact = Readonly<{
  id: string; kind: "runtime" | "model"; url: string; bytes: number; sha256: string;
  path: string; source: string; license: string;
}>;

export const RUNTIME_BUILD = "b11669"; // llama.cpp stable v0.7.0 points to this build

export const artifacts: readonly Artifact[] = [
  {
    id: "llama-win-cpu-x64", kind: "runtime",
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b11669/llama-b11669-bin-win-cpu-x64.zip",
    bytes: 19537886, sha256: "37b3efcf962847ca869745fd4ccf7f5e7e8dacfeff9fa3523b4ca8cdc66d632b",
    path: ".tools/llama/b11669-win-cpu-x64", source: "ggml-org/llama.cpp release b11669 (v0.7.0), commit 620d2225cc436ab0b001e3200e590e3b286ef9ab",
    license: "MIT",
  },
  {
    id: "llama-win-vulkan-x64", kind: "runtime",
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b11669/llama-b11669-bin-win-vulkan-x64.zip",
    bytes: 32182350, sha256: "2c07574e7bde71321cb785282b20cc821e951132149eeceeea32ddebdbf0598e",
    path: ".tools/llama/b11669-win-vulkan-x64", source: "ggml-org/llama.cpp release b11669 (v0.7.0), commit 620d2225cc436ab0b001e3200e590e3b286ef9ab",
    license: "MIT",
  },
  {
    id: "qwen3-1.7b-q8_0", kind: "model",
    url: "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf",
    bytes: 1834426016, sha256: "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a",
    path: "models/Qwen3-1.7B-Q8_0.gguf", source: "Qwen/Qwen3-1.7B-GGUF revision 90862c4b9d2787eaed51d12237eafdfe7c5f6077",
    license: "Apache-2.0",
  },
  {
    id: "qwen3-4b-q4_k_m", kind: "model",
    url: "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf",
    bytes: 2497280256, sha256: "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5",
    path: "models/Qwen3-4B-Q4_K_M.gguf", source: "Qwen/Qwen3-4B-GGUF revision bc640142c66e1fdd12af0bd68f40445458f3869b",
    license: "Apache-2.0",
  },
  // Second candidate round, publisher-owned GGUFs only (approved October 24).
  {
    id: "gemma-4-e2b-it-qat-q4_0", kind: "model",
    url: "https://huggingface.co/google/gemma-4-E2B-it-qat-q4_0-gguf/resolve/675cff42a74c774d6cb76f76d8eacb49b48c9b93/gemma-4-E2B_q4_0-it.gguf",
    bytes: 3349516256, sha256: "fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634",
    path: "models/gemma-4-E2B_q4_0-it.gguf", source: "google/gemma-4-E2B-it-qat-q4_0-gguf revision 675cff42a74c774d6cb76f76d8eacb49b48c9b93",
    license: "Apache-2.0",
  },
  {
    id: "gemma-4-e4b-it-qat-q4_0", kind: "model",
    url: "https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf/resolve/4b4a2c1d584be7264f87aac328a1bc739ce81b6c/gemma-4-E4B_q4_0-it.gguf",
    bytes: 5154941280, sha256: "676c35070db6dbe52f93e9c864ee0fba4eddea94b9c875d9cb10daff453fbaee",
    path: "models/gemma-4-E4B_q4_0-it.gguf", source: "google/gemma-4-E4B-it-qat-q4_0-gguf revision 4b4a2c1d584be7264f87aac328a1bc739ce81b6c",
    license: "Apache-2.0",
  },
  {
    id: "granite-4.2-3b-q4_k_m", kind: "model",
    url: "https://huggingface.co/ibm-granite/granite-4.2-3b-GGUF/resolve/c40945d71cd90f249a56985e8155551a9188dc30/granite-4.2-3b-Q4_K_M.gguf",
    bytes: 2244011552, sha256: "e0406663965846ae22a403456eb826ccce5f450840491f71952f18a7cb78e7d5",
    path: "models/granite-4.2-3b-Q4_K_M.gguf", source: "ibm-granite/granite-4.2-3b-GGUF revision c40945d71cd90f249a56985e8155551a9188dc30",
    license: "Apache-2.0",
  },
  {
    id: "ministral-3-3b-instruct-q4_k_m", kind: "model",
    url: "https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512-GGUF/resolve/eb599d408350ea2bb60452cb86be7c7b2fc28227/Ministral-3-3B-Instruct-2512-Q4_K_M.gguf",
    bytes: 2147023008, sha256: "9ed150d4367e68df0ac8e1540f6ddc65b42d0ee26378329d1ecbca60f93fc5f8",
    path: "models/Ministral-3-3B-Instruct-2512-Q4_K_M.gguf", source: "mistralai/Ministral-3-3B-Instruct-2512-GGUF revision eb599d408350ea2bb60452cb86be7c7b2fc28227",
    license: "Apache-2.0",
  },
];
