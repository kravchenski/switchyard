use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};

#[derive(Clone, Debug, PartialEq)]
pub struct SavedAccount {
    pub id: String,
    pub provider: String,
    pub email: String,
}

#[derive(Clone, Debug)]
pub struct AccountsCli {
    pub root: PathBuf,
    pub program: String,
    pub prefix: Vec<String>,
    pub port: Option<u16>,
}

pub fn parse_list(output: &str) -> Vec<SavedAccount> {
    output
        .lines()
        .filter_map(|line| {
            let mut parts = line.split('\t');
            match (parts.next(), parts.next(), parts.next(), parts.next()) {
                (Some(id), Some(provider), Some(email), None) => Some(SavedAccount {
                    id: id.into(),
                    provider: provider.into(),
                    email: email.into(),
                }),
                _ => None,
            }
        })
        .collect()
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum SecretState {
    Ready,
    Missing,
    Locked,
}

pub fn parse_secret_state(output: &str) -> Option<SecretState> {
    output
        .lines()
        .filter_map(|line| line.strip_prefix("ACCOUNTS_SECRET: "))
        .map(|state| match state.trim() {
            "missing" => SecretState::Missing,
            "locked" => SecretState::Locked,
            _ => SecretState::Ready,
        })
        .next_back()
}

impl AccountsCli {
    pub fn new(root: PathBuf, program: String, prefix: Vec<String>) -> Self {
        Self { root, program, prefix, port: None }
    }

    pub fn with_port(mut self, port: u16) -> Self {
        self.port = Some(port);
        self
    }

    fn run(&self, args: &[&str], stdin: Option<&str>) -> Result<String, String> {
        let mut command = Command::new(&self.program);
        if let Some(port) = self.port {
            command.env("UNIFIED_PORT", port.to_string());
        }
        let mut child = command
            .args(&self.prefix)
            .args(args)
            .current_dir(&self.root)
            .stdin(if stdin.is_some() { Stdio::piped() } else { Stdio::null() })
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|error| format!("Failed to run accounts command: {error}"))?;
        if let (Some(input), Some(mut pipe)) = (stdin, child.stdin.take()) {
            pipe.write_all(input.as_bytes()).map_err(|error| error.to_string())?;
        }
        let output = child.wait_with_output().map_err(|error| error.to_string())?;
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if output.status.success() {
            Ok(stdout)
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            Err(if stderr.is_empty() { stdout } else { stderr })
        }
    }

    pub fn list(&self) -> Result<Vec<SavedAccount>, String> {
        self.run(&["list"], None).map(|output| parse_list(&output))
    }

    pub fn overview(&self) -> Result<Vec<crate::overview::ProviderOverview>, String> {
        self.run(&["--json"], None).and_then(|output| crate::overview::parse_overview(&output))
    }

    pub fn add_api_key(&self, provider: &str, key: &str) -> Result<String, String> {
        let key = key.trim();
        if key.is_empty() {
            return Err("Enter an API key".into());
        }
        self.run(&["add", provider, "--api-key"], Some(&format!("{key}\n")))
    }

    pub fn sign_in_with_token(&self, chat: &str, token: &str) -> Result<String, String> {
        let token = token.trim();
        if token.is_empty() {
            return Err("Paste the token".into());
        }
        self.run(&["token", chat], Some(&format!("{token}\n")))
    }

    pub fn add_custom(&self, id: &str, url: &str, name: &str) -> Result<String, String> {
        if id.is_empty() {
            return Err("Enter a name for the provider".into());
        }
        if url.trim().is_empty() {
            return Err("Enter the base URL of the API".into());
        }
        self.run(&["custom", "add", id, "--url", url.trim(), "--name", name.trim()], None)
    }

    pub fn remove_custom(&self, id: &str) -> Result<String, String> {
        self.run(&["custom", "remove", id], None)
    }

    pub fn secret_state(&self) -> Result<SecretState, String> {
        self.run(&["secret"], None).map(|output| parse_secret_state(&output).unwrap_or(SecretState::Ready))
    }

    pub fn init_secret(&self) -> Result<String, String> {
        self.run(&["init"], None)
    }

    pub fn remove(&self, id: &str) -> Result<String, String> {
        self.run(&["remove", id], None)
    }

    pub fn auto_settings(&self) -> Result<crate::settings::AutoSettings, String> {
        self.run(&["auto"], None).and_then(|output| crate::settings::parse_auto(&output).ok_or_else(|| "Unexpected auto settings output".to_string()))
    }

    pub fn set_web_model(&self, chat: &str, model: &str) -> Result<String, String> {
        self.run(&["auto", "--model", &format!("{chat}={model}")], None)
    }

    pub fn set_web_order(&self, order: &[String]) -> Result<String, String> {
        self.run(&["auto", "--order", &order.join(",")], None)
    }

    pub fn set_agent_option(&self, name: &str, on: bool) -> Result<String, String> {
        self.run(&["auto", &format!("--{name}"), if on { "on" } else { "off" }], None)
    }

    pub fn set_auto(&self, provider: &str, auto: bool) -> Result<String, String> {
        self.run(&["provider", provider, "--auto", if auto { "on" } else { "off" }], None)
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
    use super::*;

    #[test]
    fn parses_tab_separated_accounts_and_skips_other_lines() {
        let output = "qwen-1a2b\tqwen\ta@example.com\nNo saved accounts.\nbroken\tline\nx\ty\tz\textra";
        assert_eq!(parse_list(output), vec![SavedAccount {
            id: "qwen-1a2b".into(),
            provider: "qwen".into(),
            email: "a@example.com".into(),
        }]);
    }

    #[test]
    fn turns_a_provider_name_into_an_id() {
        assert_eq!(provider_id("  Home Ollama (GPU) "), "home-ollama-gpu");
        assert_eq!(provider_id("LM Studio"), "lm-studio");
        assert_eq!(provider_id("***"), "");
        assert_eq!(provider_id(&"a".repeat(40)).len(), 32);
    }

    #[cfg(unix)]
    #[test]
    fn passes_commands_to_the_cli() {
        let root = std::env::temp_dir().join(format!("freeapi-web-chat-test-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        let script = root.join("echo.sh");
        std::fs::write(&script, "echo \"args:$*\"\n").unwrap();
        let cli = AccountsCli { root: root.clone(), program: "sh".into(), prefix: vec![script.to_string_lossy().into()], port: None };
        assert_eq!(cli.init_secret().unwrap(), "args:init");
        assert_eq!(cli.add_custom("my-lab", " https://llm.example.com/v1 ", "My Lab").unwrap(), "args:custom add my-lab --url https://llm.example.com/v1 --name My Lab");
        assert_eq!(cli.remove_custom("my-lab").unwrap(), "args:custom remove my-lab");
        assert!(cli.add_custom("", "https://llm.example.com", "x").is_err());
        assert!(cli.add_custom("lab", " ", "Lab").is_err());
        assert_eq!(cli.set_web_model("deepseek", "deepseek-reasoner").unwrap(), "args:auto --model deepseek=deepseek-reasoner");
        assert_eq!(cli.set_web_order(&["deepseek".into()]).unwrap(), "args:auto --order deepseek");
        assert_eq!(cli.set_auto("nvidia", false).unwrap(), "args:provider nvidia --auto off");
        assert_eq!(cli.set_auto("deepseek", true).unwrap(), "args:provider deepseek --auto on");
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn tells_a_locked_keyring_apart_from_a_missing_secret() {
        assert_eq!(parse_secret_state("$ bun run scripts/accounts.ts secret\nACCOUNTS_SECRET: missing"), Some(SecretState::Missing));
        assert_eq!(parse_secret_state("ACCOUNTS_SECRET: locked"), Some(SecretState::Locked));
        assert_eq!(parse_secret_state("ACCOUNTS_SECRET: keyring"), Some(SecretState::Ready));
        assert_eq!(parse_secret_state("ACCOUNTS_SECRET: environment"), Some(SecretState::Ready));
        assert_eq!(parse_secret_state("nothing here"), None);
    }

    #[test]
    fn rejects_an_empty_api_key_before_running_the_cli() {
        let cli = AccountsCli::new(std::env::temp_dir(), "freeapi-missing-binary".into(), Vec::new());
        assert_eq!(cli.add_api_key("nvidia", "  "), Err("Enter an API key".into()));
    }

    #[cfg(unix)]
    #[test]
    fn passes_the_api_key_through_stdin_not_arguments() {
        let root = std::env::temp_dir().join(format!("freeapi-accounts-test-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        let script = root.join("fake.sh");
        std::fs::write(&script, "echo \"args:$*\"\nread secret\necho \"stdin:$secret\"\n").unwrap();
        let cli = AccountsCli { root: root.clone(), program: "sh".into(), prefix: vec![script.to_string_lossy().into()], port: None };
        let output = cli.add_api_key("nvidia", " s3cret ").unwrap();
        assert!(output.contains("args:add nvidia --api-key"));
        assert!(!output.lines().next().unwrap().contains("s3cret"));
        assert!(output.contains("stdin:s3cret"));
        let output = cli.sign_in_with_token("deepseek", " base64-abc ").unwrap();
        assert!(output.contains("args:token deepseek"));
        assert!(output.contains("stdin:base64-abc"));
        assert_eq!(cli.sign_in_with_token("deepseek", " "), Err("Paste the token".into()));
        std::fs::remove_dir_all(root).unwrap();
    }
}
