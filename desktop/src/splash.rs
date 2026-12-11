use std::time::Duration;

use gpui_kit::*;

use crate::glyph::{bitmap_dots, paint_dots, Dot};
use crate::overview::Activity;
use crate::ui::*;
use crate::Shell;

pub const SPLASH_MIN: Duration = Duration::from_millis(2900);
pub const SPLASH_MAX: Duration = Duration::from_millis(6000);
const SWEEP: f32 = 1.2;
const LOGOS_AT: f32 = 1.3;
const LOGO_STEP: f32 = 0.22;
const RAIL: usize = 64;
const WORDMARK: [&str; 11] = [
    "0011110000011000011000011001100011111111100001111100000110000011000110000011000011100000011111100000111111000",
    "0111111100011000111000110001100011111111100011111110000110000011000111000110000011100000011111110000111111100",
    "1100001100011000111000110001100000011000000111000011000110000011000011000110000111110000011000011000110000110",
    "1100000000011000111100110001100000011000000110000011000110000011000001101100000110110000011000011000110000011",
    "0111000000001100101100110001100000011000000110000000000111000011000001111100000110110000011000011000110000011",
    "0011111000001101101101100001100000011000000110000000000111111111000000111000001100011000011111111000110000011",
    "0000011100001101100101100001100000011000000110000000000110000011000000111000001100011000011111100000110000011",
    "1100001100000111100111100001100000011000000110000011000110000011000000110000001111111000011001110000110000011",
    "1100001100000111000111100001100000011000000111000011000110000011000000110000011000011100011000110000110000110",
    "0111111100000111000111000001100000011000000011111110000110000011000000110000011000001100011000111000111111100",
    "0011111000000111000011000001100000011000000001111100000110000011000000110000011000001100011000011000111111000",
];

const HOLD: f32 = 0.6;

fn sequence_end(count: usize) -> f32 {
    LOGOS_AT + (count as f32 + 1.) * LOGO_STEP
}

pub fn splash_done(elapsed: Duration, providers: Option<usize>) -> bool {
    match providers {
        Some(count) => elapsed >= SPLASH_MIN.max(Duration::from_secs_f32(sequence_end(count) + HOLD)),
        None => elapsed >= SPLASH_MAX,
    }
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
        let columns = WORDMARK[0].len();
        let pitch = (self.content_width * 0.8 / columns as f32).clamp(4., 9.).floor();
        let size = (pitch * 0.74).max(2.);
        let width = columns as f32 * pitch - (pitch - size);
        let height = WORDMARK.len() as f32 * pitch - (pitch - size);
        let head = (t / SWEEP).min(1.) * (width + pitch);
        let dots: Vec<Dot> = WORDMARK
            .iter()
            .enumerate()
            .flat_map(|(row, bits)| bits.chars().enumerate().map(move |(column, bit)| (row, column, bit == '1')))
            .filter_map(|(row, column, on)| {
                let x = column as f32 * pitch;
                let color = if t >= SWEEP { on.then(|| col(TEXT)) } else { sweep_color(x, head, pitch, on) };
                color.map(|color| Dot { x, y: row as f32 * pitch, size, color, round: true })
            })
            .collect();
        let providers = self.splash_providers();
        let count = providers.len();
        let logos = providers.into_iter().enumerate().map(|(index, (id, state))| {
            let at = LOGOS_AT + (index as f32 + 1.) * LOGO_STEP;
            let next = t >= at - LOGO_STEP && t < at;
            let color = if t >= at {
                if state == Activity::Inactive { rgb(0xf52d48) } else { self.brand(&id).unwrap_or(col(TEXT)) }
            } else if next && (t * 6.) as i32 % 2 == 0 {
                col(MUTED)
            } else {
                col(DOT_OFF)
            };
            paint_dots(40., 40., bitmap_dots(&self.logo_rows(&id), 40. / 24., color))
        });
        let finish = sequence_end(count);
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
        div()
            .size_full()
            .relative()
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .bg(col(CANVAS))
            .text_color(col(TEXT))
            .child(paint_dots(width, height, dots))
            .child(div().mt(px(56.)).h(px(40.)).flex().gap(px(26.)).children(logos))
            .child(div().mt(px(40.)).child(paint_dots(RAIL as f32 * 10. - 5., 5., rail)))
            .into_any_element()
    }

    pub(crate) fn splash_count(&self) -> usize {
        self.splash_providers().len()
    }

    fn splash_providers(&self) -> Vec<(String, Activity)> {
        self.overview
            .iter()
            .map(|row| (row.id.clone(), crate::overview::activity(row, self.live(&row.id))))
            .filter(|(_, state)| *state != Activity::NotConnected)
            .take(10)
            .collect()
    }

}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::{splash_done, sweep_color, WORDMARK};
    use crate::ui::{col, HOVER, TEXT};
    use gpui_kit::rgb;

    #[test]
    fn waits_for_providers_but_not_forever() {
        assert!(!splash_done(Duration::from_millis(1000), Some(2)));
        assert!(!splash_done(Duration::from_millis(3000), None));
        assert!(splash_done(Duration::from_millis(3000), Some(2)));
        assert!(!splash_done(Duration::from_millis(3000), Some(10)));
        assert!(splash_done(Duration::from_millis(4400), Some(10)));
        assert!(splash_done(Duration::from_millis(6000), None));
    }

    #[test]
    fn draws_a_rectangular_wordmark() {
        assert!(WORDMARK.iter().all(|row| row.len() == WORDMARK[0].len() && row.chars().all(|bit| bit == '0' || bit == '1')));
        assert!(WORDMARK.iter().all(|row| row.contains('1')));
    }

    #[test]
    fn lights_the_wordmark_behind_the_sweep() {
        assert_eq!(sweep_color(50., 40., 10., true), Some(col(HOVER)));
        assert_eq!(sweep_color(50., 40., 10., false), None);
        assert_eq!(sweep_color(35., 40., 10., true), Some(rgb(0xffffff)));
        assert_eq!(sweep_color(0., 40., 10., true), Some(col(TEXT)));
    }
}
