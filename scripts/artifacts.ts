// Developer copies of the two catalog models and their Windows runtimes,
// pinned by immutable URL, byte length and SHA-256.
// Only Windows x64 runtimes are pinned; other targets remain unpinned.

export type Artifact = Readonly<{
  id: string; kind: "runtime" | "model"; url: string; bytes: number; sha256: string;
  path: string; source: string; license: string;
}>;

export const RUNTIME_BUILD = "b11669";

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
    id: "qwen3-4b-q4_k_m", kind: "model",
    url: "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf",
    bytes: 2497280256, sha256: "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5",
    path: "models/Qwen3-4B-Q4_K_M.gguf", source: "Qwen/Qwen3-4B-GGUF revision bc640142c66e1fdd12af0bd68f40445458f3869b",
    license: "Apache-2.0",
  },
  {
    id: "gemma-4-e4b-it-qat-q4_0", kind: "model",
    url: "https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf/resolve/4b4a2c1d584be7264f87aac328a1bc739ce81b6c/gemma-4-E4B_q4_0-it.gguf",
    bytes: 5154941280, sha256: "676c35070db6dbe52f93e9c864ee0fba4eddea94b9c875d9cb10daff453fbaee",
    path: "models/gemma-4-E4B_q4_0-it.gguf", source: "google/gemma-4-E4B-it-qat-q4_0-gguf revision 4b4a2c1d584be7264f87aac328a1bc739ce81b6c",
    license: "Apache-2.0",
  },
];
