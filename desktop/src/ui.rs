use gpui_kit::assets::IconName;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::*;

use std::sync::atomic::{AtomicBool, Ordering};

use crate::assets::logo_path;
use crate::overview::Activity;

pub const CANVAS: u32 = 0xfbfbfc;
pub const SIDEBAR: u32 = 0xf4f5f7;
pub const SURFACE: u32 = 0xffffff;
pub const SUBTLE: u32 = 0xf7f8f9;
pub const HOVER: u32 = 0xeef0f2;
pub const SELECTED: u32 = 0xe7e9ec;
pub const BORDER: u32 = 0xe6e8eb;
pub const BORDER_STRONG: u32 = 0xd7dae0;
pub const TEXT: u32 = 0x17181c;
pub const MUTED: u32 = 0x62666f;
pub const FAINT: u32 = 0x8e929b;
pub const PRIMARY: u32 = 0x1a7a4c;
pub const PRIMARY_SOFT: u32 = 0xe5f2eb;
const ON_PRIMARY: u32 = 0xfffffd;
pub const GREEN: u32 = 0x16a34a;
pub const AMBER: u32 = 0xd97706;
pub const RED: u32 = 0xdc2626;
pub const GRAY: u32 = 0xa1a5ad;

pub const WARNING_SOFT: u32 = 0xfcf3e6;
pub const DANGER_SOFT: u32 = 0xfceeee;
pub const NEUTRAL_SOFT: u32 = 0xf1f2f4;
pub const SWITCH_OFF: u32 = 0xd5d8de;
const SUCCESS_TEXT: u32 = 0x166b42;
const WARNING_TEXT: u32 = 0xa8520a;
const DANGER_TEXT: u32 = 0xc42b2b;
const WHITE: u32 = 0xffffff;

pub const DATA_SIZE: f32 = 12.;

static DARK: AtomicBool = AtomicBool::new(false);

pub fn set_dark(dark: bool) {
    DARK.store(dark, Ordering::Relaxed);
}

pub fn is_dark() -> bool {
    DARK.load(Ordering::Relaxed)
}

fn dark_variant(hex: u32) -> u32 {
    match hex {
        CANVAS => 0x0f1012,
        SIDEBAR => 0x141518,
        SURFACE => 0x17181b,
        SUBTLE => 0x1b1c20,
        HOVER => 0x212328,
        SELECTED => 0x282a30,
        BORDER => 0x26282d,
        BORDER_STRONG => 0x34373d,
        TEXT => 0xecedef,
        MUTED => 0x9a9fa8,
        FAINT => 0x6e737c,
        PRIMARY => 0x3db07a,
        PRIMARY_SOFT => 0x13281d,
        ON_PRIMARY => 0x07140d,
        WARNING_SOFT => 0x2a2110,
        DANGER_SOFT => 0x2c1517,
        NEUTRAL_SOFT => 0x1f2125,
        SWITCH_OFF => 0x3a3d44,
        SUCCESS_TEXT => 0x5fd39a,
        WARNING_TEXT => 0xf5b54a,
        DANGER_TEXT => 0xf27a7a,
        other => other,
    }
}

pub fn col(hex: u32) -> Rgba {
    rgb(if is_dark() { dark_variant(hex) } else { hex })
}

pub fn activity_color(activity: Activity) -> u32 {
    match activity {
        Activity::Active => GREEN,
        Activity::Degraded => AMBER,
        Activity::Inactive => RED,
        Activity::Unknown | Activity::NotConnected => GRAY,
    }
}

