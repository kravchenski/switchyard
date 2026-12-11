use std::time::Duration;

use gpui_kit::*;

use crate::glyph::{bitmap_dots, dot_text, paint_dots, Dot};
use crate::overview::Activity;
use crate::pixel_logos::pixel_logo;
use crate::ui::*;
use crate::{update, Shell};

pub const SPLASH_MIN: Duration = Duration::from_millis(2900);
pub const SPLASH_MAX: Duration = Duration::from_millis(6000);
const SWEEP: f32 = 1.2;
const LOGOS_AT: f32 = 1.3;
const LOGO_STEP: f32 = 0.22;
const RAIL: usize = 64;
const WORD: &str = "SWITCHYARD";

pub fn splash_done(elapsed: Duration, providers_loaded: bool) -> bool {
    elapsed >= SPLASH_MAX || (elapsed >= SPLASH_MIN && providers_loaded)
}

pub fn sweep_color(x: f32, head: f32, pitch: f32, lit: bool) -> Option<Rgba> {
    if x > head {
        return lit.then(|| col(HOVER));
    }
    if head - x < pitch * 1.5 && lit {
        return Some(rgb(0xffffff));
    }
    lit.then(|| col(TEXT))
}

impl Shell {
    pub(crate) fn render_splash(&self, elapsed: Duration) -> AnyElement {
        let t = elapsed.as_secs_f32();
        let pitch = 14.;
        let word = dot_text(WORD, pitch, 0.72, 1, col(TEXT), Some(col(HOVER)));
        let lit = dot_text(WORD, pitch, 0.72, 1, col(TEXT), None);
        let head = (t / SWEEP).min(1.) * (word.width + pitch);
        let dots: Vec<Dot> = word
            .dots
            .iter()
            .filter_map(|dot| {
                let on = lit.dots.iter().any(|other| other.x == dot.x && other.y == dot.y);
                let color = if t >= SWEEP { on.then(|| col(TEXT)) } else { sweep_color(dot.x, head, pitch, on) };
                color.map(|color| Dot { color, ..*dot })
            })
            .collect();
        let providers = self.splash_providers();
        let count = providers.len();
        let logos = providers.into_iter().enumerate().map(|(index, (id, state))| {
            let at = LOGOS_AT + (index as f32 + 1.) * LOGO_STEP;
            let next = t >= at - LOGO_STEP && t < at;
            let color = if t >= at {
                if state == Activity::Inactive { rgb(0xf52d48) } else { col(TEXT) }
            } else if next && (t * 6.) as i32 % 2 == 0 {
                col(MUTED)
            } else {
                col(DOT_OFF)
            };
            match pixel_logo(&id) {
                Some(rows) => paint_dots(40., 40., bitmap_dots(rows, 40. / 24., color)).into_any_element(),
                None => div().size(px(40.)).flex().items_center().justify_center().text_size(px(26.)).font_weight(FontWeight::BOLD).text_color(color).child(id.chars().next().unwrap_or('?').to_ascii_uppercase().to_string()).into_any_element(),
            }
        });
        let finish = LOGOS_AT + (count as f32 + 1.) * LOGO_STEP;
        let progress = ((t - SWEEP * 0.6) / (finish - SWEEP * 0.6)).clamp(0., 1.);
        let filled = (progress * RAIL as f32).floor() as usize;
        let rail: Vec<Dot> = (0..RAIL)
            .map(|index| Dot {
                x: index as f32 * 10.,
                y: 0.,
                size: 5.,
                color: if index < filled { col(TEXT) } else if index == filled && progress < 1. { rgb(0xf52d48) } else { col(DOT_OFF) },
                round: true,
            })
            .collect();
        let online = count.saturating_sub(self.connected_down());
        let status = if t < LOGOS_AT {
            "starting the gateway".to_string()
        } else if progress < 1. {
            "connecting providers".to_string()
        } else if count == 0 {
            "ready · connect a provider to open a track".to_string()
        } else {
            format!("ready · {online} of {count} tracks open")
        };
        div()
            .size_full()
            .relative()
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .bg(col(CANVAS))
            .text_color(col(TEXT))
            .child(paint_dots(word.width, word.height, dots))
            .child(div().mt(px(56.)).h(px(40.)).flex().gap(px(26.)).children(logos))
            .child(div().mt(px(36.)).child(paint_dots(RAIL as f32 * 10. - 5., 5., rail)))
            .child(div().mt(px(18.)).text_size(px(13.)).text_color(col(if progress < 1. { MUTED } else { TEXT })).child(status))
            .child(
                div()
                    .absolute()
                    .left(px(32.))
                    .right(px(32.))
                    .bottom(px(24.))
                    .flex()
                    .justify_between()
                    .text_size(px(12.))
                    .text_color(col(FAINT))
                    .child(update::app_version().map(|version| format!("v{version}")).unwrap_or_else(|| "dev".into()))
                    .child(self.api_url().trim_start_matches("http://").to_string()),
            )
            .into_any_element()
    }

    fn splash_providers(&self) -> Vec<(String, Activity)> {
        self.overview
            .iter()
            .map(|row| (row.id.clone(), crate::overview::activity(row, self.live(&row.id))))
            .filter(|(_, state)| *state != Activity::NotConnected)
            .take(10)
            .collect()
    }

    fn connected_down(&self) -> usize {
        self.splash_providers().iter().filter(|(_, state)| *state == Activity::Inactive).count()
    }
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::{splash_done, sweep_color};
    use crate::ui::{col, HOVER, TEXT};
    use gpui_kit::rgb;

    #[test]
    fn waits_for_providers_but_not_forever() {
        assert!(!splash_done(Duration::from_millis(1000), true));
        assert!(!splash_done(Duration::from_millis(3000), false));
        assert!(splash_done(Duration::from_millis(3000), true));
        assert!(splash_done(Duration::from_millis(6000), false));
    }

    #[test]
    fn lights_the_wordmark_behind_the_sweep() {
        assert_eq!(sweep_color(50., 40., 10., true), Some(col(HOVER)));
        assert_eq!(sweep_color(50., 40., 10., false), None);
        assert_eq!(sweep_color(35., 40., 10., true), Some(rgb(0xffffff)));
        assert_eq!(sweep_color(0., 40., 10., true), Some(col(TEXT)));
    }
}
