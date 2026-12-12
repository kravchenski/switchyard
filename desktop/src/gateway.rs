use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

const STOP_GRACE: Duration = Duration::from_secs(5);

#[derive(Clone, Debug)]
pub struct GatewayConfig {
    pub root: PathBuf,
    pub port: u16,
    pub program: String,
    pub args: Vec<String>,
}

pub const GATEWAY_SIDECAR: &str = "freeapi-gateway";
const APP_DIR: &str = "Free AI Gateway";

pub fn sidecar(dir: &Path, name: &str) -> PathBuf {
    dir.join(format!("{name}{}", std::env::consts::EXE_SUFFIX))
}

pub fn installed_sidecar(exe_dir: Option<&Path>) -> Option<PathBuf> {
    let gateway = sidecar(exe_dir?, GATEWAY_SIDECAR);
    gateway.is_file().then_some(gateway)
}

pub fn app_data_dir(env: impl Fn(&str) -> Option<String>) -> Option<PathBuf> {
    let non_empty = |name: &str| env(name).filter(|value| !value.is_empty()).map(PathBuf::from);
    if cfg!(windows) {
        non_empty("APPDATA").map(|dir| dir.join(APP_DIR))
    } else if cfg!(target_os = "macos") {
        non_empty("HOME").map(|home| home.join("Library/Application Support").join(APP_DIR))
    } else {
        non_empty("XDG_DATA_HOME")
            .or_else(|| non_empty("HOME").map(|home| home.join(".local/share")))
            .map(|dir| dir.join("free-ai-gateway"))
    }
}

impl GatewayConfig {
    pub fn from_env() -> Self {
        let root = resolve_root(
            std::env::var_os("FREEAPI_ROOT").map(PathBuf::from),
            std::env::current_dir().ok(),
        );
        let port = std::env::var("UNIFIED_PORT")
            .ok()
            .and_then(|value| value.parse().ok())
            .unwrap_or(3260);
        let explicit_root = std::env::var_os("FREEAPI_ROOT").is_some();
        let exe = std::env::current_exe().ok();
        let installed = (!explicit_root).then(|| installed_sidecar(exe.as_deref().and_then(Path::parent))).flatten();
        if let (Some(gateway), Some(data)) = (installed, app_data_dir(|name| std::env::var(name).ok())) {
            let _ = fs::create_dir_all(&data);
            return Self {
                root: data,
                port,
                program: gateway.to_string_lossy().into(),
                args: Vec::new(),
            };
        }
        let program = std::env::var("BUN_PATH").unwrap_or_else(|_| "bun".into());
        Self {
            root,
            port,
            program,
            args: vec!["run".into(), SERVER_ENTRY.into()],
        }
    }

    pub fn base_url(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }
}

const SERVER_ENTRY: &str = "src/unified/server.ts";

pub fn resolve_root(explicit: Option<PathBuf>, cwd: Option<PathBuf>) -> PathBuf {
    explicit
        .or_else(|| cwd.filter(|dir| dir.join(SERVER_ENTRY).is_file()))
        .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(".."))
}

pub struct Gateway {
    pub config: GatewayConfig,
    child: Option<Child>,
}

impl Gateway {
    pub fn new(config: GatewayConfig) -> Self {
        Self { config, child: None }
    }

    pub fn is_running(&mut self) -> bool {
        match self.child.as_mut().map(Child::try_wait) {
            Some(Ok(None)) => true,
            Some(_) => {
                self.child = None;
                false
            }
            None => false,
        }
    }

    pub fn start(&mut self) -> std::io::Result<()> {
        if self.is_running() {
            return Ok(());
        }
        let logs = self.config.root.join("logs");
        fs::create_dir_all(&logs)?;
        let log = File::create(logs.join("desktop-gateway.log"))?;
        let child = Command::new(&self.config.program)
            .args(&self.config.args)
            .current_dir(&self.config.root)
            .env("UNIFIED_PORT", self.config.port.to_string())
            .env("HOST", "127.0.0.1")
            .stdin(Stdio::null())
            .stdout(log.try_clone()?)
            .stderr(log)
            .spawn()?;
        self.child = Some(child);
        Ok(())
    }

