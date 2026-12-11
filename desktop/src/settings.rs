use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeChoice {
    #[default]
    Light,
    Dark,
    System,
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
pub struct DesktopSettings {
    #[serde(default)]
    pub theme: ThemeChoice,
}

fn settings_file(root: &Path) -> PathBuf {
    root.join("data").join("desktop.json")
}

pub fn load(root: &Path) -> DesktopSettings {
    std::fs::read_to_string(settings_file(root)).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default()
}

pub fn save(root: &Path, settings: &DesktopSettings) -> Result<(), String> {
    let file = settings_file(root);
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(|error| error.to_string())?;
    std::fs::write(file, text).map_err(|error| error.to_string())
}

pub fn theme_override(value: Option<&str>) -> Option<ThemeChoice> {
    match value?.trim() {
        "light" => Some(ThemeChoice::Light),
        "dark" => Some(ThemeChoice::Dark),
        "system" => Some(ThemeChoice::System),
        _ => None,
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct AutoSettings {
    pub order: Vec<String>,
    pub models: Vec<(String, String)>,
    pub agents: Vec<(String, bool)>,
}

pub fn parse_auto(output: &str) -> Option<AutoSettings> {
    let order = output.lines().find_map(|line| line.strip_prefix("web order: "))?.split(',').map(|id| id.trim().to_string()).filter(|id| !id.is_empty()).collect();
    let models = output
        .lines()
        .filter_map(|line| line.strip_prefix("web model "))
        .filter_map(|rest| rest.split_once(": "))
        .map(|(chat, model)| (chat.to_string(), model.trim().to_string()))
        .collect();
    let agents = output
        .lines()
        .filter_map(|line| line.strip_prefix("agents "))
        .filter_map(|rest| rest.split_once(": "))
        .map(|(name, value)| (name.to_string(), value.trim() == "on"))
        .collect();
    Some(AutoSettings { order, models, agents })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_and_loads_the_theme_and_defaults_to_light() {
        let root = std::env::temp_dir().join(format!("freeapi-settings-test-{}", std::process::id()));
        assert_eq!(load(&root).theme, ThemeChoice::Light);
        save(&root, &DesktopSettings { theme: ThemeChoice::System }).unwrap();
        assert_eq!(load(&root).theme, ThemeChoice::System);
        std::fs::write(settings_file(&root), "not json").unwrap();
        assert_eq!(load(&root), DesktopSettings::default());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reads_a_theme_override_without_saving_it() {
        assert_eq!(theme_override(Some("dark")), Some(ThemeChoice::Dark));
        assert_eq!(theme_override(Some(" light ")), Some(ThemeChoice::Light));
        assert_eq!(theme_override(Some("system")), Some(ThemeChoice::System));
        assert_eq!(theme_override(Some("blue")), None);
        assert_eq!(theme_override(None), None);
    }

    #[test]
    fn parses_auto_settings_from_the_cli() {
        let output = "$ bun run scripts/accounts.ts auto\nweb order: deepseek, qwen-chat";
        assert_eq!(parse_auto(output), Some(AutoSettings { order: vec!["deepseek".into(), "qwen-chat".into()], models: vec![], agents: vec![] }));
        let with_model = format!("{output}\nweb model qwen-chat: qwen-chat/qwen3.8-max");
        assert_eq!(parse_auto(&with_model).unwrap().models, vec![("qwen-chat".to_string(), "qwen-chat/qwen3.8-max".to_string())]);
        let with_agents = format!("{output}\nagents compact: off");
        assert_eq!(parse_auto(&with_agents).unwrap().agents, vec![("compact".to_string(), false)]);
        assert_eq!(parse_auto("nothing"), None);
    }
}