fn activity_tint(activity: Activity) -> (u32, u32) {
    match activity {
        Activity::Active => (PRIMARY_SOFT, SUCCESS_TEXT),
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
        .rounded(px((size * 0.25).max(4.)))
        .border_1()
        .border_color(col(BORDER))
        .bg(rgb(WHITE));
    match logo_path(id) {
        Some(path) => frame.child(img(path).size(px(size * 0.62))),
        None => frame
            .text_color(rgb(0x14161a))
            .text_size(px(size * 0.45))
            .font_weight(FontWeight::SEMIBOLD)
            .child(id.chars().next().map(|letter| letter.to_ascii_uppercase().to_string()).unwrap_or_default()),
    }
}

pub fn status_dot(activity: Activity) -> Div {
    div().size(px(6.)).flex_none().rounded_full().bg(col(activity_color(activity)))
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
        .h(px(20.))
        .px_1p5()
        .rounded(px(4.))
        .bg(col(bg))
        .text_size(px(11.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(col(fg))
        .child(label.into())
}

pub fn switch(id: impl Into<SharedString>, on: bool, enabled: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .w(px(32.))
        .h(px(18.))
        .flex_none()
        .flex()
        .items_center()
        .px(px(2.))
        .rounded_full()
        .bg(col(if on { PRIMARY } else { SWITCH_OFF }))
        .when(on, |this| this.justify_end())
        .when(!enabled, |this| this.opacity(0.5))
        .when(enabled, |this| this.cursor_pointer())
        .child(div().size(px(14.)).rounded_full().bg(rgb(WHITE)).shadow_xs())
}

pub fn card() -> Div {
    div().rounded(px(10.)).border_1().border_color(col(BORDER)).bg(col(SURFACE))
}

pub fn section_title(title: impl Into<SharedString>) -> Div {
    div().text_size(px(14.)).line_height(px(20.)).font_weight(FontWeight::SEMIBOLD).child(title.into())
}

pub fn group_label(text: impl Into<SharedString>) -> Div {
    div().text_size(px(11.)).line_height(px(16.)).font_weight(FontWeight::SEMIBOLD).text_color(col(FAINT)).child(text.into().to_uppercase())
}

pub fn data(text: impl Into<SharedString>) -> Div {
    div().font_family(crate::assets::MONO_FAMILY).text_size(px(DATA_SIZE)).text_color(col(MUTED)).child(text.into())
}

pub fn table_header(columns: &[(&'static str, f32)]) -> Div {
    div()
        .flex()
        .items_center()
        .h(px(32.))
        .px_4()
        .bg(col(SUBTLE))
        .border_b_1()
        .border_color(col(BORDER))
        .text_size(px(11.))
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(col(FAINT))
        .children(columns.iter().map(|(title, width)| cell(*width).child(title.to_uppercase())))
}

pub fn table_row() -> Div {
    div()
        .flex()
        .items_center()
        .min_h(px(40.))
        .px_4()
        .border_b_1()
        .border_color(col(BORDER))
        .text_size(px(13.))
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
    div().text_size(px(13.)).text_color(col(MUTED)).child(text.into())
}

pub enum Tone {
    Primary,
    Outline,
    Danger,
}

pub fn button(id: impl Into<ElementId>, label: impl Into<SharedString>, leading: Option<IconName>, tone: Tone, enabled: bool) -> Stateful<Div> {
    let primary = matches!(tone, Tone::Primary);
    let (bg, fg, border) = match tone {
        Tone::Primary => (PRIMARY, ON_PRIMARY, PRIMARY),
        Tone::Outline => (SURFACE, TEXT, BORDER_STRONG),
        Tone::Danger => (SURFACE, DANGER_TEXT, BORDER_STRONG),
    };
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_1p5()
        .h(px(30.))
        .px_3()
        .rounded(px(6.))
        .border_1()
        .border_color(col(border))
        .bg(col(bg))
        .text_size(px(13.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(col(fg))
        .when(!enabled, |this| this.opacity(0.45))
        .when(enabled && primary, |this| this.cursor_pointer().hover(|style| style.opacity(0.88)))
        .when(enabled && !primary, |this| this.cursor_pointer().hover(|style| style.bg(col(HOVER))))
        .children(leading.map(|name| div().text_size(px(14.)).child(name)))
        .child(label.into())
}

pub fn chip(id: impl Into<ElementId>, active: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_1p5()
        .h(px(28.))
        .px_2p5()
        .rounded(px(6.))
        .text_size(px(13.))
        .cursor_pointer()
        .when(active, |this| this.bg(col(SELECTED)).font_weight(FontWeight::MEDIUM).text_color(col(TEXT)))
        .when(!active, |this| this.text_color(col(MUTED)).hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
}

pub fn stat_tile(label: &'static str, value: impl Into<SharedString>, note: Option<(String, u32)>) -> Div {
    div()
        .flex_1()
        .min_w(px(140.))
        .flex()
        .flex_col()
        .gap_1()
        .px_4()
        .py_3p5()
        .child(div().text_size(px(12.)).text_color(col(MUTED)).child(label))
        .child(
            div()
                .flex()
                .items_baseline()
                .gap_2()
                .child(div().text_size(px(22.)).line_height(px(28.)).font_weight(FontWeight::SEMIBOLD).child(value.into()))
                .children(note.map(|(text, color)| div().text_size(px(12.)).font_weight(FontWeight::MEDIUM).text_color(col(color)).child(text))),
        )
}

pub fn nav_item(id: impl Into<ElementId>, name: IconName, label: &'static str, selected: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_2p5()
        .h(px(30.))
        .px_2()
        .rounded(px(6.))
        .text_size(px(13.))
        .cursor_pointer()
        .text_color(col(if selected { TEXT } else { MUTED }))
        .when(selected, |this| this.bg(col(SELECTED)).font_weight(FontWeight::MEDIUM))
        .when(!selected, |this| this.hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
        .child(div().text_size(px(15.)).child(name))
        .child(label)
}

pub fn empty_state(name: IconName, title: impl Into<SharedString>, description: impl Into<SharedString>) -> Div {
    card()
        .py_10()
        .px_6()
        .flex()
        .flex_col()
        .items_center()
        .gap_1()
        .child(
            div()
                .size(px(32.))
                .mb_2()
                .flex()
                .items_center()
                .justify_center()
                .rounded(px(8.))
                .border_1()
                .border_color(col(BORDER))
                .bg(col(SUBTLE))
                .text_color(col(MUTED))
                .text_size(px(15.))
                .child(name),
        )
        .child(div().text_size(px(14.)).font_weight(FontWeight::SEMIBOLD).child(title.into()))
        .child(muted(description))
}

pub fn segmented() -> Div {
    div().flex().flex_none().gap_0p5().p(px(2.)).rounded(px(8.)).border_1().border_color(col(BORDER)).bg(col(SUBTLE)).self_start()
}
