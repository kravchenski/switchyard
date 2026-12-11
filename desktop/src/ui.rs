use gpui_kit::assets::IconName;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::*;

use std::sync::atomic::{AtomicBool, Ordering};

use crate::assets::logo_path;
use crate::overview::Activity;

pub const CANVAS: u32 = 0xf6f5f2;
pub const SIDEBAR: u32 = 0xefede8;
pub const SURFACE: u32 = 0xffffff;
pub const SUBTLE: u32 = 0xf8f7f4;
pub const HOVER: u32 = 0xebe9e4;
pub const SELECTED: u32 = 0xfffffe;
pub const BORDER: u32 = 0xebe8e3;
pub const BORDER_STRONG: u32 = 0xdcd8d1;
pub const TEXT: u32 = 0x1f1d1a;
pub const MUTED: u32 = 0x6f6a63;
pub const FAINT: u32 = 0xa29d95;
pub const PRIMARY: u32 = 0x2e66e8;
pub const PRIMARY_SOFT: u32 = 0xe6eefd;
const ON_PRIMARY: u32 = 0xfffffd;
pub const GREEN: u32 = 0x22a06b;
pub const AMBER: u32 = 0xe08a00;
pub const RED: u32 = 0xe5484d;

pub const WARNING_SOFT: u32 = 0xfdf1dc;
pub const DANGER_SOFT: u32 = 0xfde8e8;
pub const SUCCESS_SOFT: u32 = 0xe3f5ec;
pub const NEUTRAL_SOFT: u32 = 0xf0eee9;
pub const SWITCH_OFF: u32 = 0xd9d5ce;
const SUCCESS_TEXT: u32 = 0x167a50;
const WARNING_TEXT: u32 = 0x9a5b00;
const DANGER_TEXT: u32 = 0xc4292e;
const WHITE: u32 = 0xffffff;

pub const DATA_SIZE: f32 = 13.;

static DARK: AtomicBool = AtomicBool::new(false);

pub fn set_dark(dark: bool) {
    DARK.store(dark, Ordering::Relaxed);
}

pub fn is_dark() -> bool {
    DARK.load(Ordering::Relaxed)
}

fn dark_variant(hex: u32) -> u32 {
    match hex {
        CANVAS => 0x17161a,
        SIDEBAR => 0x1d1c21,
        SURFACE => 0x232227,
        SUBTLE => 0x28272d,
        HOVER => 0x2e2d33,
        SELECTED => 0x34333a,
        BORDER => 0x302f35,
        BORDER_STRONG => 0x403e46,
        TEXT => 0xf2f0ec,
        MUTED => 0xaaa59e,
        FAINT => 0x77736d,
        PRIMARY => 0x7aa2ff,
        PRIMARY_SOFT => 0x1f2a45,
        ON_PRIMARY => 0x0c1530,
        WARNING_SOFT => 0x33270f,
        DANGER_SOFT => 0x3a1c1e,
        SUCCESS_SOFT => 0x16301f,
        NEUTRAL_SOFT => 0x2a292f,
        SWITCH_OFF => 0x48464e,
        SUCCESS_TEXT => 0x63d69b,
        WARNING_TEXT => 0xf3b94e,
        DANGER_TEXT => 0xff8a8d,
        other => other,
    }
}

pub fn col(hex: u32) -> Rgba {
    rgb(if is_dark() { dark_variant(hex) } else { hex })
}

fn activity_tint(activity: Activity) -> (u32, u32) {
    match activity {
        Activity::Active => (SUCCESS_SOFT, SUCCESS_TEXT),
        Activity::Degraded => (WARNING_SOFT, WARNING_TEXT),
        Activity::Inactive => (DANGER_SOFT, DANGER_TEXT),
        Activity::Unknown | Activity::NotConnected => (NEUTRAL_SOFT, MUTED),
    }
}

pub fn provider_mark(id: &str, size: f32) -> Div {
    let frame = div()
        .size(px(size))
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(px((size * 0.3).max(6.)))
        .bg(rgb(WHITE))
        .shadow_xs();
    match logo_path(id) {
        Some(path) => frame.child(img(path).size(px(size * 0.6))),
        None => frame
            .text_color(rgb(0x1f1d1a))
            .text_size(px(size * 0.45))
            .font_weight(FontWeight::BOLD)
            .child(id.chars().next().map(|letter| letter.to_ascii_uppercase().to_string()).unwrap_or_default()),
    }
}

pub fn status_badge(activity: Activity) -> Div {
    labeled_badge(activity, activity.label())
}

pub fn labeled_badge(activity: Activity, label: impl Into<SharedString>) -> Div {
    let (bg, fg) = activity_tint(activity);
    div()
        .flex()
        .flex_none()
        .items_center()
        .gap_1p5()
        .h(px(24.))
        .px_2p5()
        .rounded_full()
        .bg(col(bg))
        .text_size(px(12.))
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(col(fg))
        .child(div().size(px(6.)).rounded_full().bg(col(fg)))
        .child(label.into())
}

pub fn switch(id: impl Into<SharedString>, on: bool, enabled: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .w(px(40.))
        .h(px(24.))
        .flex_none()
        .flex()
        .items_center()
        .px(px(2.))
        .rounded_full()
        .bg(col(if on { PRIMARY } else { SWITCH_OFF }))
        .when(on, |this| this.justify_end())
        .when(!enabled, |this| this.opacity(0.5))
        .when(enabled, |this| this.cursor_pointer())
        .child(div().size(px(20.)).rounded_full().bg(rgb(WHITE)).shadow_sm())
}

