mod accounts;
mod assets;
mod gateway;
mod overview;
mod settings;
mod status;
mod ui;
mod update;

use std::time::Duration;

use gpui_kit::assets::IconName;
use gpui_kit::component::input::{Input, InputState};
use gpui_kit::component::{Root, Theme, ThemeMode};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::*;

use accounts::{provider_id, AccountsCli, SavedAccount, SecretState};
use settings::{AutoSettings, DesktopSettings, ThemeChoice};
use gateway::{check_health, open_in_browser, stop_external, Gateway, GatewayConfig};
use overview::{activity, detail, display_name, needs_sign_in, token_location, Activity, ProviderOverview};
use status::{check_models, duration_label, fetch_decision, fetch_status, now_ms, read_api_key, refresh_models, relative_time, summarize_requests, Decision, GatewayStatus, ProviderStatus, RequestLog};
use ui::*;

const POLL_INTERVAL: Duration = Duration::from_secs(2);
const UPDATE_CHECK_INTERVAL: Duration = Duration::from_secs(6 * 60 * 60);
const OVERVIEW_EVERY_POLLS: u32 = 10;
const COMPACT_WIDTH: f32 = 1100.;
const COPIED_FOR: Duration = Duration::from_secs(2);
const APP_ID: &str = "freeapi-desktop";

#[derive(Clone, Copy, Debug, PartialEq)]
enum Health {
    Stopped,
    Starting,
    Online,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Page {
    Home,
    Providers,
    Requests,
    Settings,
    Provider,
}

fn start_view(value: Option<&str>) -> (Page, Option<String>) {
    match value.map(str::trim) {
        Some("providers") | Some("api-keys") => (Page::Providers, None),
        Some("requests") => (Page::Requests, None),
        Some("settings") => (Page::Settings, None),
        Some(other) => match other.strip_prefix("provider:") {
            Some(id) if !id.is_empty() => (Page::Provider, Some(id.to_string())),
            _ => (Page::Home, None),
        },
        None => (Page::Home, None),
    }
}

impl Page {
    fn title(self) -> &'static str {
        match self {
            Page::Home => "Home",
            Page::Providers => "Providers",
            Page::Settings => "Settings",
            Page::Requests => "Requests",
            Page::Provider => "Provider",
        }
    }

}

struct Shell {
    gateway: Gateway,
    health: Health,
    page: Page,
    status: Option<GatewayStatus>,
    status_error: Option<String>,
    overview: Vec<ProviderOverview>,
    accounts: AccountsCli,
    saved: Vec<SavedAccount>,
    api_key: Entity<InputState>,
    account_id: Entity<InputState>,
    chat_token: Entity<InputState>,
    custom_name: Entity<InputState>,
    custom_url: Entity<InputState>,
    custom_key: Entity<InputState>,
    request_filter: Option<String>,
    selected_provider: Option<String>,
    expanded_chat: Option<String>,
    open_request: Option<(i64, String)>,
    dismissed_alerts: Vec<String>,
    update: Option<update::Release>,
    update_dismissed: bool,
    request_decision: Option<Result<Decision, String>>,
    theme: ThemeChoice,
    applied_dark: Option<bool>,
    auto_settings: Option<AutoSettings>,
    busy: bool,
    running: bool,
    compact: bool,
    tile_width: f32,
    secret: SecretState,
    message: Option<(bool, String)>,
    copied: bool,
}

