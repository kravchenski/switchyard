use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Value};

use crate::overview::ProviderOverview;
use crate::settings::AutoSettings;

#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct SavedAccount {
    pub id: String,
    pub provider: String,
    pub email: String,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum SecretState {
    Ready,
    Missing,
    Locked,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Snapshot {
    pub secret: SecretState,
    pub accounts: Vec<SavedAccount>,
    pub overview: Vec<ProviderOverview>,
}

#[derive(Deserialize)]
struct SnapshotBody {
    secret: String,
    accounts: Vec<SavedAccount>,
    overview: Vec<ProviderOverview>,
}

#[derive(Deserialize)]
struct AutoBody {
    order: Vec<String>,
    models: std::collections::BTreeMap<String, String>,
    agents: std::collections::BTreeMap<String, bool>,
}

pub fn parse_snapshot(body: &str) -> Result<Snapshot, String> {
    let parsed: SnapshotBody = serde_json::from_str(body).map_err(|error| format!("Unexpected gateway answer: {error}"))?;
    let secret = match parsed.secret.as_str() {
        "missing" => SecretState::Missing,
        "locked" => SecretState::Locked,
        _ => SecretState::Ready,
    };
    Ok(Snapshot { secret, accounts: parsed.accounts, overview: parsed.overview })
}

pub fn parse_auto(body: &str) -> Result<AutoSettings, String> {
    let parsed: AutoBody = serde_json::from_str(body).map_err(|error| format!("Unexpected gateway answer: {error}"))?;
    Ok(AutoSettings { order: parsed.order, models: parsed.models.into_iter().collect(), agents: parsed.agents.into_iter().collect() })
}

pub fn error_message(status: u16, body: &str) -> String {
    serde_json::from_str::<Value>(body)
        .ok()
        .and_then(|value| value.pointer("/error/message").and_then(Value::as_str).map(str::to_string))
        .unwrap_or_else(|| format!("The gateway answered {status}"))
}

#[derive(Clone, Debug)]
pub struct Admin {
    pub base_url: String,
    pub api_key: Option<String>,
}

impl Admin {
    pub fn new(base_url: String, api_key: Option<String>) -> Self {
        Self { base_url, api_key }
    }

    fn call(&self, method: &str, path: &str, body: Option<Value>) -> Result<String, String> {
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(60)))
            .http_status_as_error(false)
            .build()
            .into();
        let url = format!("{}/v1/gateway{path}", self.base_url);
        let key = self.api_key.as_ref().map(|key| format!("Bearer {key}"));
        let response = match (method, body) {
            ("GET", _) => key.iter().fold(agent.get(&url), |request, key| request.header("authorization", key)).call(),
            ("DELETE", _) => key.iter().fold(agent.delete(&url), |request, key| request.header("authorization", key)).call(),
            ("PUT", body) => key.iter().fold(agent.put(&url), |request, key| request.header("authorization", key)).send_json(body.unwrap_or(json!({}))),
            (_, body) => key.iter().fold(agent.post(&url), |request, key| request.header("authorization", key)).send_json(body.unwrap_or(json!({}))),
        };
        let mut response = response.map_err(|_| "The gateway is not running. Start it first.".to_string())?;
        let status = response.status().as_u16();
        let text = response.body_mut().read_to_string().map_err(|error| error.to_string())?;
        if (200..300).contains(&status) {
            Ok(text)
        } else {
            Err(error_message(status, &text))
        }
    }

    pub fn snapshot(&self) -> Result<Snapshot, String> {
        self.call("GET", "/accounts", None).and_then(|body| parse_snapshot(&body))
    }

    pub fn add_api_key(&self, provider: &str, key: &str) -> Result<String, String> {
        let key = key.trim();
        if key.is_empty() {
            return Err("Enter an API key".into());
        }
        let body = self.call("POST", "/accounts/keys", Some(json!({ "provider": provider, "apiKey": key })))?;
        let models = serde_json::from_str::<Value>(&body).ok().and_then(|value| value["models"].as_u64()).unwrap_or(0);
        Ok(format!("Key works: {models} models available"))
    }

    pub fn sign_in_with_token(&self, _chat: &str, token: &str) -> Result<String, String> {
        let token = token.trim();
        if token.is_empty() {
            return Err("Paste the token".into());
        }
        self.call("POST", "/accounts/deepseek", Some(json!({ "token": token }))).map(|_| "Signed in to DeepSeek".into())
    }

    pub fn add_custom(&self, id: &str, url: &str, name: &str) -> Result<String, String> {
        if id.is_empty() {
            return Err("Enter a name for the provider".into());
        }
        if url.trim().is_empty() {
            return Err("Enter the base URL of the API".into());
        }
        self.call("POST", "/custom-providers", Some(json!({ "id": id, "baseUrl": url.trim(), "label": name.trim() }))).map(|_| format!("Added {}", name.trim()))
    }

    pub fn remove_custom(&self, id: &str) -> Result<String, String> {
        self.call("DELETE", &format!("/custom-providers/{id}"), None).map(|_| format!("Removed {id}"))
    }

    pub fn init_secret(&self) -> Result<String, String> {
        self.call("POST", "/accounts/secret", None).map(|_| "Created a new encryption secret".into())
    }

    pub fn remove(&self, id: &str) -> Result<String, String> {
        self.call("DELETE", &format!("/accounts/{id}"), None).map(|_| format!("Removed {id}"))
    }

    pub fn auto_settings(&self) -> Result<AutoSettings, String> {
        self.call("GET", "/auto", None).and_then(|body| parse_auto(&body))
    }

    pub fn set_web_model(&self, chat: &str, model: &str) -> Result<String, String> {
        self.call("PUT", "/auto", Some(json!({ "model": { "chat": chat, "model": model } }))).map(|_| "Saved".into())
    }

    pub fn set_web_order(&self, order: &[String]) -> Result<String, String> {
        self.call("PUT", "/auto", Some(json!({ "order": order }))).map(|_| "Saved".into())
    }

    pub fn set_agent_option(&self, name: &str, on: bool) -> Result<String, String> {
        self.call("PUT", "/auto", Some(json!({ "agents": { name: on } }))).map(|_| "Saved".into())
    }

    pub fn set_auto(&self, provider: &str, auto: bool) -> Result<String, String> {
        self.call("PUT", &format!("/providers/{provider}/auto"), Some(json!({ "on": auto }))).map(|_| format!("{provider} auto: {}", if auto { "on" } else { "off" }))
    }

    pub fn connect_agents(&self, agents: &[&str], browser_tools: bool) -> Result<String, String> {
        self.call("POST", "/agents", Some(json!({ "agents": agents, "browserTools": browser_tools }))).map(|_| format!("Connected {}", agents.join(", ")))
    }
}

