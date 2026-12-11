use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::status::ProviderStatus;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct ProviderOverview {
    pub id: String,
    pub kind: String,
    pub state: String,
    pub detail: String,
    #[serde(default = "enabled")]
    pub auto: bool,
    pub url: Option<String>,
    #[serde(default, rename = "accountLabel")]
    pub account_label: Option<String>,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub custom: bool,
}

fn enabled() -> bool {
    true
}

const CACHE_FILE: &str = "providers.json";

pub fn load_cached(root: &Path) -> Vec<ProviderOverview> {
    std::fs::read_to_string(root.join(CACHE_FILE)).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default()
}

pub fn save_cached(root: &Path, rows: &[ProviderOverview]) {
    if let Ok(text) = serde_json::to_string(rows) {
        let _ = std::fs::write(root.join(CACHE_FILE), text);
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Activity {
    Active,
    Degraded,
    Inactive,
    Unknown,
    NotConnected,
}

impl Activity {
    pub fn label(self) -> &'static str {
        match self {
            Activity::Active => "Active",
            Activity::Degraded => "Degraded",
            Activity::Inactive => "Inactive",
            Activity::Unknown => "Not checked",
            Activity::NotConnected => "Not connected",
        }
    }
}

pub fn activity(overview: &ProviderOverview, live: Option<&ProviderStatus>) -> Activity {
    if overview.kind == "api-key" && overview.state == "not-connected" {
        return Activity::NotConnected;
    }
    if live.is_some_and(|live| !live.available) {
        return Activity::Inactive;
    }
    match overview.state.as_str() {
        "connected" => Activity::Active,
        "degraded" => Activity::Degraded,
        "not-connected" => Activity::Inactive,
        _ => Activity::Unknown,
    }
}

pub fn detail(overview: &ProviderOverview, live: Option<&ProviderStatus>) -> String {
    match live {
        Some(ProviderStatus { available: false, reason: Some(reason), .. }) => reason.clone(),
        _ => overview.detail.clone(),
    }
}

pub fn needs_sign_in(overview: &ProviderOverview, live: Option<&ProviderStatus>) -> bool {
    overview.kind == "account" && overview.auto && activity(overview, live) == Activity::Inactive
}

pub fn display_name(id: &str) -> &str {
    match id {
        "qwen" => "Qwen",
        "deepseek" => "DeepSeek Chat",
        "nvidia" => "NVIDIA",
        "openrouter" => "OpenRouter",
        "groq" => "Groq",
        "gemini" => "Google Gemini",
        "cerebras" => "Cerebras",
        "mistral" => "Mistral",
        "sambanova" => "SambaNova",
        "github-models" => "GitHub Models",
        "huggingface" => "Hugging Face",
        "bigmodel" => "Zhipu BigModel",
        "cohere" => "Cohere",
        "aion" => "Aion Labs",
        "ovhcloud" => "OVHcloud AI",
        "llm7" => "LLM7.io",
        "zai" => "Z.AI",
        "ollama-cloud" => "Ollama Cloud",
        "opencode-zen" => "OpenCode Zen",
        "kilo" => "Kilo Gateway",
        "cloudflare" => "Cloudflare Workers AI",
        "xkiro" => "xKiro",
        other => other,
    }
}

pub fn token_location(id: &str) -> &str {
    match id {
        "deepseek" => "Local Storage > https://chat.deepseek.com and copy \"userToken\"",
        _ => "Local Storage of the chat site and copy its sign-in token",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(id: &str, kind: &str, state: &str) -> ProviderOverview {
        ProviderOverview { id: id.into(), kind: kind.into(), state: state.into(), detail: "d".into(), auto: true, url: None, account_label: None, label: None, custom: false }
    }

    #[test]
    fn remembers_the_last_provider_list_for_the_next_launch() {
        let dir = std::env::temp_dir().join(format!("switchyard-overview-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert!(load_cached(&dir).is_empty());
        let rows = vec![row("deepseek", "account", "ready"), row("nvidia", "api-key", "ready")];
        save_cached(&dir, &rows);
        assert_eq!(load_cached(&dir), rows);
        std::fs::write(dir.join(CACHE_FILE), "not json").unwrap();
        assert!(load_cached(&dir).is_empty());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    fn live(available: bool, reason: Option<&str>) -> ProviderStatus {
        ProviderStatus { id: "x".into(), available, reason: reason.map(Into::into) }
    }

    #[test]
    fn asks_to_sign_in_again_only_for_signed_out_chats_in_auto() {
        let signed_out = row("deepseek", "account", "not-connected");
        assert!(needs_sign_in(&signed_out, None));
        assert!(!needs_sign_in(&ProviderOverview { auto: false, ..signed_out.clone() }, None));
        assert!(!needs_sign_in(&row("deepseek", "account", "connected"), Some(&live(true, None))));
        assert!(needs_sign_in(&row("deepseek", "account", "connected"), Some(&live(false, Some("token expired")))));
        assert!(!needs_sign_in(&row("nvidia", "api-key", "not-connected"), None));
    }

    #[test]
    fn live_gateway_health_overrides_saved_state() {
        let connected = row("deepseek", "account", "connected");
        assert_eq!(activity(&connected, None), Activity::Active);
        assert_eq!(activity(&connected, Some(&live(false, Some("expired")))), Activity::Inactive);
        assert_eq!(detail(&connected, Some(&live(false, Some("expired")))), "expired");
        assert_eq!(activity(&row("deepseek", "account", "unknown"), None), Activity::Unknown);
        assert_eq!(activity(&row("qwen", "account", "degraded"), None), Activity::Degraded);
        assert_eq!(activity(&row("nvidia", "api-key", "not-connected"), None), Activity::NotConnected);
        assert_eq!(activity(&row("deepseek", "account", "not-connected"), None), Activity::Inactive);
        assert_eq!(activity(&row("groq", "api-key", "not-connected"), Some(&live(false, Some("GROQ_API_KEY is not set")))), Activity::NotConnected);
    }
}