impl Shell {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let config = GatewayConfig::from_env();
        let config_root = config.root.clone();
        let accounts = AccountsCli::new(config.root.clone(), config.accounts_program.clone(), config.accounts_args.clone()).with_port(config.port);
        let base_url = config.base_url();
        let api_key = read_api_key(&config.root);
        cx.spawn(async move |this, cx| {
            let mut polls = 0u32;
            loop {
                let url = base_url.clone();
                let key = api_key.clone();
                let (healthy, status) = cx
                    .background_executor()
                    .spawn(async move {
                        let healthy = check_health(&url).is_ok();
                        (healthy, healthy.then(|| fetch_status(&url, key.as_deref())))
                    })
                    .await;
                polls += 1;
                let updated = this.update(cx, |shell, cx| {
                    shell.apply_health(healthy);
                    match status {
                        Some(Ok(status)) => {
                            shell.status = Some(status);
                            shell.status_error = None;
                        }
                        Some(Err(error)) => shell.status_error = Some(error),
                        None => {
                            shell.status = None;
                            shell.status_error = None;
                        }
                    }
                    if polls.is_multiple_of(OVERVIEW_EVERY_POLLS) {
                        shell.refresh(cx);
                    }
                    cx.notify();
                });
                if updated.is_err() {
                    break;
                }
                cx.background_executor().timer(POLL_INTERVAL).await;
            }
        })
        .detach();
        let (page, selected_provider) = start_view(std::env::var("SWITCHYARD_PAGE").ok().as_deref());
        let mut shell = Self {
            gateway: Gateway::new(config),
            health: Health::Stopped,
            page,
            status: None,
            status_error: None,
            overview: Vec::new(),
            accounts,
            saved: Vec::new(),
            api_key: cx.new(|cx| InputState::new(window, cx).placeholder("Paste the API key").masked(true)),
            account_id: cx.new(|cx| InputState::new(window, cx).placeholder("Account ID")),
            chat_token: cx.new(|cx| InputState::new(window, cx).placeholder("Paste the token").masked(true)),
            custom_name: cx.new(|cx| InputState::new(window, cx).placeholder("Name, e.g. Home Ollama")),
            custom_url: cx.new(|cx| InputState::new(window, cx).placeholder("Base URL, e.g. http://localhost:11434/v1")),
            custom_key: cx.new(|cx| InputState::new(window, cx).placeholder("API key (optional)").masked(true)),
            request_filter: None,
            selected_provider,
            expanded_chat: None,
            open_request: None,
            dismissed_alerts: Vec::new(),
            update: None,
            update_dismissed: false,
            request_decision: None,
            theme: settings::theme_override(std::env::var("SWITCHYARD_THEME").ok().as_deref()).unwrap_or_else(|| settings::load(&config_root).theme),
            applied_dark: None,
            auto_settings: None,
            busy: false,
            running: false,
            compact: false,
            tile_width: 240.,
            secret: SecretState::Ready,
            message: None,
            copied: false,
        };
        shell.refresh(cx);
        if let Some(current) = update::app_version() {
            cx.spawn(async move |this, cx| loop {
                let release = cx.background_executor().spawn(async move { update::available_update(current) }).await;
                if this.update(cx, |shell, cx| {
                    if release.is_some() {
                        shell.update = release;
                        cx.notify();
                    }
                }).is_err() {
                    break;
                }
                cx.background_executor().timer(UPDATE_CHECK_INTERVAL).await;
            })
            .detach();
        }
        shell
    }

    fn registry_locked(&self) -> bool {
        self.secret != SecretState::Ready
    }

    fn apply_health(&mut self, healthy: bool) {
        self.health = match (healthy, self.gateway.is_running()) {
            (true, _) => Health::Online,
            (false, true) => Health::Starting,
            (false, false) => Health::Stopped,
        };
    }

    fn toggle_gateway(&mut self, cx: &mut Context<Self>) {
        if self.gateway.is_running() {
            self.gateway.stop();
            self.health = Health::Stopped;
            return;
        }
        if self.external() {
            let base_url = self.gateway.config.base_url();
            self.busy = true;
            cx.spawn(async move |this, cx| {
                let result = cx.background_executor().spawn(async move { stop_external(&base_url) }).await;
                let _ = this.update(cx, |shell, cx| {
                    shell.busy = false;
                    shell.message = Some(match result {
                        Ok(_) => {
                            shell.health = Health::Stopped;
                            (true, "Stopped the API".to_string())
                        }
                        Err(error) => (false, error),
                    });
                    cx.notify();
                });
            })
            .detach();
            return;
        }
        match self.gateway.start() {
            Ok(()) => {
                self.health = Health::Starting;
                self.message = None;
            }
            Err(error) => self.message = Some((false, format!("Failed to start gateway: {error}"))),
        }
    }

    fn refresh(&mut self, cx: &mut Context<Self>) {
        let cli = self.accounts.clone();
        cx.spawn(async move |this, cx| {
            let (overview, saved, secret, auto) = cx
                .background_executor()
                .spawn(async move { (cli.overview(), cli.list(), cli.secret_state(), cli.auto_settings()) })
                .await;
            let _ = this.update(cx, |shell, cx| {
                if let Ok(auto) = auto {
                    shell.auto_settings = Some(auto);
                }
                if let Ok(secret) = secret {
                    shell.secret = secret;
                }
                if overview.is_ok() && saved.is_ok() && shell.secret == SecretState::Ready
                    && shell.message.as_ref().is_some_and(|(ok, error)| !ok && (
                        error.contains("Vault decryption failed")
                        || error.contains("Saved credentials are locked")
                        || error.contains("ACCOUNTS_SECRET is not set")
                    ))
                {
                    shell.message = None;
                }
                match overview {
                    Ok(rows) => shell.overview = rows,
                    Err(error) => shell.message = Some((false, error)),
                }
                if let Ok(saved) = saved {
                    shell.saved = saved;
                }
                cx.notify();
            });
        })
        .detach();
    }

    fn run_command(&mut self, cx: &mut Context<Self>, command: impl FnOnce(AccountsCli) -> Result<String, String> + Send + 'static) {
        self.run_command_then(cx, command, false, None);
    }

    fn run_key_command(&mut self, cx: &mut Context<Self>, command: impl FnOnce(AccountsCli) -> Result<String, String> + Send + 'static) {
        self.run_command_then(cx, command, true, None);
    }

    fn check_provider_models(&mut self, provider: String, cx: &mut Context<Self>) {
        if self.health != Health::Online {
            self.message = Some((false, "Start the API first, then check the models.".into()));
            return;
        }
        self.run_command_then(cx, |_| Ok(String::new()), false, Some(provider));
    }

    fn run_command_then(&mut self, cx: &mut Context<Self>, command: impl FnOnce(AccountsCli) -> Result<String, String> + Send + 'static, reload_models: bool, check: Option<String>) {
        let cli = self.accounts.clone();
        let base_url = self.gateway.config.base_url();
        let gateway_key = read_api_key(&self.gateway.config.root);
        let online = self.health == Health::Online;
        self.busy = true;
        self.message = None;
        cx.spawn(async move |this, cx| {
            let result = cx
                .background_executor()
                .spawn(async move {
                    let result = command(cli);
                    let result = match (&result, reload_models && online) {
                        (Ok(output), true) => match refresh_models(&base_url, gateway_key.as_deref()) {
                            Ok(count) => Ok(format!("Models reloaded: {count} available.\n{}", output.trim_end())),
                            Err(error) => Ok(format!("Saved, but the models could not be reloaded yet: {error}\n{}", output.trim_end())),
                        },
                        _ => result,
                    };
                    match (result, check.filter(|_| online)) {
                        (Ok(output), Some(provider)) => match check_models(&base_url, gateway_key.as_deref(), &provider) {
                            Ok(summary) => Ok(format!("{}\n{summary}", output.trim_end())),
                            Err(error) => Err(format!("{}\nModel check failed: {error}", output.trim_end())),
                        },
                        (result, _) => result,
                    }
                })
                .await;
            let _ = this.update(cx, |shell, cx| {
                shell.busy = false;
                shell.message = Some(match result {
                    Ok(output) => (true, last_line(&output, "Done")),
                    Err(error) => (false, last_line(&error, "Failed")),
                });
                shell.refresh(cx);
                cx.notify();
            });
        })
        .detach();
    }

    fn external(&self) -> bool {
        self.health == Health::Online && !self.running
    }

    fn add_api_key_for(&mut self, provider: String, window: &mut Window, cx: &mut Context<Self>) {
        let key = self.api_key.read(cx).value().trim().to_string();
        let account = self.account_id.read(cx).value().trim().to_string();
        let key = if account.is_empty() || key.is_empty() { key } else { format!("{account}:{key}") };
        self.api_key.update(cx, |input, cx| input.set_value("", window, cx));
        self.account_id.update(cx, |input, cx| input.set_value("", window, cx));
        let check = provider.clone();
        self.run_command_then(cx, move |cli| cli.add_api_key(&provider, &key), true, Some(check));
    }

    fn sign_in_with_token(&mut self, chat: String, window: &mut Window, cx: &mut Context<Self>) {
        let token = self.chat_token.read(cx).value().trim().to_string();
        self.chat_token.update(cx, |input, cx| input.set_value("", window, cx));
        let check = chat.clone();
        self.run_command_then(cx, move |cli| cli.sign_in_with_token(&chat, &token), true, Some(check));
    }

    fn render_token_form(&self, chat: &str, enabled: bool, cx: &mut Context<Self>) -> Div {
        let chat = chat.to_string();
        div()
            .flex()
            .flex_col()
            .gap_2()
            .child(muted(format!("Sign in in your usual browser, then open DevTools (F12) > Application > {}.", token_location(&chat))).text_size(px(13.)))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap_2()
                    .child(div().flex_1().child(Input::new(&self.chat_token)))
                    .child(button("provider-save-token", if self.busy { "Working…" } else { "Save token" }, Some(IconName::KeyRound), Tone::Primary, enabled).when(enabled, |this| {
                        this.on_click(cx.listener(move |shell, _, window, cx| {
                            shell.sign_in_with_token(chat.clone(), window, cx);
                            cx.notify();
                        }))
                    })),
            )
    }

    fn copy_url(&mut self, cx: &mut Context<Self>) {
        cx.write_to_clipboard(ClipboardItem::new_string(self.api_url()));
        self.copied = true;
        cx.spawn(async move |this, cx| {
            cx.background_executor().timer(COPIED_FOR).await;
            let _ = this.update(cx, |shell, cx| {
                shell.copied = false;
                cx.notify();
            });
        })
        .detach();
    }

    fn api_url(&self) -> String {
        format!("{}/v1", self.gateway.config.base_url())
    }

    fn name_of(&self, id: &str) -> String {
        self.overview.iter().find(|row| row.id == id).and_then(|row| row.label.clone()).unwrap_or_else(|| display_name(id).to_string())
    }

    fn add_custom_provider(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let name = self.custom_name.read(cx).value().trim().to_string();
        let url = self.custom_url.read(cx).value().trim().to_string();
        let key = self.custom_key.read(cx).value().trim().to_string();
        let id = provider_id(&name);
        self.custom_key.update(cx, |input, cx| input.set_value("", window, cx));
        let check = id.clone();
        self.run_command_then(
            cx,
            move |cli| {
                let added = cli.add_custom(&id, &url, &name)?;
                if key.is_empty() { Ok(added) } else { cli.add_api_key(&id, &key) }
            },
            true,
            Some(check),
        );
    }

    fn toggle_request(&mut self, request: &RequestLog, cx: &mut Context<Self>) {
        let key = (request.created_at, request.model.clone());
        if self.open_request.as_ref() == Some(&key) {
            self.open_request = None;
            return;
        }
        self.open_request = Some(key.clone());
        self.request_decision = None;
        let Some(id) = request.decision_id else {
            self.request_decision = Some(Err("Routing details aren't available for this request.".into()));
            return;
        };
        let base_url = self.gateway.config.base_url();
        let api_key = read_api_key(&self.gateway.config.root);
        cx.spawn(async move |this, cx| {
            let result = cx.background_executor().spawn(async move { fetch_decision(&base_url, api_key.as_deref(), id) }).await;
            let _ = this.update(cx, |shell, cx| {
                if shell.open_request.as_ref() == Some(&key) {
                    shell.request_decision = Some(result);
                    cx.notify();
                }
            });
        })
        .detach();
    }

    fn render_decision(&self) -> Div {
        let panel = div().flex().flex_col().gap_2().px_5().py_4().bg(col(CANVAS)).border_b_1().border_color(col(BORDER)).text_sm();
        let decision = match &self.request_decision {
            None => return panel.child(muted("Loading the routing details…").text_size(px(13.))),
            Some(Err(error)) => return panel.child(muted(error.clone()).text_size(px(13.))),
            Some(Ok(decision)) => decision,
        };
        let attempts = decision.attempts.iter().map(|attempt| {
            let (state, label) = match attempt.outcome.as_str() {
                "chosen" => (Activity::Active, "Answered"),
                "timeout" => (Activity::Degraded, "No answer in time"),
                _ => (Activity::Inactive, "Failed"),
            };
            div()
                .flex()
                .items_start()
                .gap_3()
                .child(div().w(px(150.)).flex_none().flex().child(labeled_badge(state, label)))
                .child(
                    div()
                        .flex_1()
                        .min_w_0()
                        .flex()
                        .flex_col()
                        .gap_0p5()
                        .child(div().flex().items_center().gap_2().child(provider_mark(&attempt.provider, 18.)).child(attempt.model.clone()))
                        .children(attempt.error.clone().map(|error| div().text_size(px(13.)).text_color(col(RED)).child(error.chars().take(300).collect::<String>()))),
                )
                .child(data(attempt.latency_ms.map(|ms| duration_label(ms as i64)).unwrap_or_default()).flex_none())
        });
        let skipped = decision.skipped.iter().map(|route| div().text_size(px(13.)).text_color(col(MUTED)).child(format!("Skipped {}: {}", route.model, route.reason)));
        panel
            .child(div().text_size(px(13.)).font_weight(FontWeight::SEMIBOLD).text_color(col(MUTED)).child(format!("Asked for {}", decision.requested_model)))
            .children(skipped)
            .children(attempts)
            .children(decision.attempts.is_empty().then(|| muted(decision.error.clone().unwrap_or_else(|| "No model was tried.".into())).text_size(px(13.))))
    }

    fn open_link(&mut self, url: &str) {
        self.message = match open_in_browser(url) {
            Ok(()) => Some((true, format!("Opened {url} in your browser. Create a key there and paste it here."))),
            Err(error) => Some((false, error)),
        };
    }

    fn live(&self, id: &str) -> Option<&ProviderStatus> {
        self.status.as_ref()?.providers.iter().find(|provider| provider.id == id)
    }
}