pub fn provider_id(name: &str) -> String {
    let mut id = String::new();
    for character in name.trim().to_lowercase().chars() {
        if character.is_ascii_alphanumeric() {
            id.push(character);
        } else if !id.ends_with('-') && !id.is_empty() {
            id.push('-');
        }
    }
    id.trim_end_matches('-').chars().take(32).collect::<String>().trim_end_matches('-').to_string()
}

#[cfg(test)]
mod tests {
    use super::{error_message, parse_auto, parse_snapshot, provider_id, Admin, SecretState};

    #[test]
    fn turns_a_provider_name_into_an_id() {
        assert_eq!(provider_id("  Home Ollama (GPU) "), "home-ollama-gpu");
        assert_eq!(provider_id("LM Studio"), "lm-studio");
        assert_eq!(provider_id("***"), "");
        assert_eq!(provider_id(&"a".repeat(40)).len(), 32);
    }

    #[test]
    fn reads_accounts_and_tells_a_locked_vault_apart() {
        let body = r#"{"secret":"locked","accounts":[{"id":"nvidia-1","provider":"nvidia","email":"default"}],"overview":[{"id":"nvidia","kind":"api-key","state":"connected","detail":"1 key","auto":true}]}"#;
        let snapshot = parse_snapshot(body).unwrap();
        assert_eq!(snapshot.secret, SecretState::Locked);
        assert_eq!(snapshot.accounts[0].provider, "nvidia");
        assert_eq!(snapshot.overview[0].id, "nvidia");
        assert_eq!(parse_snapshot(r#"{"secret":"keyring","accounts":[],"overview":[]}"#).unwrap().secret, SecretState::Ready);
        assert!(parse_snapshot("<html>").is_err());
    }

    #[test]
    fn reads_auto_settings() {
        let auto = parse_auto(r#"{"order":["deepseek"],"models":{"deepseek":"expert"},"agents":{"compact":true,"rtk":false}}"#).unwrap();
        assert_eq!(auto.order, vec!["deepseek"]);
        assert_eq!(auto.models, vec![("deepseek".to_string(), "expert".to_string())]);
        assert_eq!(auto.agents, vec![("compact".to_string(), true), ("rtk".to_string(), false)]);
    }

    #[test]
    fn shows_the_gateway_error_message() {
        assert_eq!(error_message(400, r#"{"error":{"message":"Key rejected"}}"#), "Key rejected");
        assert_eq!(error_message(502, "bad gateway"), "The gateway answered 502");
    }

    #[test]
    fn checks_input_before_calling_the_gateway() {
        let admin = Admin::new("http://127.0.0.1:9".into(), None);
        assert_eq!(admin.add_api_key("nvidia", "  "), Err("Enter an API key".into()));
        assert_eq!(admin.sign_in_with_token("deepseek", ""), Err("Paste the token".into()));
        assert_eq!(admin.add_custom("", "u", "n"), Err("Enter a name for the provider".into()));
        assert_eq!(admin.remove("x"), Err("The gateway is not running. Start it first.".into()));
    }
}
