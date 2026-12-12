use tray_icon::{
    menu::{Menu, MenuEvent, MenuId, MenuItem, PredefinedMenuItem},
    Icon, MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent,
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum TrayAction {
    Show,
    Quit,
}

pub struct SystemTray {
    _icon: TrayIcon,
    show: MenuId,
    quit: MenuId,
}

fn menu_action(id: &MenuId, show: &MenuId, quit: &MenuId) -> Option<TrayAction> {
    if id == show {
        Some(TrayAction::Show)
    } else if id == quit {
        Some(TrayAction::Quit)
    } else {
        None
    }
}

fn icon_pixels() -> Result<(Vec<u8>, u32, u32), String> {
    let image = image::load_from_memory(include_bytes!("../assets/icons/icon-32.png"))
        .map_err(|error| format!("Failed to read tray icon: {error}"))?
        .into_rgba8();
    let (width, height) = image.dimensions();
    Ok((image.into_raw(), width, height))
}

impl SystemTray {
    pub fn new() -> Result<Self, String> {
        #[cfg(target_os = "linux")]
        {
            let connection = zbus::blocking::Connection::session().map_err(|error| error.to_string())?;
            let watcher = zbus::blocking::Proxy::new(&connection, "org.kde.StatusNotifierWatcher", "/StatusNotifierWatcher", "org.kde.StatusNotifierWatcher")
                .map_err(|error| error.to_string())?;
            if !watcher.get_property::<bool>("IsStatusNotifierHostRegistered").map_err(|error| error.to_string())? {
                return Err("No system tray host is registered".into());
            }
        }
        let menu = Menu::new();
        let show = MenuItem::new("Open Switchyard", true, None);
        let quit = MenuItem::new("Quit Switchyard", true, None);
        menu.append_items(&[&show, &PredefinedMenuItem::separator(), &quit])
            .map_err(|error| format!("Failed to create tray menu: {error}"))?;
        let (pixels, width, height) = icon_pixels()?;
        let icon = Icon::from_rgba(pixels, width, height).map_err(|error| error.to_string())?;
        let tray = TrayIconBuilder::new()
            .with_id("switchyard")
            .with_tooltip("Switchyard")
            .with_icon(icon)
            .with_menu(Box::new(menu))
            .with_menu_on_left_click(false)
            .build()
            .map_err(|error| format!("Failed to create tray icon: {error}"))?;
        Ok(Self { _icon: tray, show: show.id().clone(), quit: quit.id().clone() })
    }

    pub fn next_action(&self) -> Option<TrayAction> {
        while let Ok(event) = MenuEvent::receiver().try_recv() {
            if let Some(action) = menu_action(&event.id, &self.show, &self.quit) {
                return Some(action);
            }
        }
        while let Ok(event) = TrayIconEvent::receiver().try_recv() {
            if matches!(event, TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. }) {
                return Some(TrayAction::Show);
            }
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_icon_has_valid_visible_rgba_pixels() {
        let (pixels, width, height) = icon_pixels().unwrap();
        assert_eq!((width, height), (32, 32));
        assert_eq!(pixels.len(), (width * height * 4) as usize);
        assert!(pixels.chunks_exact(4).any(|pixel| pixel[3] > 0));
        assert!(Icon::from_rgba(pixels, width, height).is_ok());
    }

    #[test]
    fn menu_commands_distinguish_open_quit_and_unrelated_items() {
        let show = MenuId::new("open");
        let quit = MenuId::new("quit");
        assert_eq!(menu_action(&show, &show, &quit), Some(TrayAction::Show));
        assert_eq!(menu_action(&quit, &show, &quit), Some(TrayAction::Quit));
        assert_eq!(menu_action(&MenuId::new("other"), &show, &quit), None);
    }
}