const TILE_GAP: f32 = 16.;
const TILE_MIN: f32 = 220.;

fn tile_width(viewport: f32, compact: bool) -> f32 {
    let sidebar = if compact { 212. } else { 244. };
    let padding = if compact { 40. } else { 80. };
    let content = (viewport - sidebar - padding).clamp(TILE_MIN, 1120.);
    let columns = ((content + TILE_GAP) / (TILE_MIN + TILE_GAP)).floor().max(1.);
    ((content - TILE_GAP * (columns - 1.)) / columns).floor()
}

fn model_rank(status: &GatewayStatus, model: &str) -> (usize, usize) {
    if let Some(position) = status.auto_models.iter().position(|entry| entry == model) {
        return (0, position);
    }
    if status.unavailable_models.iter().any(|entry| entry.model == model) {
        return (3, 0);
    }
    match status.model_stats.iter().find(|stat| stat.model == model) {
        Some(stat) if stat.last_outcome == "success" => (1, stat.latency_ms.unwrap_or(u64::MAX) as usize),
        Some(_) => (3, 0),
        None => (2, 0),
    }
}

fn agent_option_text(name: &str) -> (String, &'static str) {
    match name {
        "compact" => ("Trim tool output".into(), "Removes colours, progress bars and repeated lines from command output the agent sends back, and shortens very long output while keeping errors and warnings."),
        "tools" => ("Keep only the tools a request needs".into(), "When an agent sends more than 15 tools, the decision model drops the ones this task does not need. Core tools (read, edit, shell, search) and tools already used stay."),
        "rtk" => ("Run shell commands through rtk".into(), "Rewrites the agent's shell commands with the installed rtk (git status -> rtk git status) so their output reaches the model already compact. Needs rtk on this machine."),
        other => (other.to_string(), ""),
    }
}

fn model_label(chat: &str, model: &str) -> String {
    if model == chat {
        return "Default".into();
    }
    model.strip_prefix(&format!("{chat}/")).unwrap_or(model).to_string()
}

fn last_line(text: &str, fallback: &str) -> String {
    text.lines().rev().find(|line| !line.trim().is_empty() && !line.starts_with('$')).unwrap_or(fallback).trim().to_string()
}

impl Render for Shell {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        self.running = self.gateway.is_running();
        self.compact = window.viewport_size().width < px(COMPACT_WIDTH);
        self.tile_width = tile_width(f32::from(window.viewport_size().width), self.compact);
        let dark = match self.theme {
            ThemeChoice::Light => false,
            ThemeChoice::Dark => true,
            ThemeChoice::System => matches!(window.appearance(), WindowAppearance::Dark | WindowAppearance::VibrantDark),
        };
        if self.applied_dark != Some(dark) {
            self.applied_dark = Some(dark);
            set_dark(dark);
            Theme::change(if dark { ThemeMode::Dark } else { ThemeMode::Light }, Some(window), cx);
        }
        div()
            .size_full()
            .flex()
            .font_family(assets::FONT_FAMILY)
            .bg(col(CANVAS))
            .text_color(col(TEXT))
            .child(self.render_sidebar(cx))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .child(self.render_header(cx))
                    .child(
                        div()
                            .id("content")
                            .flex_1()
                            .overflow_y_scroll()
                            .px(px(if self.compact { 20. } else { 40. }))
                            .pb(px(48.))
                            .child(
                                div()
                                    .w_full()
                                    .max_w(px(1120.))
                                    .mx_auto()
                                    .flex()
                                    .flex_col()
                                    .gap_6()
                                    .children(self.render_update_banner(cx))
                                    .children(self.render_sign_in_alerts(cx))
                                    .children(self.render_message())
                                    .child(match self.page {
                                        Page::Home => self.render_home(cx),
                                        Page::Providers => self.render_providers(cx),
                                        Page::Settings => self.render_settings(cx),
                                        Page::Requests => self.render_requests(cx),
                                        Page::Provider => self.render_provider_settings(window, cx),
                                    }),
                            ),
                    ),
            )
    }
}

impl Shell {
    fn health_label(&self) -> (&'static str, u32) {
        match self.health {
            Health::Online if self.external() => ("API is running outside the app", GREEN),
            Health::Online => ("API is running", GREEN),
            Health::Starting => ("API is starting…", AMBER),
            Health::Stopped => ("API is stopped", MUTED),
        }
    }