pub fn card() -> Div {
    div()
        .rounded(px(18.))
        .bg(col(SURFACE))
        .when(is_dark(), |this| this.border_1().border_color(col(BORDER)))
        .when(!is_dark(), |this| this.shadow_sm())
}

pub fn page_title(title: impl Into<SharedString>) -> Div {
    div().text_size(px(28.)).line_height(px(34.)).font_weight(FontWeight::BOLD).child(title.into())
}

pub fn section_title(title: impl Into<SharedString>) -> Div {
    div().text_size(px(17.)).line_height(px(24.)).font_weight(FontWeight::SEMIBOLD).child(title.into())
}

pub fn data(text: impl Into<SharedString>) -> Div {
    div().font_family(crate::assets::MONO_FAMILY).text_size(px(DATA_SIZE)).text_color(col(MUTED)).child(text.into())
}

pub fn table_header(columns: &[(&'static str, f32)]) -> Div {
    div()
        .flex()
        .items_center()
        .h(px(40.))
        .px_5()
        .border_b_1()
        .border_color(col(BORDER))
        .text_size(px(13.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(col(FAINT))
        .children(columns.iter().map(|(title, width)| cell(*width).child(*title)))
}

pub fn table_row() -> Div {
    div()
        .flex()
        .items_center()
        .min_h(px(52.))
        .px_5()
        .border_b_1()
        .border_color(col(BORDER))
        .text_size(px(14.))
        .text_color(col(TEXT))
}

pub fn cell(width: f32) -> Div {
    if width > 0. {
        div().w(px(width)).flex_none().pr_3().overflow_hidden()
    } else {
        div().flex_1().min_w_0().pr_3().overflow_hidden()
    }
}

pub fn muted(text: impl Into<SharedString>) -> Div {
    div().text_size(px(14.)).line_height(px(21.)).text_color(col(MUTED)).child(text.into())
}

pub enum Tone {
    Primary,
    Outline,
    Danger,
}

pub fn button(id: impl Into<ElementId>, label: impl Into<SharedString>, leading: Option<IconName>, tone: Tone, enabled: bool) -> Stateful<Div> {
    let primary = matches!(tone, Tone::Primary);
    let (bg, fg) = match tone {
        Tone::Primary => (PRIMARY, ON_PRIMARY),
        Tone::Outline => (NEUTRAL_SOFT, TEXT),
        Tone::Danger => (DANGER_SOFT, DANGER_TEXT),
    };
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .justify_center()
        .gap_2()
        .h(px(38.))
        .px_4()
        .rounded(px(12.))
        .bg(col(bg))
        .text_size(px(14.))
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(col(fg))
        .when(primary, |this| this.shadow_xs())
        .when(!enabled, |this| this.opacity(0.45))
        .when(enabled && primary, |this| this.cursor_pointer().hover(|style| style.opacity(0.9)))
        .when(enabled && !primary, |this| this.cursor_pointer().hover(|style| style.bg(col(HOVER))))
        .children(leading.map(|name| div().text_size(px(16.)).child(name)))
        .child(label.into())
}

pub fn chip(id: impl Into<ElementId>, active: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_2()
        .h(px(34.))
        .px_3p5()
        .rounded_full()
        .text_size(px(14.))
        .cursor_pointer()
        .when(active, |this| this.bg(col(SURFACE)).shadow_xs().font_weight(FontWeight::SEMIBOLD).text_color(col(TEXT)))
        .when(!active, |this| this.text_color(col(MUTED)).hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
}

pub fn stat_tile(label: &'static str, value: impl Into<SharedString>, note: Option<(String, u32)>) -> Div {
    card()
        .flex_1()
        .min_w(px(150.))
        .flex()
        .flex_col()
        .gap_1()
        .px_5()
        .py_4()
        .child(div().text_size(px(13.)).font_weight(FontWeight::MEDIUM).text_color(col(MUTED)).child(label))
        .child(
            div()
                .flex()
                .items_baseline()
                .gap_2()
                .child(div().text_size(px(28.)).line_height(px(34.)).font_weight(FontWeight::BOLD).child(value.into()))
                .children(note.map(|(text, color)| div().text_size(px(13.)).font_weight(FontWeight::SEMIBOLD).text_color(col(color)).child(text))),
        )
}

pub fn nav_item(id: impl Into<ElementId>, name: IconName, label: &'static str, selected: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_3()
        .h(px(40.))
        .px_3()
        .rounded(px(12.))
        .text_size(px(14.))
        .cursor_pointer()
        .text_color(col(if selected { TEXT } else { MUTED }))
        .when(selected, |this| this.bg(col(SELECTED)).shadow_xs().font_weight(FontWeight::SEMIBOLD))
        .when(!selected, |this| this.font_weight(FontWeight::MEDIUM).hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
        .child(div().text_size(px(18.)).text_color(col(if selected { PRIMARY } else { FAINT })).child(name))
        .child(label)
}

pub fn icon_bubble(name: IconName, size: f32) -> Div {
    div()
        .size(px(size))
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded_full()
        .bg(col(PRIMARY_SOFT))
        .text_color(col(PRIMARY))
        .text_size(px(size * 0.45))
        .child(name)
}

pub fn empty_state(name: IconName, title: impl Into<SharedString>, description: impl Into<SharedString>) -> Div {
    card()
        .py_12()
        .px_8()
        .flex()
        .flex_col()
        .items_center()
        .gap_1p5()
        .child(icon_bubble(name, 52.).mb_2())
        .child(div().text_size(px(17.)).font_weight(FontWeight::SEMIBOLD).child(title.into()))
        .child(muted(description))
}

pub fn segmented() -> Div {
    div().flex().flex_none().gap_1().p(px(4.)).rounded_full().bg(col(NEUTRAL_SOFT)).self_start()
}
