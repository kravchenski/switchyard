use gpui_kit::assets::IconName;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::*;

use std::sync::atomic::{AtomicBool, Ordering};

use crate::assets::{logo_path, MONO_FAMILY, PIXEL_FAMILY};
use crate::overview::Activity;

pub const CANVAS: usize = 0;
pub const HOVER: usize = 1;
pub const BORDER: usize = 2;
pub const BORDER_STRONG: usize = 3;
pub const TEXT: usize = 4;
pub const MUTED: usize = 5;
pub const FAINT: usize = 6;
pub const PRIMARY: usize = 7;
pub const ON_PRIMARY: usize = 8;

const LIGHT: [u32; 9] = [0xe9eaea, 0xdcdddd, 0xc4c5c5, 0x858686, 0x191919, 0x585959, 0x858686, 0xf52d48, 0x191919];
const DARK: [u32; 9] = [0x191919, 0x242424, 0x343535, 0x858686, 0xe9eaea, 0x9a9b9b, 0x5f6060, 0xf52d48, 0x191919];

pub const PIXEL: f32 = 16.;
pub const PIXEL_LARGE: f32 = 32.;
pub const BODY: f32 = 13.;

static DARK_MODE: AtomicBool = AtomicBool::new(true);

pub fn set_dark(dark: bool) {
    DARK_MODE.store(dark, Ordering::Relaxed);
}

fn is_dark() -> bool {
    DARK_MODE.load(Ordering::Relaxed)
}

pub fn col(token: usize) -> Rgba {
    rgb(if is_dark() { DARK[token] } else { LIGHT[token] })
}

pub fn style_theme(theme: &mut gpui_kit::component::Theme) {
    theme.radius = px(0.);
    theme.radius_lg = px(0.);
    theme.shadow = false;
    theme.focus_ring = false;
    theme.font_family = MONO_FAMILY.into();
    theme.mono_font_family = MONO_FAMILY.into();
    theme.background = col(CANVAS).into();
    theme.foreground = col(TEXT).into();
    theme.border = col(BORDER).into();
    theme.input = col(BORDER_STRONG).into();
    theme.ring = col(PRIMARY).into();
    theme.caret = col(PRIMARY).into();
    theme.primary = col(PRIMARY).into();
    theme.muted_foreground = col(FAINT).into();
}

pub fn activity_color(activity: Activity) -> usize {
    match activity {
        Activity::Active => TEXT,
        Activity::Degraded | Activity::Inactive => PRIMARY,
        Activity::Unknown | Activity::NotConnected => FAINT,
    }
}

pub fn pixel(text: impl Into<SharedString>) -> Div {
    div().font_family(PIXEL_FAMILY).font_weight(FontWeight::BOLD).text_size(px(PIXEL)).line_height(px(20.)).child(text.into())
}

pub fn provider_mark(id: &str, size: f32) -> Div {
    let frame = div().size(px(size)).flex_none().flex().items_center().justify_center().border_1().border_color(col(BORDER)).text_color(col(TEXT));
    match logo_path(id) {
        Some(path) => frame.child(svg().path(path).size(px((size * 0.55).round())).text_color(col(TEXT))),
        None => frame.child(pixel(id.chars().next().map(|letter| letter.to_ascii_uppercase().to_string()).unwrap_or_default())),
    }
}

pub fn status_square(activity: Activity) -> Div {
    let color = col(activity_color(activity));
    div().size(px(8.)).flex_none().map(|this| if activity == Activity::NotConnected { this.border_1().border_color(color) } else { this.bg(color) })
}

pub fn status_badge(activity: Activity) -> Div {
    labeled_badge(activity, activity.label())
}

pub fn labeled_badge(activity: Activity, label: impl Into<SharedString>) -> Div {
    let label: SharedString = label.into();
    let inverted = activity == Activity::Inactive;
    div()
        .flex()
        .flex_none()
        .items_center()
        .gap_2()
        .h(px(24.))
        .px_2()
        .when(inverted, |this| this.bg(col(PRIMARY)).text_color(col(ON_PRIMARY)))
        .when(!inverted, |this| this.border_1().border_color(col(activity_color(activity))).text_color(col(activity_color(activity))))
        .child(pixel(label.to_uppercase()))
}

pub fn switch(id: impl Into<SharedString>, on: bool, enabled: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .w(px(40.))
        .h(px(20.))
        .flex_none()
        .flex()
        .items_center()
        .px(px(3.))
        .border_1()
        .border_color(col(if on { PRIMARY } else { BORDER_STRONG }))
        .when(on, |this| this.bg(col(PRIMARY)).justify_end())
        .when(!enabled, |this| this.opacity(0.4))
        .when(enabled, |this| this.cursor_pointer())
        .child(div().size(px(12.)).bg(col(if on { ON_PRIMARY } else { BORDER_STRONG })))
}

pub fn card() -> Div {
    div().border_1().border_color(col(BORDER))
}

pub fn page_title(title: impl Into<SharedString>) -> Div {
    let title: SharedString = title.into();
    div().font_family(PIXEL_FAMILY).font_weight(FontWeight::BOLD).text_size(px(PIXEL_LARGE)).line_height(px(36.)).child(title.to_uppercase())
}