    pub fn stop(&mut self) {
        if let Some(mut child) = self.child.take() {
            let _ = terminate(child.id());
            let deadline = Instant::now() + STOP_GRACE;
            while Instant::now() < deadline {
                if matches!(child.try_wait(), Ok(Some(_))) {
                    return;
                }
                std::thread::sleep(Duration::from_millis(100));
            }
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

impl Drop for Gateway {
    fn drop(&mut self) {
        self.stop();
    }
}

pub fn terminate(pid: u32) -> Result<(), String> {
    let status = if cfg!(windows) {
        Command::new("taskkill").args(["/PID", &pid.to_string(), "/T", "/F"]).stdout(Stdio::null()).stderr(Stdio::null()).status()
    } else {
        Command::new("kill").args(["-TERM", &pid.to_string()]).stdout(Stdio::null()).stderr(Stdio::null()).status()
    };
    match status {
        Ok(status) if status.success() => Ok(()),
        Ok(status) => Err(format!("Could not stop process {pid} ({status})")),
        Err(error) => Err(format!("Could not stop process {pid}: {error}")),
    }
}

#[derive(serde::Deserialize)]
struct Health {
    pid: Option<u32>,
}

pub fn gateway_pid(base_url: &str) -> Result<u32, String> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(2)))
        .build()
        .into();
    let health: Health = agent
        .get(format!("{base_url}/health"))
        .call()
        .map_err(|error| error.to_string())?
        .body_mut()
        .read_json()
        .map_err(|error| error.to_string())?;
    health.pid.ok_or_else(|| "This gateway is too old to be stopped from the app; stop it in its terminal".to_string())
}

pub fn stop_external(link: &Link) -> Result<u32, String> {
    let proved = || link.key_path.as_deref().is_some_and(|path| verify_gateway(&link.base_url, path).is_ok());
    let refused = || format!("Another program is answering on port {}; Switchyard did not stop it", link.port);
    if !proved() {
        return Err(refused());
    }
    let pid = gateway_pid(&link.base_url)?;
    if !proved() {
        return Err(refused());
    }
    if pid == std::process::id() {
        return Err("Refusing to stop the app itself".into());
    }
    terminate(pid).map(|()| pid)
}

fn url_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || b"-._~:/?#@!$()*+,;=%".contains(&byte)
}

fn percent_escapes_ok(url: &str) -> bool {
    let bytes = url.as_bytes();
    bytes
        .iter()
        .enumerate()
        .filter(|(_, byte)| **byte == b'%')
        .all(|(index, _)| bytes.get(index + 1..index + 3).is_some_and(|hex| hex.iter().all(u8::is_ascii_hexdigit)))
}

pub fn safe_web_url(url: &str) -> Option<String> {
    let (local_only, rest) = match url.strip_prefix("https://") {
        Some(rest) => (false, rest),
        None => (true, url.strip_prefix("http://")?),
    };
    if !url.bytes().all(url_byte) || !percent_escapes_ok(url) {
        return None;
    }
    let authority = &rest[..rest.find(['/', '?', '#']).unwrap_or(rest.len())];
    let (host, port) = match authority.split_once(':') {
        Some((host, port)) => (host, Some(port)),
        None => (authority, None),
    };
    let host_ok = !host.is_empty() && host.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'.');
    let port_ok = port.is_none_or(|port| !port.is_empty() && port.bytes().all(|byte| byte.is_ascii_digit()));
    let local = host == "127.0.0.1" || host.eq_ignore_ascii_case("localhost");
    (host_ok && port_ok && (local || !local_only)).then(|| url.to_string())
}

fn browser_command(url: &str) -> Command {
    if cfg!(windows) {
        let windows = std::env::var_os("SystemRoot").map(PathBuf::from).unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
        let mut command = Command::new(windows.join("System32").join("rundll32.exe"));
        command.args(["url.dll,FileProtocolHandler", url]);
        command
    } else if cfg!(target_os = "macos") {
        let mut command = Command::new("open");
        command.arg(url);
        command
    } else {
        let mut command = Command::new("xdg-open");
        command.arg(url);
        command
    }
}