    fn render_sidebar(&self, cx: &mut Context<Self>) -> Div {
        let (label, color) = self.health_label();
        let nav = |id: &'static str, name: IconName, page: Page, selected: bool, cx: &mut Context<Self>| {
            nav_item(id, name, page.title(), selected).on_click(cx.listener(move |shell, _, _, cx| {
                shell.page = page;
                shell.message = None;
                cx.notify();
            }))
        };
        let attention = self.overview.iter().filter(|row| matches!(activity(row, self.live(&row.id)), Activity::Degraded | Activity::Inactive)).count();
        let address = self.api_url().trim_start_matches("http://").to_string();
        let gateway = card()
            .flex()
            .flex_col()
            .gap_1()
            .p_3()
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap_2()
                    .text_size(px(13.))
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(col(if self.health == Health::Stopped { MUTED } else { TEXT }))
                    .child(div().size(px(8.)).flex_none().rounded_full().bg(col(color)))
                    .child(label),
            )
            .child(
                div()
                    .id("copy-url")
                    .flex()
                    .items_center()
                    .gap_1p5()
                    .pl(px(16.))
                    .font_family(assets::MONO_FAMILY)
                    .text_size(px(12.))
                    .cursor_pointer()
                    .text_color(col(if self.copied { color } else { MUTED }))
                    .hover(|style| style.text_color(col(TEXT)))
                    .child(if self.copied { "Copied".to_string() } else { address })
                    .child(div().text_size(px(13.)).child(if self.copied { IconName::Check } else { IconName::Copy }))
                    .on_click(cx.listener(|shell, _, _, cx| {
                        shell.copy_url(cx);
                        cx.notify();
                    })),
            )
            .when(self.page != Page::Home, |this| this.child(self.render_gateway_toggle(cx).w_full().mt_2()));
        let on_provider_page = self.page == Page::Provider;
        div()
            .w(px(if self.compact { 212. } else { 244. }))
            .flex_none()
            .h_full()
            .flex()
            .flex_col()
            .px_3()
            .py_4()
            .bg(col(SIDEBAR))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap_2p5()
                    .h(px(40.))
                    .px_2()
                    .mb_5()
                    .child(img("logos/switchyard.svg").size(px(28.)).flex_none())
                    .child(div().flex_1().text_size(px(18.)).font_weight(FontWeight::BOLD).child("Switchyard"))
                    .child(div().text_size(px(12.)).text_color(col(FAINT)).child(update::app_version().map(|version| format!("v{version}")).unwrap_or_else(|| "dev".into()))),
            )
            .child(
                div()
                    .flex_1()
                    .flex()
                    .flex_col()
                    .gap_1()
                    .child(nav("nav-home", IconName::House, Page::Home, self.page == Page::Home, cx))
                    .child(
                        nav("nav-providers", IconName::LayoutGrid, Page::Providers, self.page == Page::Providers || on_provider_page, cx)
                            .when(attention > 0, |this| {
                                this.child(div().flex_1()).child(
                                    div()
                                        .h(px(20.))
                                        .min_w(px(20.))
                                        .px_1p5()
                                        .flex()
                                        .items_center()
                                        .justify_center()
                                        .rounded_full()
                                        .bg(col(DANGER_SOFT))
                                        .text_color(col(RED))
                                        .text_size(px(12.))
                                        .font_weight(FontWeight::BOLD)
                                        .child(attention.to_string()),
                                )
                            }),
                    )
                    .child(nav("nav-requests", IconName::Activity, Page::Requests, self.page == Page::Requests, cx))
                    .child(nav("nav-settings", IconName::Settings, Page::Settings, self.page == Page::Settings, cx)),
            )
            .child(gateway)
    }

    fn render_gateway_toggle(&self, cx: &mut Context<Self>) -> Stateful<Div> {
        let enabled = !self.busy && self.health != Health::Starting;
        let (label, name, tone) = match self.health {
            Health::Starting => ("Starting…", IconName::Play, Tone::Outline),
            Health::Online => ("Stop API", IconName::Square, Tone::Outline),
            Health::Stopped if self.running => ("Stop API", IconName::Square, Tone::Outline),
            Health::Stopped => ("Run API", IconName::Play, Tone::Primary),
        };
        button("gateway-toggle", label, Some(name), tone, enabled).when(enabled, |this| {
            this.on_click(cx.listener(|shell, _, _, cx| {
                shell.toggle_gateway(cx);
                cx.notify();
            }))
        })
    }

    fn page_title(&self) -> String {
        match (self.page, self.selected_provider.as_deref()) {
            (Page::Provider, Some(id)) => self.name_of(id).to_string(),
            (page, _) => page.title().to_string(),
        }
    }

    fn render_header(&self, cx: &mut Context<Self>) -> Div {
        let provider_page = self.page == Page::Provider;
        let row = self.selected_row().filter(|_| provider_page);
        div()
            .flex()
            .items_end()
            .justify_between()
            .gap_4()
            .flex_none()
            .px(px(if self.compact { 20. } else { 40. }))
            .pt_8()
            .pb_6()
            .child(
                div()
                    .w_full()
                    .max_w(px(1120.))
                    .mx_auto()
                    .flex()
                    .items_end()
                    .justify_between()
                    .gap_4()
                    .child(
                        div()
                            .min_w_0()
                            .flex()
                            .flex_col()
                            .gap_3()
                            .when(provider_page, |this| {
                                this.child(
                                    div()
                                        .id("back-to-providers")
                                        .flex()
                                        .items_center()
                                        .gap_1()
                                        .self_start()
                                        .text_size(px(14.))
                                        .font_weight(FontWeight::MEDIUM)
                                        .text_color(col(MUTED))
                                        .cursor_pointer()
                                        .hover(|style| style.text_color(col(TEXT)))
                                        .child(div().text_size(px(16.)).child(IconName::ArrowLeft))
                                        .child("Providers")
                                        .on_click(cx.listener(|shell, _, _, cx| {
                                            shell.page = Page::Providers;
                                            shell.message = None;
                                            cx.notify();
                                        })),
                                )
                            })
                            .child(
                                div()
                                    .flex()
                                    .items_center()
                                    .gap_4()
                                    .children(row.map(|row| provider_mark(&row.id, 56.)))
                                    .child(
                                        div()
                                            .flex()
                                            .flex_col()
                                            .gap_1p5()
                                            .min_w_0()
                                            .child(page_title(self.page_title()))
                                            .children(row.map(|row| self.render_provider_subtitle(row))),
                                    ),
                            ),
                    )
                    .children(row.map(|row| self.render_provider_actions(row, cx))),
            )
    }

    fn signed_out_chats(&self) -> Vec<&ProviderOverview> {
        self.overview
            .iter()
            .filter(|row| !self.dismissed_alerts.contains(&row.id) && needs_sign_in(row, self.live(&row.id)))
            .collect()
    }

    fn render_update_banner(&self, cx: &mut Context<Self>) -> Option<Div> {
        let release = self.update.clone().filter(|_| !self.update_dismissed)?;
        let current = update::app_version().unwrap_or_default();
        let url = release.html_url.clone();
        Some(
            card()
                .p_4()
                .flex()
                .items_center()
                .gap_3()
                .bg(col(PRIMARY_SOFT))
                .child(img("logos/switchyard.svg").size(px(26.)).flex_none())
                .child(
                    div()
                        .flex_1()
                        .min_w_0()
                        .flex()
                        .flex_col()
                        .child(div().text_sm().font_weight(FontWeight::MEDIUM).child(format!("Switchyard {} is available", release.version())))
                        .child(muted(format!("You have {current}. Download the new version from the release page.")).text_size(px(13.))),
                )
                .child(button("update-download", "Download", Some(IconName::ExternalLink), Tone::Primary, true).on_click(cx.listener(move |shell, _, _, cx| {
                    if let Err(error) = open_in_browser(&url) {
                        shell.message = Some((false, error));
                    }
                    cx.notify();
                })))
                .child(button("update-dismiss", "Later", None, Tone::Outline, true).on_click(cx.listener(|shell, _, _, cx| {
                    shell.update_dismissed = true;
                    cx.notify();
                }))),
        )
    }

    fn render_sign_in_alerts(&self, cx: &mut Context<Self>) -> Option<Div> {
        let chats = self.signed_out_chats();
        if chats.is_empty() {
            return None;
        }
        let rows = chats.into_iter().map(|row| {
            let open_id = row.id.clone();
            let dismiss_id = row.id.clone();
            div()
                .flex()
                .items_center()
                .gap_3()
                .child(provider_mark(&row.id, 26.))
                .child(
                    div()
                        .flex_1()
                        .min_w_0()
                        .flex()
                        .flex_col()
                        .child(div().text_sm().font_weight(FontWeight::MEDIUM).child(format!("{} is signed out", self.name_of(&row.id))))
                        .child(muted("Auto skips it until you sign in again.").text_size(px(13.))),
                )
                .child(button(SharedString::from(format!("alert-open-{}", row.id)), "Sign in", Some(IconName::LogIn), Tone::Primary, true).on_click(cx.listener(move |shell, _, _, cx| {
                    shell.selected_provider = Some(open_id.clone());
                    shell.page = Page::Provider;
                    cx.notify();
                })))
                .child(button(SharedString::from(format!("alert-dismiss-{}", row.id)), "Dismiss", None, Tone::Outline, true).on_click(cx.listener(move |shell, _, _, cx| {
                    shell.dismissed_alerts.push(dismiss_id.clone());
                    cx.notify();
                })))
        });
        Some(card().p_4().flex().flex_col().gap_3().bg(col(WARNING_SOFT)).children(rows))
    }

    fn render_message(&self) -> Option<Div> {
        let (ok, text) = self.message.clone().or_else(|| self.status_error.clone().map(|error| (false, format!("Status unavailable: {error}"))))?;
        Some(
            div()
                .flex()
                .items_center()
                .gap_2()
                .px_3p5()
                .py_2()
                .rounded(px(8.))
                .text_size(px(13.))
                .bg(col(if ok { PRIMARY_SOFT } else { DANGER_SOFT }))
                .text_color(col(if ok { PRIMARY } else { RED }))
                .child(div().text_size(px(15.)).child(if ok { IconName::CircleCheck } else { IconName::CircleAlert }))
                .child(text),
        )
    }

    fn render_provider_settings(&self, _window: &mut Window, cx: &mut Context<Self>) -> AnyElement {
        let Some(row) = self.selected_provider.as_ref().and_then(|id| self.overview.iter().find(|row| &row.id == id)).cloned() else {
            return card().p_6().child(muted("Pick a provider on the Providers page.")).into_any_element();
        };

        let connection = div().p_5().flex().flex_col().gap_3().child(section_title("Connection"));
        let connection = match (row.kind.as_str(), row.url.clone()) {
            ("account", _) if row.id == "deepseek" => connection
                .child(muted("Messages are sent from your signed-in session on chat.deepseek.com. Tokens are checked against DeepSeek before they are saved.").text_size(px(13.)))
                .child(self.render_token_form(&row.id, !self.busy, cx)),
            ("api-key", _) => {
                let provider = row.id.clone();
                let keys: Vec<SavedAccount> = self.saved.iter().filter(|account| account.provider == row.id).cloned().collect();
                connection
                    .child(muted("Keys are checked against the provider and stored encrypted. An environment variable overrides saved keys.").text_size(px(13.)))
                    .children(keys.into_iter().map(|account| {
                        let id = account.id.clone();
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .gap_3()
                            .py_1()
                            .child(div().flex().items_center().gap_2().child(div().text_size(px(15.)).child(IconName::KeyRound)).child(account.email.clone()).child(muted(account.id.clone()).text_size(px(13.))))
                            .child(div().flex_1())
                            .child(self.key_badge(&account))
                            .child(button(SharedString::from(format!("remove-key-{}", account.id)), "Remove", Some(IconName::Trash), Tone::Danger, !self.busy).when(!self.busy, |this| {
                                this.on_click(cx.listener(move |shell, _, _, cx| {
                                    let id = id.clone();
                                    shell.run_key_command(cx, move |cli| cli.remove(&id));
                                    cx.notify();
                                }))
                            }))
                    }))
                    .when(row.account_label.is_some(), |this| this.child(Input::new(&self.account_id)))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap_2()
                            .child(div().flex_1().min_w_0().child(Input::new(&self.api_key)))
                            .child(button("provider-save-key", if self.busy { "Working…" } else { "Save key" }, None, Tone::Primary, !self.busy).when(!self.busy, |this| {
                                this.on_click(cx.listener(move |shell, _, window, cx| {
                                    shell.add_api_key_for(provider.clone(), window, cx);
                                    cx.notify();
                                }))
                            })),
                    )
            }
            _ => connection.child(muted(match row.fix.as_deref() {
                Some(fix) => format!("Connect it from a terminal: {fix}"),
                None => "Connected. Manage its accounts from a terminal.".to_string(),
            })),
        };

        let provider = row.id.clone();
        let auto = row.auto;
        let routing = div()
            .p_5()
            .border_t_1()
            .border_color(col(BORDER))
            .flex()
            .items_center()
            .justify_between()
            .gap_4()
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .gap_1()
                    .child(section_title("Use in auto"))
                    .child(muted("When off, Auto skips this provider. Requests that name its models still work.").text_size(px(13.))),
            )
            .child(switch("provider-auto", auto, !self.busy).when(!self.busy, |this| {
                this.on_click(cx.listener(move |shell, _, _, cx| {
                    let provider = provider.clone();
                    shell.run_command(cx, move |cli| cli.set_auto(&provider, !auto));
                    cx.notify();
                }))
            }));

        div()
            .flex()
            .flex_col()
            .gap_6()
            .child(card().flex().flex_col().child(connection).child(routing))
            .child(self.render_provider_models(&row.id, row.auto, row.kind == "api-key", cx))
            .into_any_element()
    }

    fn render_provider_models(&self, provider: &str, provider_auto: bool, checkable: bool, cx: &mut Context<Self>) -> Div {
        let check_id = provider.to_string();
        let count = self.status.as_ref().map(|status| status.models.iter().filter(|model| model.provider == provider).count());
        let heading = div()
            .flex()
            .items_center()
            .justify_between()
            .child(
                div()
                    .flex()
                    .items_baseline()
                    .gap_2()
                    .child(section_title("Models"))
                    .children(count.map(|count| data(count.to_string()).text_color(col(FAINT)))),
            )
            .when(checkable, |this| {
                this.child(button("provider-check-models", if self.busy { "Working…" } else { "Check models" }, Some(IconName::RefreshCw), Tone::Outline, !self.busy).when(!self.busy, |this| {
                    this.on_click(cx.listener(move |shell, _, _, cx| {
                        shell.check_provider_models(check_id.clone(), cx);
                        cx.notify();
                    }))
                }))
            });
        let Some(status) = &self.status else {
            return div().flex().flex_col().gap_3().child(heading).child(empty_state(IconName::Cpu, "Models appear when the API runs", "Run the API to list this provider's models and how fast each one answers."));
        };
        let mut models: Vec<&str> = status.models.iter().filter(|model| model.provider == provider).map(|model| model.id.as_str()).collect();
        models.sort_by_key(|model| model_rank(status, model));
        let columns: Vec<(&'static str, f32)> = if self.compact {
            vec![("Model", 0.), ("Status", 140.)]
        } else {
            vec![("Model", 0.), ("First answer", 130.), ("In auto", 100.), ("Status", 150.)]
        };
        let rows = models.iter().take(100).map(|model| {
            let stat = status.model_stats.iter().find(|stat| stat.model == *model);
            let hidden = status.unavailable_models.iter().any(|entry| entry.model == *model);
            let (state, label) = if hidden {
                (Activity::Inactive, "Unavailable")
            } else {
                match stat.map(|stat| stat.last_outcome.as_str()) {
                    Some("success") => (Activity::Active, ""),
                    Some(_) => (Activity::Degraded, "Failing"),
                    None => (Activity::Unknown, "Not used yet"),
                }
            };
            let in_auto = provider_auto && status.auto_models.iter().any(|entry| entry == model);
            table_row()
                .child(cell(0.).child(model.to_string()))
                .when(!self.compact, |this| {
                    this.child(cell(130.).child(data(stat.and_then(|stat| stat.latency_ms).map(|ms| duration_label(ms as i64)).unwrap_or_else(|| "—".into()))))
                        .child(cell(100.).text_color(col(MUTED)).child(if in_auto { "Yes" } else { "—" }))
                })
                .child(cell(if self.compact { 140. } else { 150. }).flex().when(!label.is_empty(), |this| this.child(labeled_badge(state, label))))
        });
        div()
            .flex()
            .flex_col()
            .gap_3()
            .child(heading)
            .child(
                card()
                    .overflow_hidden()
                    .child(table_header(&columns))
                    .children(rows)
                    .children(models.is_empty().then(|| table_row().child(muted("No models listed for this provider")))),
            )
    }

    fn set_theme(&mut self, theme: ThemeChoice) {
        self.theme = theme;
        if let Err(error) = settings::save(&self.gateway.config.root, &DesktopSettings { theme }) {
            self.message = Some((false, format!("Could not save settings: {error}")));
        }
    }

    fn move_web_chat(&mut self, from: usize, to: usize, cx: &mut Context<Self>) {
        let Some(auto) = self.auto_settings.as_mut() else { return };
        if from >= auto.order.len() || to >= auto.order.len() {
            return;
        }
        auto.order.swap(from, to);
        let order = auto.order.clone();
        self.run_command(cx, move |cli| cli.set_web_order(&order));
    }

    fn choose_web_model(&mut self, chat: String, model: Option<String>, cx: &mut Context<Self>) {
        if let Some(auto) = self.auto_settings.as_mut() {
            auto.models.retain(|(id, _)| *id != chat);
            if let Some(model) = &model {
                auto.models.push((chat.clone(), model.clone()));
            }
        }
        let value = model.unwrap_or_else(|| "fastest".into());
        self.run_command(cx, move |cli| cli.set_web_model(&chat, &value));
    }

    fn render_settings(&self, cx: &mut Context<Self>) -> AnyElement {
        let section = |title: &'static str, hint: &'static str| {
            card().p_5().flex().flex_col().gap_3().child(div().flex().flex_col().gap_1().child(section_title(title)).child(muted(hint).text_size(px(13.))))
        };
        let themes = [(ThemeChoice::Light, "Light", IconName::Sun), (ThemeChoice::Dark, "Dark", IconName::Moon), (ThemeChoice::System, "System", IconName::Monitor)];
        let theme_row = segmented().children(themes.into_iter().map(|(choice, label, name)| {
            chip(SharedString::from(format!("theme-{label}")), self.theme == choice).when(self.theme == choice, |this| this.bg(col(SURFACE))).child(div().text_size(px(14.)).child(name)).child(label).on_click(cx.listener(move |shell, _, _, cx| {
                shell.set_theme(choice);
                cx.notify();
            }))
        }));
        let auto = self.auto_settings.clone();
        let order = auto.as_ref().map(|auto| auto.order.clone()).unwrap_or_default();
        let last = order.len().saturating_sub(1);
        let order_rows: Vec<Div> = order.iter().enumerate().map(|(index, id)| {
            let arrow = |direction: &'static str, name: IconName, target: Option<usize>, cx: &mut Context<Self>| {
                let enabled = target.is_some() && !self.busy;
                div()
                    .id(SharedString::from(format!("order-{direction}-{id}")))
                    .size(px(30.))
                    .flex()
                    .items_center()
                    .justify_center()
                    .rounded_full()
                    .border_1()
                    .border_color(col(BORDER))
                    .text_size(px(14.))
                    .text_color(col(MUTED))
                    .child(name)
                    .when(!enabled, |this| this.opacity(0.35))
                    .when_some(target.filter(|_| enabled), |this, target| {
                        this.cursor_pointer().hover(|style| style.bg(col(HOVER))).on_click(cx.listener(move |shell, _, _, cx| {
                            shell.move_web_chat(index, target, cx);
                            cx.notify();
                        }))
                    })
            };
            let chosen = auto.as_ref().and_then(|auto| auto.models.iter().find(|(chat, _)| chat == id).map(|(_, model)| model.clone()));
            let expanded = self.expanded_chat.as_deref() == Some(id.as_str());
            let toggle_id = id.clone();
            let header = div()
                .flex()
                .items_center()
                .gap_3()
                .child(div().w(px(18.)).text_sm().font_weight(FontWeight::SEMIBOLD).text_color(col(MUTED)).child((index + 1).to_string()))
                .child(provider_mark(id, 26.))
                .child(
                    div()
                        .id(SharedString::from(format!("chat-models-{id}")))
                        .flex_1()
                        .min_w_0()
                        .flex()
                        .items_center()
                        .gap_2()
                        .cursor_pointer()
                        .child(div().text_sm().font_weight(FontWeight::MEDIUM).child(self.name_of(id)))
                        .child(div().min_w_0().overflow_hidden().text_size(px(13.)).text_color(col(MUTED)).child(chosen.as_deref().map(|model| model_label(id, model)).unwrap_or_else(|| "Fastest".into())))
                        .child(div().text_size(px(14.)).text_color(col(MUTED)).child(if expanded { IconName::ChevronUp } else { IconName::ChevronDown }))
                        .on_click(cx.listener(move |shell, _, _, cx| {
                            shell.expanded_chat = if shell.expanded_chat.as_deref() == Some(toggle_id.as_str()) { None } else { Some(toggle_id.clone()) };
                            cx.notify();
                        })),
                )
                .child(arrow("up", IconName::ArrowUp, index.checked_sub(1), cx))
                .child(arrow("down", IconName::ArrowDown, (index < last).then_some(index + 1), cx));
            let models: Vec<String> = self.status.as_ref().map(|status| status.models.iter().filter(|model| model.provider == *id).map(|model| model.id.clone()).collect()).unwrap_or_default();
            let choices = expanded.then(|| {
                let options = std::iter::once(None).chain(models.iter().cloned().map(Some)).map(|model| {
                    let active = model == chosen;
                    let label = model.as_deref().map(|model| model_label(id, model)).unwrap_or_else(|| "Fastest".into());
                    let chat = id.clone();
                    let key = model.clone().unwrap_or_else(|| "fastest".into());
                    chip(SharedString::from(format!("pick-{id}-{key}")), active).child(label).when(!self.busy, |this| {
                        this.on_click(cx.listener(move |shell, _, _, cx| {
                            shell.choose_web_model(chat.clone(), model.clone(), cx);
                            cx.notify();
                        }))
                    })
                });
                div()
                    .flex()
                    .flex_col()
                    .gap_2()
                    .pl(px(56.))
                    .child(div().flex().flex_wrap().gap_1().children(options))
                    .children(models.is_empty().then(|| muted("Run the API to list this chat's models.").text_size(px(13.))))
            });
            div().flex().flex_col().gap_2().px_3().py_2().rounded_xl().bg(col(CANVAS)).child(header).children(choices)
        }).collect();
        let agent_rows: Vec<Div> = auto.as_ref().map(|auto| auto.agents.clone()).unwrap_or_default().into_iter().map(|(name, on)| {
            let (title, description) = agent_option_text(&name);
            div()
                .flex()
                .items_center()
                .justify_between()
                .gap_4()
                .child(div().flex_1().min_w_0().flex().flex_col().gap_0p5().child(div().text_sm().font_weight(FontWeight::MEDIUM).child(title)).child(muted(description).text_size(px(13.))))
                .child(switch(SharedString::from(format!("agent-{name}")), on, !self.busy).when(!self.busy, |this| {
                    this.on_click(cx.listener(move |shell, _, _, cx| {
                        let name = name.clone();
                        shell.run_command(cx, move |cli| cli.set_agent_option(&name, !on));
                        cx.notify();
                    }))
                }))
        }).collect();
        div()
            .flex()
            .flex_col()
            .gap_4()
            .child(section("Theme", "Light, dark, or follow the system appearance.").child(theme_row))
            .child(section("Web chat order", "Auto tries the web chats from top to bottom, then the API models. Click a chat to pick the model it uses.").child(div().flex().flex_col().gap_2().children(order_rows).children(order.is_empty().then(|| muted("Loading…")))))
            .child(section("Coding agents", "Applied to requests from Claude Code, Codex, pi, OpenCode and other agents that send tools.").children(agent_rows))
            .into_any_element()
    }

    fn provider_tile(&self, row: &ProviderOverview, cx: &mut Context<Self>) -> Stateful<Div> {
        let live = self.live(&row.id);
        let state = activity(row, live);
        let id = row.id.clone();
        let badge = (!matches!(state, Activity::Active | Activity::NotConnected)).then(|| status_badge(state));
        let note = match state {
            Activity::NotConnected if row.kind == "api-key" => "Free API key".to_string(),
            _ => detail(row, live),
        };
        card()
            .id(SharedString::from(format!("tile-{}", row.id)))
            .w(px(self.tile_width))
            .flex_none()
            .h(px(88.))
            .px_4()
            .flex()
            .items_center()
            .gap_3()
            .cursor_pointer()
            .hover(|style| style.bg(col(SUBTLE)))
            .child(provider_mark(&row.id, 48.))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .gap_1()
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap_2()
                            .child(div().text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).truncate().child(self.name_of(&row.id)))
                            .when(state == Activity::Active, |this| this.child(div().size(px(8.)).flex_none().rounded_full().bg(col(GREEN)))),
                    )
                    .child(div().text_size(px(13.)).text_color(col(MUTED)).truncate().child(note)),
            )
            .children(badge)
            .on_click(cx.listener(move |shell, _, _, cx| {
                shell.selected_provider = Some(id.clone());
                shell.page = Page::Provider;
                shell.message = None;
                cx.notify();
            }))
    }

    fn key_badge(&self, account: &SavedAccount) -> Div {
        let state = self.status.as_ref().and_then(|status| status.accounts.iter().find(|state| state.account_id == account.id && state.provider == account.provider));
        let (activity, label) = match state.map(|state| state.status.as_str()) {
            Some("healthy") => (Activity::Active, "Healthy".to_string()),
            Some("cooldown") => (Activity::Degraded, "Cooling down".to_string()),
            Some("quota_exhausted") => (Activity::Degraded, "Quota exhausted".to_string()),
            Some(other) => (Activity::Inactive, other.replace('_', " ")),
            None => (Activity::Unknown, "Saved".to_string()),
        };
        labeled_badge(activity, label)
    }

    fn selected_row(&self) -> Option<&ProviderOverview> {
        let id = self.selected_provider.as_deref()?;
        self.overview.iter().find(|row| row.id == id)
    }

    fn render_provider_subtitle(&self, row: &ProviderOverview) -> Div {
        let live = self.live(&row.id);
        let state = activity(row, live);
        let text = if state == Activity::NotConnected { "No API key yet. Get a free key and paste it below.".to_string() } else { detail(row, live) };
        div().flex().items_center().gap_2().child(status_badge(state)).child(muted(text))
    }

    fn render_provider_actions(&self, row: &ProviderOverview, cx: &mut Context<Self>) -> Div {
        let state = activity(row, self.live(&row.id));
        div()
            .flex()
            .gap_2()
            .children(row.custom.then(|| {
                let id = row.id.clone();
                button("provider-remove-custom", "Remove provider", Some(IconName::Trash), Tone::Danger, !self.busy).when(!self.busy, |this| {
                    this.on_click(cx.listener(move |shell, _, _, cx| {
                        let id = id.clone();
                        shell.selected_provider = None;
                        shell.page = Page::Providers;
                        shell.run_key_command(cx, move |cli| cli.remove_custom(&id));
                        cx.notify();
                    }))
                })
            }))
            .children(row.url.clone().filter(|_| row.kind == "api-key" && !row.custom).map(|url| {
                button("provider-get-key", "Get API key", Some(IconName::ExternalLink), if state == Activity::NotConnected { Tone::Primary } else { Tone::Outline }, true).on_click(cx.listener(move |shell, _, _, cx| {
                    shell.open_link(&url);
                    cx.notify();
                }))
            }))
    }

    fn available_tile(&self, row: &ProviderOverview, cx: &mut Context<Self>) -> Stateful<Div> {
        let id = row.id.clone();
        card()
            .id(SharedString::from(format!("tile-{}", row.id)))
            .w(px(self.tile_width))
            .flex_none()
            .h(px(72.))
            .px_4()
            .flex()
            .items_center()
            .gap_3()
            .cursor_pointer()
            .hover(|style| style.bg(col(SUBTLE)))
            .child(provider_mark(&row.id, 40.))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .child(div().text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).truncate().child(self.name_of(&row.id)))
                    .child(div().text_size(px(13.)).text_color(col(FAINT)).child(if row.kind == "api-key" { "Free API key" } else { "Sign in" })),
            )
            .child(icon_bubble(IconName::Plus, 28.))
            .on_click(cx.listener(move |shell, _, _, cx| {
                shell.selected_provider = Some(id.clone());
                shell.page = Page::Provider;
                shell.message = None;
                cx.notify();
            }))
    }

    fn render_secret_banner(&self, cx: &mut Context<Self>) -> Option<Div> {
        if !self.registry_locked() {
            return None;
        }
        let locked_keyring = self.secret == SecretState::Locked;
        Some(
            card()
                .flex()
                .items_center()
                .justify_between()
                .gap_4()
                .p_5()
                .bg(col(WARNING_SOFT))
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap_1()
                        .child(section_title(if locked_keyring { "Saved keys are locked" } else { "API keys are locked" }))
                        .child(muted(if locked_keyring {
                            "The current encryption secret cannot open the saved keys. Unlock the system keyring, then check again. If the secret is lost, run bun run account init --reset in the project folder: it backs up the locked keys so you can add them again."
                        } else {
                            "Create an encryption secret in the system keyring so API keys can be saved. Restart the API afterwards."
                        })),
                )
                .child(if locked_keyring {
                    button("refresh-secret", if self.busy { "Checking…" } else { "Check again" }, Some(IconName::RefreshCw), Tone::Primary, !self.busy).when(!self.busy, |this| {
                        this.on_click(cx.listener(|shell, _, _, cx| {
                            shell.refresh(cx);
                        }))
                    })
                } else {
                    button("init-secret", "Create secret", Some(IconName::KeyRound), Tone::Primary, !self.busy).when(!self.busy, |this| {
                        this.on_click(cx.listener(|shell, _, _, cx| {
                            shell.run_command(cx, |cli| cli.init_secret());
                            cx.notify();
                        }))
                    })
                }),
        )
    }

    fn render_providers(&self, cx: &mut Context<Self>) -> AnyElement {
        let mut ready = Vec::new();
        let mut available = Vec::new();
        for row in &self.overview {
            if activity(row, self.live(&row.id)) == Activity::NotConnected {
                available.push(self.available_tile(row, cx));
            } else {
                ready.push(self.provider_tile(row, cx));
            }
        }
        let heading = |title: &'static str, note: String| {
            div().flex().items_baseline().gap_3().child(section_title(title)).child(div().text_size(px(14.)).text_color(col(FAINT)).child(note))
        };
        let ready_count = ready.len();
        let available_count = available.len();
        div()
            .flex()
            .flex_col()
            .gap_8()
            .children(self.render_secret_banner(cx))
            .children((ready_count > 0).then(|| {
                div().flex().flex_col().gap_4().child(heading("Connected", ready_count.to_string())).child(div().flex().flex_wrap().gap_4().children(ready))
            }))
            .children((available_count > 0).then(|| {
                div()
                    .flex()
                    .flex_col()
                    .gap_4()
                    .child(heading("Add a provider", "Free keys take a minute. Pick one to paste its key.".into()))
                    .child(div().flex().flex_wrap().gap_4().children(available))
            }))
            .children(self.overview.is_empty().then(|| empty_state(IconName::LayoutGrid, "Loading providers", "The list appears in a moment.")))
            .child(
                card()
                    .p_6()
                    .flex()
                    .flex_col()
                    .gap_3()
                    .child(section_title("Your own provider"))
                    .child(muted("Any OpenAI-compatible API: Ollama, LM Studio, vLLM, a company proxy. Use https://, or http:// for localhost. Its models show up as name/model and join auto as a fallback.").text_size(px(13.)))
                    .child(div().flex().gap_3().when(self.compact, |this| this.flex_col()).child(div().flex_1().child(Input::new(&self.custom_name))).child(div().flex_1().child(Input::new(&self.custom_url))))
                    .child(Input::new(&self.custom_key))
                    .child(div().flex().justify_end().child(button("add-custom", if self.busy { "Working…" } else { "Add provider" }, Some(IconName::Plus), Tone::Primary, !self.busy).when(!self.busy, |this| {
                        this.on_click(cx.listener(|shell, _, window, cx| {
                            shell.add_custom_provider(window, cx);
                            cx.notify();
                        }))
                    }))),
            )
            .into_any_element()
    }

    fn render_home(&self, cx: &mut Context<Self>) -> AnyElement {
        let online = self.health == Health::Online;
        let (title, note) = match self.health {
            Health::Online if self.external() => ("Your gateway is running", "It was started outside the app. Point Claude Code, Codex, OpenCode or any OpenAI client at this address."),
            Health::Online => ("Your gateway is running", "Point Claude Code, Codex, OpenCode or any OpenAI client at this address."),
            Health::Starting => ("Starting your gateway…", "This takes a few seconds."),
            Health::Stopped => ("Your gateway is stopped", "Run it, then point Claude Code, Codex, OpenCode or any OpenAI client at this address."),
        };
        let address = self.api_url();
        let hero = card()
            .p_6()
            .flex()
            .items_center()
            .gap_5()
            .when(self.compact, |this| this.flex_col().items_start())
            .child(
                div()
                    .size(px(64.))
                    .flex_none()
                    .flex()
                    .items_center()
                    .justify_center()
                    .rounded_full()
                    .bg(col(if online { SUCCESS_SOFT } else { NEUTRAL_SOFT }))
                    .text_color(col(if online { GREEN } else { MUTED }))
                    .text_size(px(28.))
                    .child(IconName::Zap),
            )
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .gap_1()
                    .child(div().text_size(px(22.)).line_height(px(28.)).font_weight(FontWeight::BOLD).child(title))
                    .child(muted(note))
                    .child(
                        div()
                            .id("hero-url")
                            .mt_2()
                            .flex()
                            .items_center()
                            .gap_2()
                            .self_start()
                            .h(px(34.))
                            .px_3p5()
                            .rounded_full()
                            .bg(col(NEUTRAL_SOFT))
                            .cursor_pointer()
                            .hover(|style| style.bg(col(HOVER)))
                            .child(data(if self.copied { "Copied to clipboard".to_string() } else { address }).text_color(col(TEXT)))
                            .child(div().text_size(px(14.)).text_color(col(MUTED)).child(if self.copied { IconName::Check } else { IconName::Copy }))
                            .on_click(cx.listener(|shell, _, _, cx| {
                                shell.copy_url(cx);
                                cx.notify();
                            })),
                    ),
            )
            .child(self.render_gateway_toggle(cx));
        let mut tiles = Vec::new();
        for row in self.overview.iter().filter(|row| activity(row, self.live(&row.id)) != Activity::NotConnected) {
            tiles.push(self.provider_tile(row, cx));
        }
        let see_all = |id: &'static str, label: &'static str, page: Page, cx: &mut Context<Self>| {
            div()
                .id(id)
                .flex()
                .items_center()
                .gap_1()
                .text_size(px(14.))
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(col(PRIMARY))
                .cursor_pointer()
                .hover(|style| style.opacity(0.8))
                .child(label)
                .child(div().text_size(px(16.)).child(IconName::ChevronRight))
                .on_click(cx.listener(move |shell, _, _, cx| {
                    shell.page = page;
                    cx.notify();
                }))
        };
        let providers = if tiles.is_empty() {
            empty_state(IconName::Plug, "Connect your first provider", "Add a free API key or your DeepSeek token. It takes a minute.").child(
                div().mt_3().child(button("home-add-provider", "Add a provider", Some(IconName::Plus), Tone::Primary, true).on_click(cx.listener(|shell, _, _, cx| {
                    shell.page = Page::Providers;
                    cx.notify();
                }))),
            )
        } else {
            div().flex().flex_wrap().gap_4().children(tiles)
        };
        let recent: Vec<RequestLog> = self.status.as_ref().map(|status| status.requests.iter().take(5).cloned().collect()).unwrap_or_default();
        let now = now_ms();
        let recent_rows = recent.iter().map(|request| {
            table_row()
                .gap_3()
                .child(provider_mark(&request.provider, 28.))
                .child(div().flex_1().min_w_0().flex().flex_col().child(div().truncate().child(request.model.clone())).child(div().text_size(px(13.)).text_color(col(MUTED)).child(self.name_of(&request.provider))))
                .child(data(request.latency_ms.map(|ms| duration_label(ms as i64)).unwrap_or_else(|| "—".into())))
                .child(div().w(px(90.)).flex().justify_end().child(data(relative_time(request.created_at, now))))
                .when(request.status != "success", |this| this.child(labeled_badge(Activity::Inactive, "Failed")))
        });
        div()
            .flex()
            .flex_col()
            .gap_8()
            .child(hero)
            .children(self.render_secret_banner(cx))
            .children(self.status.as_ref().map(|status| self.render_request_stats(status)))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap_4()
                    .child(div().flex().items_center().justify_between().child(section_title("Your providers")).child(see_all("home-all-providers", "All providers", Page::Providers, cx)))
                    .child(providers),
            )
            .children((!recent.is_empty()).then(|| {
                div()
                    .flex()
                    .flex_col()
                    .gap_4()
                    .child(div().flex().items_center().justify_between().child(section_title("Recent requests")).child(see_all("home-all-requests", "All requests", Page::Requests, cx)))
                    .child(card().overflow_hidden().children(recent_rows))
            }))
            .into_any_element()
    }

    fn render_request_stats(&self, status: &GatewayStatus) -> Div {
        let summary = summarize_requests(&status.requests);
        let online = status.providers.iter().filter(|provider| provider.available).count();
        div()
            .flex()
            .flex_wrap()
            .gap_4()
            .child(stat_tile("Requests", summary.total.to_string(), None))
            .child(stat_tile("Success rate", summary.success_percent.map(|percent| format!("{percent}%")).unwrap_or_else(|| "—".into()), None))
            .child(stat_tile("Median first answer", summary.median_latency_ms.map(duration_label).unwrap_or_else(|| "—".into()), None))
            .child(stat_tile("Providers online", format!("{online}"), Some((format!("of {}", status.providers.len()), MUTED))))
    }

    fn render_requests(&self, cx: &mut Context<Self>) -> AnyElement {
        let Some(status) = &self.status else {
            return empty_state(IconName::Activity, "No requests yet", "Run the API and point a client at it. Every request and where it was routed shows up here.").into_any_element();
        };
        let compact = self.compact;
        let now = now_ms();
        let mut providers: Vec<(String, usize)> = Vec::new();
        for request in &status.requests {
            match providers.iter_mut().find(|(id, _)| *id == request.provider) {
                Some((_, count)) => *count += 1,
                None => providers.push((request.provider.clone(), 1)),
            }
        }
        let filter = self.request_filter.clone().filter(|id| providers.iter().any(|(provider, _)| provider == id));
        let pill = |id: Option<String>, label: String, count: usize, cx: &mut Context<Self>| {
            let active = filter == id;
            let key = id.clone().unwrap_or_else(|| "all".into());
            chip(SharedString::from(format!("filter-{key}")), active)
                .children(id.as_deref().map(|provider| provider_mark(provider, 16.)))
                .child(label)
                .child(data(count.to_string()).text_size(px(11.)).text_color(col(FAINT)))
                .on_click(cx.listener(move |shell, _, _, cx| {
                    shell.request_filter = id.clone();
                    cx.notify();
                }))
        };
        let pills: Vec<_> = std::iter::once(pill(None, "All".into(), status.requests.len(), cx))
            .chain(providers.iter().map(|(id, count)| pill(Some(id.clone()), self.name_of(id).to_string(), *count, cx)))
            .collect();
        let visible: Vec<_> = status.requests.iter().filter(|request| filter.as_deref().is_none_or(|id| request.provider == id)).take(50).collect();
        let columns: Vec<(&'static str, f32)> = if compact {
            vec![("Time", 90.), ("Model", 0.), ("Status", 120.)]
        } else {
            vec![("Time", 110.), ("Provider", 150.), ("Model", 0.), ("Latency", 100.), ("Status", 130.)]
        };
        let rows = visible.iter().flat_map(|request| {
            let ok = request.status == "success";
            let open = self.open_request.as_ref().is_some_and(|(at, model)| *at == request.created_at && *model == request.model);
            let clicked = (*request).clone();
            let row = table_row()
                .id(SharedString::from(format!("request-{}-{}", request.created_at, request.model)))
                .cursor_pointer()
                .hover(|style| style.bg(col(HOVER)))
                .when(open, |this| this.bg(col(CANVAS)))
                .on_click(cx.listener(move |shell, _, _, cx| {
                    shell.toggle_request(&clicked, cx);
                    cx.notify();
                }))
                .child(cell(if compact { 90. } else { 110. }).child(data(relative_time(request.created_at, now))))
                .when(!compact, |this| {
                    this.child(cell(150.).flex().items_center().gap_2().child(provider_mark(&request.provider, 20.)).child(self.name_of(&request.provider).to_string()))
                })
                .child(
                    cell(0.)
                        .flex()
                        .flex_col()
                        .child(
                            div()
                                .flex()
                                .items_center()
                                .gap_2()
                                .when(compact, |this| this.child(provider_mark(&request.provider, 18.)))
                                .child(request.model.clone()),
                        )
                        .children(request.error.clone().map(|error| div().text_size(px(13.)).text_color(col(RED)).child(error.chars().take(120).collect::<String>()))),
                )
                .when(!compact, |this| {
                    this.child(cell(100.).child(data(request.latency_ms.map(|ms| duration_label(ms as i64)).unwrap_or_else(|| "—".into()))))
                })
                .child(cell(if compact { 120. } else { 130. }).flex().when(!ok, |this| this.child(labeled_badge(Activity::Inactive, "Failed"))));
            std::iter::once(row.into_any_element()).chain(open.then(|| self.render_decision().into_any_element()))
        });
        div()
            .flex()
            .flex_col()
            .gap_5()
            .child(self.render_request_stats(status))
            .child(div().flex().flex_wrap().gap_1().children(pills))
            .child(
                card()
                    .overflow_hidden()
                    .child(table_header(&columns))
                    .children(rows)
                    .children(visible.is_empty().then(|| table_row().child(muted("No requests yet")))),
            )
            .child(muted(format!("Showing {} requests", visible.len())).text_size(px(13.)))
            .into_any_element()
    }
}