pub fn section_title(title: impl Into<SharedString>) -> Div {
    let title: SharedString = title.into();
    pixel(title.to_uppercase())
}

pub fn label(text: impl Into<SharedString>) -> Div {
    let text: SharedString = text.into();
    pixel(text.to_uppercase()).text_color(col(FAINT))
}

pub fn data(text: impl Into<SharedString>) -> Div {
    div().font_family(MONO_FAMILY).text_size(px(BODY)).text_color(col(MUTED)).child(text.into())
}

pub fn table_header(columns: &[(&'static str, f32)]) -> Div {
    div()
        .flex()
        .items_center()
        .h(px(36.))
        .px_4()
        .border_b_1()
        .border_color(col(BORDER))
        .children(columns.iter().map(|(title, width)| cell(*width).child(label(*title))))
}

pub fn table_row() -> Div {
    div().flex().items_center().min_h(px(48.)).px_4().border_b_1().border_color(col(BORDER)).text_size(px(BODY)).text_color(col(TEXT))
}

pub fn cell(width: f32) -> Div {
    if width > 0. {
        div().w(px(width)).flex_none().pr_3().overflow_hidden()
    } else {
        div().flex_1().min_w_0().pr_3().overflow_hidden()
    }
}

pub fn muted(text: impl Into<SharedString>) -> Div {
    div().text_size(px(BODY)).line_height(px(20.)).text_color(col(MUTED)).child(text.into())
}

pub enum Tone {
    Primary,
    Outline,
    Danger,
}

pub fn button(id: impl Into<ElementId>, text: impl Into<SharedString>, leading: Option<IconName>, tone: Tone, enabled: bool) -> Stateful<Div> {
    let text: SharedString = text.into();
    let base = div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .justify_center()
        .gap_2()
        .h(px(32.))
        .px_3()
        .border_1()
        .when(!enabled, |this| this.opacity(0.4))
        .when(enabled, |this| this.cursor_pointer())
        .children(leading.map(|name| div().text_size(px(14.)).child(name)))
        .child(pixel(text.to_uppercase()));
    match tone {
        Tone::Primary => base
            .bg(col(PRIMARY))
            .border_color(col(PRIMARY))
            .text_color(col(ON_PRIMARY))
            .when(enabled, |this| this.hover(|style| style.bg(col(TEXT)).border_color(col(TEXT)).text_color(col(CANVAS)))),
        Tone::Outline => base.border_color(col(TEXT)).text_color(col(TEXT)).when(enabled, |this| this.hover(|style| style.bg(col(TEXT)).text_color(col(CANVAS)))),
        Tone::Danger => base.border_color(col(PRIMARY)).text_color(col(PRIMARY)).when(enabled, |this| this.hover(|style| style.bg(col(PRIMARY)).text_color(col(ON_PRIMARY)))),
    }
}

pub fn chip(id: impl Into<ElementId>, active: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_2()
        .h(px(28.))
        .px_2()
        .font_family(PIXEL_FAMILY)
        .font_weight(FontWeight::BOLD)
        .text_size(px(PIXEL))
        .cursor_pointer()
        .when(active, |this| this.bg(col(TEXT)).text_color(col(CANVAS)))
        .when(!active, |this| this.text_color(col(MUTED)).hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
}

pub fn stat_tile(title: &'static str, value: impl Into<SharedString>, note: Option<(String, usize)>) -> Div {
    div()
        .flex_1()
        .min_w(px(150.))
        .flex()
        .flex_col()
        .gap_2()
        .px_4()
        .py_3()
        .border_l_1()
        .border_color(col(BORDER))
        .child(label(title))
        .child(
            div()
                .flex()
                .items_baseline()
                .gap_2()
                .child(div().font_family(PIXEL_FAMILY).font_weight(FontWeight::BOLD).text_size(px(PIXEL_LARGE)).line_height(px(36.)).child(value.into()))
                .children(note.map(|(text, color)| pixel(text).text_color(col(color)))),
        )
}

pub fn nav_item(id: impl Into<ElementId>, text: &'static str, selected: bool) -> Stateful<Div> {
    div()
        .id(id.into())
        .flex()
        .flex_none()
        .items_center()
        .gap_2()
        .h(px(32.))
        .px_2()
        .cursor_pointer()
        .when(selected, |this| this.bg(col(TEXT)).text_color(col(CANVAS)))
        .when(!selected, |this| this.text_color(col(MUTED)).hover(|style| style.bg(col(HOVER)).text_color(col(TEXT))))
        .child(pixel(text.to_uppercase()))
}

pub fn icon_box(name: IconName, size: f32) -> Div {
    div()
        .size(px(size))
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .border_1()
        .border_color(col(BORDER_STRONG))
        .text_color(col(TEXT))
        .text_size(px((size * 0.5).round()))
        .child(name)
}

pub fn empty_state(name: IconName, title: impl Into<SharedString>, description: impl Into<SharedString>) -> Div {
    card().py_10().px_8().flex().flex_col().items_center().gap_2().child(icon_box(name, 40.).mb_2()).child(section_title(title)).child(muted(description))
}

pub fn segmented() -> Div {
    div().flex().flex_none().gap_1().p(px(3.)).border_1().border_color(col(BORDER)).self_start()
}