pub fn open_in_browser(url: &str) -> Result<(), String> {
    let url = safe_web_url(url).ok_or_else(|| "Only https links can be opened".to_string())?;
    browser_command(&url)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open {url}: {error}"))
}

pub const INSTANCE_KEY_FILE: &str = "instance.key";

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Platform {
    Linux,
    MacOs,
    Windows,
}

impl Platform {
    pub fn current() -> Self {
        if cfg!(windows) {
            Platform::Windows
        } else if cfg!(target_os = "macos") {
            Platform::MacOs
        } else {
            Platform::Linux
        }
    }
}

pub fn instance_key_path_for(platform: Platform, gateway_root: &Path, env: impl Fn(&str) -> Option<String>, os_home: Option<PathBuf>) -> Option<PathBuf> {
    let non_empty = |name: &str| env(name).filter(|value| !value.is_empty()).map(PathBuf::from);
    if let Some(secret) = non_empty("ACCOUNTS_SECRET_FILE") {
        let secret = gateway_root.join(secret);
        return Some(secret.parent().unwrap_or(gateway_root).join(INSTANCE_KEY_FILE));
    }
    let home = non_empty("HOME").or_else(|| non_empty("USERPROFILE")).or(os_home);
    let dir = match platform {
        Platform::Linux => non_empty("XDG_CONFIG_HOME").or_else(|| home.map(|home| home.join(".config")))?.join("free-ai-gateway"),
        Platform::MacOs => home?.join("Library").join("Application Support").join(APP_DIR),
        Platform::Windows => non_empty("APPDATA").or_else(|| home.map(|home| home.join("AppData").join("Roaming")))?.join(APP_DIR),
    };
    Some(dir.join(INSTANCE_KEY_FILE))
}

pub fn instance_key_path(gateway_root: &Path) -> Option<PathBuf> {
    let dotenv = fs::read_to_string(gateway_root.join(".env")).unwrap_or_default();
    let env = |name: &str| crate::status::setting_from(name, std::env::var(name).ok(), &dotenv);
    instance_key_path_for(Platform::current(), gateway_root, env, std::env::home_dir())
}

fn read_instance_key(key_path: &Path) -> Result<Vec<u8>, String> {
    let text = fs::read_to_string(key_path).map_err(|error| format!("Could not read the gateway instance key: {error}"))?;
    let text = text.trim();
    crate::crypto::from_hex(text)
        .filter(|key| key.len() == 32)
        .ok_or_else(|| "The gateway instance key is not 64 hex characters".to_string())
}

#[derive(serde::Deserialize)]
struct InstanceProof {
    proof: String,
}

pub fn verify_gateway(base_url: &str, key_path: &Path) -> Result<(), String> {
    let key = read_instance_key(key_path)?;
    let challenge = crate::crypto::random_bytes::<32>()?;
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(2)))
        .build()
        .into();
    let answer: InstanceProof = agent
        .get(format!("{base_url}/v1/gateway/instance?challenge={}", crate::crypto::to_hex(&challenge)))
        .call()
        .map_err(|error| error.to_string())?
        .body_mut()
        .read_json()
        .map_err(|error| error.to_string())?;
    let expected = crate::crypto::hmac_sha256(&key, &challenge);
    let proof = crate::crypto::from_hex(&answer.proof).unwrap_or_default();
    if crate::crypto::same_bytes(&proof, &expected) { Ok(()) } else { Err("The gateway did not prove it is this Switchyard".into()) }
}

#[derive(Clone, Debug)]
pub struct Link {
    pub base_url: String,
    pub api_key: Option<String>,
    port: u16,
    key_path: Option<PathBuf>,
}

impl Link {
    pub fn new(base_url: String, port: u16, api_key: Option<String>, key_path: Option<PathBuf>) -> Self {
        Self { base_url, api_key, port, key_path }
    }