fn main() {
    gpui_kit::application().with_assets(assets::AppAssets).run(|cx| {
        gpui_kit::init(cx);
        Theme::change(ThemeMode::Light, None, cx);
        if let Err(error) = cx.text_system().add_fonts(assets::fonts()) {
            eprintln!("Failed to load fonts: {error}");
        }
        Theme::global_mut(cx).font_family = assets::FONT_FAMILY.into();
        let bounds = Bounds::centered(None, size(px(1180.), px(760.)), cx);
        cx.on_window_closed(|cx, _| cx.quit()).detach();
        cx.spawn(async move |cx| {
            let options = WindowOptions {
                titlebar: Some(TitlebarOptions { title: Some("Switchyard".into()), ..Default::default() }),
                window_bounds: Some(WindowBounds::Windowed(bounds)),
                app_id: Some(APP_ID.into()),
                ..Default::default()
            };
            cx.open_window(options, |window, cx| {
                let view = cx.new(|cx| Shell::new(window, cx));
                cx.new(|cx| Root::new(view, window, cx))
            })
            .expect("failed to open window");
        })
        .detach();
    });
}

#[cfg(test)]
mod tests {
    use super::{start_view, tile_width, Page};

    #[test]
    fn fills_each_row_of_provider_tiles() {
        let width = tile_width(1230., false);
        let content = 1230. - 244. - 80.;
        let columns = ((content + 16.) / (width + 16.)).round();
        assert!(width >= 220.);
        assert!((columns * width + (columns - 1.) * 16. - content).abs() <= columns);
        assert_eq!(tile_width(300., true), 220.);
    }

    #[test]
    fn opens_the_page_named_in_the_environment() {
        assert!(matches!(start_view(None), (Page::Home, None)));
        assert!(matches!(start_view(Some("settings")), (Page::Settings, None)));
        assert!(matches!(start_view(Some("api-keys")), (Page::Providers, None)));
        assert!(matches!(start_view(Some("requests")), (Page::Requests, None)));
        assert!(matches!(start_view(Some("accounts")), (Page::Home, None)));
        assert!(matches!(start_view(Some("provider:nvidia")), (Page::Provider, Some(id)) if id == "nvidia"));
        assert!(matches!(start_view(Some("provider:")), (Page::Home, None)));
        assert!(matches!(start_view(Some("nonsense")), (Page::Home, None)));
    }
}
