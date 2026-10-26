use serde::Serialize;

// Bundled model catalog. One entry for P3 (Alex, October 24); multipliers are
// placeholders until frozen qualification sets catalog values. Entries are
// pinned by immutable URL, byte length and SHA-256; nothing else is fetched.

pub const RUNTIME_BUILD: &str = "b11669";

#[derive(Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub temperature: f64,
    pub top_p: f64,
    pub top_k: u32,
    pub min_p: f64,
    pub context_tokens: u32,
    pub max_output_tokens: u32,
    pub thinking: bool,
    pub decoding: &'static str,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Model {
    pub id: &'static str,
    pub name: &'static str,
    pub tier: &'static str,
    pub url: &'static str,
    pub bytes: u64,
    pub sha256: &'static str,
    pub file: &'static str,
    pub source: &'static str,
    pub license: &'static str,
    pub license_url: &'static str,
    pub multiplier: f64,
    pub note: &'static str,
    pub settings: Settings,
}

pub const CATALOG: &[Model] = &[Model {
    id: "gemma-4-e4b-it-qat-q4_0",
    name: "Gemma 4 E4B",
    tier: "Balanced",
    url: "https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf/resolve/4b4a2c1d584be7264f87aac328a1bc739ce81b6c/gemma-4-E4B_q4_0-it.gguf",
    bytes: 5_154_941_280,
    sha256: "676c35070db6dbe52f93e9c864ee0fba4eddea94b9c875d9cb10daff453fbaee",
    file: "gemma-4-E4B_q4_0-it.gguf",
    source: "google/gemma-4-E4B-it-qat-q4_0-gguf revision 4b4a2c1d584be7264f87aac328a1bc739ce81b6c",
    license: "Apache-2.0",
    license_url: "https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf",
    multiplier: 1.0,
    note: "Development measurement on one desktop: replies took about 1 s with a graphics card and about 6 s on the processor alone.",
    settings: Settings { temperature: 1.0, top_p: 0.95, top_k: 64, min_p: 0.05,
        context_tokens: 4096, max_output_tokens: 768, thinking: false, decoding: "compact/1" },
}, Model {
    id: "qwen3-4b-q4_k_m",
    name: "Qwen3 4B",
    tier: "Comparison candidate",
    url: "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf",
    bytes: 2_497_280_256,
    sha256: "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5",
    file: "Qwen3-4B-Q4_K_M.gguf",
    source: "Qwen/Qwen3-4B-GGUF revision bc640142c66e1fdd12af0bd68f40445458f3869b",
    license: "Apache-2.0",
    license_url: "https://huggingface.co/Qwen/Qwen3-4B-GGUF",
    multiplier: 1.0,
    note: "Private comparison candidate. Earlier development runs completed explicit tasks but did not ask useful questions. Not qualified for Light hardware. Score multiplier is provisional.",
    settings: Settings { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0.0,
        context_tokens: 4096, max_output_tokens: 768, thinking: false, decoding: "compact/1" },
}];

pub fn find(id: &str) -> Option<&'static Model> {
    CATALOG.iter().find(|m| m.id == id)
}