    pub fn ensure_trusted(&self) -> Result<(), String> {
        check_health(&self.base_url).map_err(|_| "The gateway is not running. Start it first.".to_string())?;
        let proved = self.key_path.as_deref().is_some_and(|path| verify_gateway(&self.base_url, path).is_ok());
        if !proved {
            return Err(format!("Another program is answering on port {}; Switchyard did not send your keys", self.port));
        }
        Ok(())
    }

    pub fn authorize<B>(&self, request: ureq::RequestBuilder<B>) -> Result<ureq::RequestBuilder<B>, String> {
        match &self.api_key {
            Some(key) => {
                self.ensure_trusted()?;
                Ok(request.header("authorization", format!("Bearer {key}")))
            }
            None => Ok(request),
        }
    }
}

pub fn check_health(base_url: &str) -> Result<(), String> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(2)))
        .build()
        .into();
    agent
        .get(format!("{base_url}/health"))
        .call()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::thread;

    fn config(program: &str, args: &[&str], port: u16) -> GatewayConfig {
        GatewayConfig {
            root: std::env::temp_dir().join("freeapi-desktop-test"),
            port,
            program: program.into(),
            args: args.iter().map(|arg| arg.to_string()).collect(),
        }
    }

    #[cfg(unix)]
    #[test]
    fn starts_and_stops_the_gateway_process() {
        let mut gateway = Gateway::new(config("sleep", &["30"], 0));
        assert!(!gateway.is_running());
        gateway.start().unwrap();
        assert!(gateway.is_running());
        gateway.stop();
        assert!(!gateway.is_running());
    }

    #[cfg(unix)]
    #[test]
    fn notices_when_the_process_exits_on_its_own() {
        let mut gateway = Gateway::new(config("true", &[], 0));
        gateway.start().unwrap();
        thread::sleep(Duration::from_millis(300));
        assert!(!gateway.is_running());
    }

    #[test]
    fn resolves_the_repository_root() {
        let repo = std::env::temp_dir().join(format!("freeapi-root-test-{}", std::process::id()));
        std::fs::create_dir_all(repo.join("src/unified")).unwrap();
        std::fs::write(repo.join(SERVER_ENTRY), "").unwrap();
        let elsewhere = std::env::temp_dir();

        assert_eq!(resolve_root(Some("/explicit".into()), Some(repo.clone())), PathBuf::from("/explicit"));
        assert_eq!(resolve_root(None, Some(repo.clone())), repo);
        assert_eq!(
            resolve_root(None, Some(elsewhere)),
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..")
        );
        std::fs::remove_dir_all(repo).unwrap();
    }

    #[test]
    fn finds_sidecars_next_to_the_installed_app() {
        let dir = std::env::temp_dir().join(format!("freeapi-sidecar-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(installed_sidecar(Some(&dir)), None);
        std::fs::write(sidecar(&dir, GATEWAY_SIDECAR), "").unwrap();
        assert_eq!(installed_sidecar(Some(&dir)), Some(sidecar(&dir, GATEWAY_SIDECAR)));
        assert_eq!(installed_sidecar(None), None);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn keeps_installed_data_in_the_user_data_directory() {
        let env = |pairs: &'static [(&'static str, &'static str)]| move |name: &str| pairs.iter().find(|(key, _)| *key == name).map(|(_, value)| value.to_string());
        if cfg!(windows) {
            assert_eq!(app_data_dir(env(&[("APPDATA", "C:/Users/me/AppData/Roaming")])), Some(PathBuf::from("C:/Users/me/AppData/Roaming/Free AI Gateway")));
        } else if cfg!(target_os = "macos") {
            assert_eq!(app_data_dir(env(&[("HOME", "/Users/me")])), Some(PathBuf::from("/Users/me/Library/Application Support/Free AI Gateway")));
        } else {
            assert_eq!(app_data_dir(env(&[("HOME", "/home/me")])), Some(PathBuf::from("/home/me/.local/share/free-ai-gateway")));
            assert_eq!(app_data_dir(env(&[("HOME", "/home/me"), ("XDG_DATA_HOME", "/data")])), Some(PathBuf::from("/data/free-ai-gateway")));
        }
        assert_eq!(app_data_dir(env(&[])), None);
    }

    #[test]
    fn reports_start_errors_for_a_missing_program() {
        let mut gateway = Gateway::new(config("freeapi-missing-binary", &[], 0));
        assert!(gateway.start().is_err());
        assert!(!gateway.is_running());
    }

    #[test]
    fn checks_health_over_http() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buffer = [0u8; 1024];
            let _ = stream.read(&mut buffer);
            let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok");
        });
        assert!(check_health(&format!("http://127.0.0.1:{port}")).is_ok());
    }

    fn serve_once(body: &'static str) -> u16 {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buffer = [0u8; 1024];
            let _ = stream.read(&mut buffer);
            let response = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
            let _ = stream.write_all(response.as_bytes());
        });
        port
    }

    #[test]
    fn reads_the_gateway_pid_from_health() {
        let port = serve_once(r#"{"status":"ok","service":"unified","pid":4242}"#);
        assert_eq!(gateway_pid(&format!("http://127.0.0.1:{port}")), Ok(4242));
        let old = serve_once(r#"{"status":"ok","service":"unified"}"#);
        assert!(gateway_pid(&format!("http://127.0.0.1:{old}")).unwrap_err().contains("too old"));
    }

    #[cfg(unix)]
    #[test]
    fn terminates_a_process_gracefully() {
        let mut child = Command::new("sleep").arg("30").spawn().unwrap();
        terminate(child.id()).unwrap();
        let status = child.wait().unwrap();
        assert!(!status.success());
        assert!(terminate(child.id()).is_err());
    }

    #[test]
    fn opens_only_https_links() {
        assert_eq!(open_in_browser("http://example.com"), Err("Only https links can be opened".into()));
        assert_eq!(open_in_browser("javascript:alert(1)"), Err("Only https links can be opened".into()));
        assert_eq!(open_in_browser("https://x&calc"), Err("Only https links can be opened".into()));
    }

    #[test]
    fn accepts_plain_web_links() {
        for url in [
            "https://build.nvidia.com/settings/api-keys",
            "https://github.com/kravchenski/switchyard/releases/tag/v1.2.3",
            "https://example.com:8443/a?b=c#d",
            "https://example.com/My%20Key",
            "http://127.0.0.1:3260/v1",
            "http://localhost/docs",
        ] {
            assert_eq!(safe_web_url(url).as_deref(), Some(url));
        }
    }

    #[test]
    fn refuses_links_that_a_shell_could_run() {
        for url in [
            "https://x&powershell -enc AAAA",
            "https://x&calc",
            "https://example.com/|calc",
            "https://example.com/\"&calc&\"",
            "https://example.com/'calc'",
            "https://example.com/^&calc",
            "https://example.com/<a>",
            "https://example.com/%",
            "https://example.com/%zz",
            "https://example.com/%4",
            "https://example.com/a b",
            "https://example.com/a\tb",
            "https://example.com/a\nb",
            "https://example.com\\@evil",
            "https://example.com/%USERPROFILE%",
            "https://exämple.com",
            "https://",
            "https:///path",
            "https://user@evil.com",
            "https://example.com:",
            "https://example.com:80x",
            "http://example.com",
            "http://localhost.evil.com",
            "http://127.0.0.1@evil.com",
            "HTTPS://example.com",
            "file:///C:/Windows/System32/calc.exe",
            "javascript:alert(1)",
            "",
        ] {
            assert_eq!(safe_web_url(url), None, "{url}");
        }
    }

    #[test]
    fn opens_links_without_a_command_shell() {
        let command = browser_command("https://example.com/a");
        let args: Vec<_> = command.get_args().collect();
        assert_eq!(args.last().copied(), Some(std::ffi::OsStr::new("https://example.com/a")));
        let program = Path::new(command.get_program()).file_name().unwrap().to_string_lossy().to_lowercase();
        assert!(!program.starts_with("cmd"), "{program}");
        if cfg!(windows) {
            assert_eq!(program, "rundll32.exe");
            assert_eq!(args, ["url.dll,FileProtocolHandler", "https://example.com/a"]);
        }
    }

    #[test]
    fn reports_unreachable_gateways() {
        let port = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
        assert!(check_health(&format!("http://127.0.0.1:{port}")).is_err());
    }

    fn lookup(pairs: &'static [(&'static str, &'static str)]) -> impl Fn(&str) -> Option<String> {
        move |name: &str| pairs.iter().find(|(key, _)| *key == name).map(|(_, value)| value.to_string())
    }

    #[test]
    fn finds_the_instance_key_next_to_the_accounts_secret() {
        let root = Path::new("/gateway");
        let path = |pairs: &'static [(&'static str, &'static str)]| instance_key_path_for(Platform::Linux, root, lookup(pairs), None);
        assert_eq!(path(&[("ACCOUNTS_SECRET_FILE", "/vault/secret.key"), ("HOME", "/home/me")]), Some(PathBuf::from("/vault/instance.key")));
        assert_eq!(path(&[("ACCOUNTS_SECRET_FILE", "data/secret.key")]), Some(PathBuf::from("/gateway/data/instance.key")));
        assert_eq!(path(&[("ACCOUNTS_SECRET_FILE", "secret.key")]), Some(PathBuf::from("/gateway/instance.key")));
        assert_eq!(path(&[("ACCOUNTS_SECRET_FILE", ""), ("HOME", "/home/me")]), Some(PathBuf::from("/home/me/.config/free-ai-gateway/instance.key")));
    }

    #[test]
    fn finds_the_instance_key_in_the_linux_config_directory() {
        let root = Path::new("/gateway");
        let path = |pairs: &'static [(&'static str, &'static str)], os_home: Option<PathBuf>| instance_key_path_for(Platform::Linux, root, lookup(pairs), os_home);
        assert_eq!(path(&[("HOME", "/home/me")], None), Some(PathBuf::from("/home/me/.config/free-ai-gateway/instance.key")));
        assert_eq!(path(&[("HOME", "/home/me"), ("XDG_CONFIG_HOME", "/cfg")], None), Some(PathBuf::from("/cfg/free-ai-gateway/instance.key")));
        assert_eq!(path(&[("USERPROFILE", "/profile")], None), Some(PathBuf::from("/profile/.config/free-ai-gateway/instance.key")));
        assert_eq!(path(&[], Some(PathBuf::from("/os-home"))), Some(PathBuf::from("/os-home/.config/free-ai-gateway/instance.key")));
        assert_eq!(path(&[], None), None);
    }

    #[test]
    fn finds_the_instance_key_in_the_macos_application_support_directory() {
        let path = instance_key_path_for(Platform::MacOs, Path::new("/gateway"), lookup(&[("HOME", "/Users/me"), ("XDG_CONFIG_HOME", "/cfg")]), None);
        assert_eq!(path, Some(PathBuf::from("/Users/me/Library/Application Support/Free AI Gateway/instance.key")));
        assert_eq!(instance_key_path_for(Platform::MacOs, Path::new("/gateway"), lookup(&[]), None), None);
    }

    #[test]
    fn finds_the_instance_key_in_the_windows_roaming_directory() {
        let root = Path::new("/gateway");
        let roaming = instance_key_path_for(Platform::Windows, root, lookup(&[("APPDATA", "/roaming"), ("USERPROFILE", "/profile")]), None);
        assert_eq!(roaming, Some(PathBuf::from("/roaming").join("Free AI Gateway").join("instance.key")));
        let profile = instance_key_path_for(Platform::Windows, root, lookup(&[("USERPROFILE", "/profile")]), None);
        assert_eq!(profile, Some(PathBuf::from("/profile").join("AppData").join("Roaming").join("Free AI Gateway").join("instance.key")));
    }

    #[test]
    fn trusts_a_gateway_that_proves_the_instance_key() {
        let key = [7u8; 32];
        let (port, _) = fake::gateway(key);
        let path = fake::key_file("good", &key);
        assert_eq!(verify_gateway(&format!("http://127.0.0.1:{port}"), &path), Ok(()));
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn refuses_a_gateway_that_does_not_know_the_instance_key() {
        let (port, _) = fake::gateway([1u8; 32]);
        let path = fake::key_file("other", &[2u8; 32]);
        let base = format!("http://127.0.0.1:{port}");
        assert!(verify_gateway(&base, &path).is_err());
        assert!(verify_gateway(&base, &path.with_extension("missing")).is_err());
        std::fs::write(&path, "not-hex").unwrap();
        assert!(verify_gateway(&base, &path).is_err());
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn sends_no_gateway_key_to_an_impostor() {
        let (port, seen) = fake::gateway([4u8; 32]);
        let path = fake::key_file("impostor", &[3u8; 32]);
        let link = Link::new(format!("http://127.0.0.1:{port}"), port, Some("gateway-secret".into()), Some(path.clone()));
        let agent: ureq::Agent = ureq::Agent::config_builder().build().into();
        let refused = link.authorize(agent.get(format!("{}/v1/gateway/status", link.base_url)));
        assert_eq!(refused.err(), Some(format!("Another program is answering on port {port}; Switchyard did not send your keys")));
        let unknown = Link::new(format!("http://127.0.0.1:{port}"), port, Some("gateway-secret".into()), None);
        assert!(unknown.ensure_trusted().is_err());
        assert!(seen.lock().unwrap().iter().all(|request| !request.contains("gateway-secret")));
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn checks_the_gateway_before_every_request_that_carries_the_key() {
        let key = [5u8; 32];
        let (port, seen) = fake::gateway_replaced_after(key, 1);
        let path = fake::key_file("replaced", &key);
        let link = Link::new(format!("http://127.0.0.1:{port}"), port, Some("gateway-secret".into()), Some(path.clone()));
        let agent: ureq::Agent = ureq::Agent::config_builder().build().into();
        let status = format!("{}/v1/gateway/status", link.base_url);
        link.authorize(agent.get(&status)).unwrap().call().unwrap();
        let sent = || seen.lock().unwrap().iter().filter(|request| request.contains("Bearer gateway-secret")).count();
        assert_eq!(sent(), 1);
        let refused = link.authorize(agent.get(&status));
        assert_eq!(refused.err(), Some(format!("Another program is answering on port {port}; Switchyard did not send your keys")));
        assert_eq!(sent(), 1);
        assert_eq!(seen.lock().unwrap().iter().filter(|request| request.contains("/v1/gateway/instance")).count(), 2);
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn refuses_to_stop_a_listener_that_does_not_prove_the_instance_key() {
        let (port, seen) = fake::gateway_with_pid([1u8; 32], Some(4242));
        let path = fake::key_file("stop-impostor", &[2u8; 32]);
        let link = Link::new(format!("http://127.0.0.1:{port}"), port, None, Some(path.clone()));
        assert_eq!(stop_external(&link), Err(format!("Another program is answering on port {port}; Switchyard did not stop it")));
        let unknown = Link::new(format!("http://127.0.0.1:{port}"), port, None, None);
        assert_eq!(stop_external(&unknown), Err(format!("Another program is answering on port {port}; Switchyard did not stop it")));
        assert!(seen.lock().unwrap().iter().all(|request| !request.starts_with("GET /health")));
        std::fs::remove_file(path).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn stops_the_pid_reported_by_a_verified_gateway() {
        let mut child = Command::new("sleep").arg("30").spawn().unwrap();
        let key = [3u8; 32];
        let (port, seen) = fake::gateway_with_pid(key, Some(child.id()));
        let path = fake::key_file("stop-trusted", &key);
        let link = Link::new(format!("http://127.0.0.1:{port}"), port, None, Some(path.clone()));
        assert_eq!(stop_external(&link), Ok(child.id()));
        assert!(!child.wait().unwrap().success());
        let targets: Vec<String> = seen.lock().unwrap().iter().map(|request| request.split_whitespace().nth(1).unwrap_or("").split('?').next().unwrap_or("").to_string()).collect();
        assert_eq!(targets, ["/v1/gateway/instance", "/health", "/v1/gateway/instance"]);
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn says_the_gateway_is_down_instead_of_blaming_an_impostor() {
        let port = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
        let link = Link::new(format!("http://127.0.0.1:{port}"), port, Some("gateway-secret".into()), None);
        assert_eq!(link.ensure_trusted(), Err("The gateway is not running. Start it first.".into()));
    }
}

#[cfg(test)]
pub(crate) mod fake {
    use std::io::{Read, Write};
    use std::net::{TcpListener, TcpStream};
    use std::path::PathBuf;
    use std::sync::{Arc, Mutex};

    use crate::crypto::{from_hex, hmac_sha256, to_hex};

    fn content_length(head: &str) -> usize {
        head.lines()
            .find_map(|line| {
                let lower = line.to_ascii_lowercase();
                lower.strip_prefix("content-length:").and_then(|value| value.trim().parse::<usize>().ok())
            })
            .unwrap_or(0)
    }

    fn read_request(stream: &mut TcpStream) -> String {
        let mut data = Vec::new();
        let mut buffer = [0u8; 4096];
        while let Ok(count) = stream.read(&mut buffer) {
            if count == 0 {
                break;
            }
            data.extend_from_slice(&buffer[..count]);
            let text = String::from_utf8_lossy(&data).into_owned();
            if let Some(end) = text.find("\r\n\r\n") {
                if text.len() >= end + 4 + content_length(&text[..end]) {
                    break;
                }
            }
        }
        String::from_utf8_lossy(&data).into_owned()
    }

    fn answer(key: &[u8; 32], pid: Option<u32>, request: &str) -> String {
        let target = request.split_whitespace().nth(1).unwrap_or("");
        if let (Some(pid), "/health") = (pid, target) {
            return format!(r#"{{"status":"ok","pid":{pid}}}"#);
        }
        match target.strip_prefix("/v1/gateway/instance?challenge=") {
            Some(challenge) => format!(r#"{{"proof":"{}"}}"#, to_hex(&hmac_sha256(key, &from_hex(challenge).unwrap_or_default()))),
            None => r#"{"status":"ok","models":3}"#.to_string(),
        }
    }

    pub fn gateway(key: [u8; 32]) -> (u16, Arc<Mutex<Vec<String>>>) {
        serve(key, None, usize::MAX)
    }

    pub fn gateway_with_pid(key: [u8; 32], pid: Option<u32>) -> (u16, Arc<Mutex<Vec<String>>>) {
        serve(key, pid, usize::MAX)
    }

    pub fn gateway_replaced_after(key: [u8; 32], honest_proofs: usize) -> (u16, Arc<Mutex<Vec<String>>>) {
        serve(key, None, honest_proofs)
    }

    fn serve(key: [u8; 32], pid: Option<u32>, honest_proofs: usize) -> (u16, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let seen = Arc::new(Mutex::new(Vec::new()));
        let log = Arc::clone(&seen);
        std::thread::spawn(move || {
            let mut proofs = 0usize;
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { continue };
                let request = read_request(&mut stream);
                let instance = request.contains("/v1/gateway/instance?");
                let signer = if instance && proofs >= honest_proofs { [0xffu8; 32] } else { key };
                proofs += usize::from(instance);
                let body = answer(&signer, pid, &request);
                log.lock().unwrap().push(request);
                let response = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
                let _ = stream.write_all(response.as_bytes());
            }
        });
        (port, seen)
    }

    pub fn key_file(name: &str, key: &[u8; 32]) -> PathBuf {
        let path = std::env::temp_dir().join(format!("switchyard-instance-{name}-{}.key", std::process::id()));
        std::fs::write(&path, format!("{}\n", to_hex(key))).unwrap();
        path
    }
}
