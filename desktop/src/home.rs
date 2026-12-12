use std::time::{Duration, Instant};

use gpui_kit::assets::IconName;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::*;

use crate::glyph::{bars, bitmap_dots, check_icon, copy_icon, dot_text, ease, fit_pitch, grid_dots, half, monogram, paint_dots, power_icon, scale_to_rows, Dot};
use crate::logos::Picture;
use crate::overview::{activity, detail, Activity, ProviderOverview};
use crate::pixel_logos::{brand_color, pixel_logo};
use crate::status::{now_ms, RequestLog};
use crate::ui::*;
use crate::{Health, Page, Shell};

pub const GAP: f32 = 12.;
pub const TRAIN_FOR: Duration = Duration::from_millis(2600);
const FLIP_FOR: Duration = Duration::from_millis(700);
const PITCH: f32 = 11.;
const YARD_ROWS: usize = 26;
const LABEL_COLUMNS: usize = 17;
const INK: u32 = 0x191919;
const PAPER: u32 = 0xe9eaea;
const RED: u32 = 0xf52d48;
const RED_OFF: u32 = 0xe0283f;
const SCRAMBLE: &[u8] = b"ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

pub fn request_key(request: &RequestLog) -> String {
    format!("{}|{}|{}", request.created_at, request.provider, request.model)
}

pub fn requests_per_minute(requests: &[RequestLog], now: i64) -> usize {
    requests.iter().filter(|request| now - request.created_at < 60_000 && request.created_at <= now).count()
}

pub fn minute_buckets(requests: &[RequestLog], now: i64, minutes: usize) -> Vec<i64> {
    let mut buckets = vec![0i64; minutes];
    for request in requests {
        let age = (now - request.created_at) / 60_000;
        if (0..minutes as i64).contains(&age) {
            buckets[minutes - 1 - age as usize] += 1;
        }
    }
    buckets
}

pub fn median_seconds(requests: &[RequestLog]) -> Option<f64> {
    let mut latencies: Vec<i64> = requests.iter().filter(|request| request.status == "success").filter_map(|request| request.latency_ms).take(20).collect();
    latencies.sort_unstable();
    latencies.get(latencies.len() / 2).map(|ms| *ms as f64 / 1000.)
}

pub fn seconds_text(seconds: f64) -> String {
    match seconds {
        value if value < 10. => format!("{value:.2}"),
        value if value < 100. => format!("{value:.1}"),
        value => format!("{:.0}", value.min(999.)),
    }
}

pub fn age_label(created_at: i64, now: i64) -> String {
    let seconds = ((now - created_at) / 1000).max(0);
    match seconds {
        0..=4 => "now".into(),
        5..=59 => format!("{seconds}s"),
        60..=3599 => format!("{}m", seconds / 60),
        _ => format!("{}h", seconds / 3600),
    }
}

pub fn yard_rows(tracks: usize) -> usize {
    YARD_ROWS.max(2 * tracks + 3)
}

pub fn track_rows(count: usize, rows: usize) -> Vec<usize> {
    match count {
        0 => Vec::new(),
        1 => vec![rows / 2],
        _ => (0..count).map(|index| 2 + (index * (rows - 5) + (count - 1) / 2) / (count - 1)).collect(),
    }
}

fn walk(start: (usize, usize), moves: &[(i32, i32, usize)]) -> Vec<(usize, usize)> {
    let mut cells = vec![start];
    let (mut x, mut y) = (start.0 as i32, start.1 as i32);
    for (dx, dy, steps) in moves {
        for _ in 0..*steps {
            x += dx;
            y += dy;
            cells.push((x.max(0) as usize, y.max(0) as usize));
        }
    }
    cells
}

fn alpha(color: u32, a: f32) -> Rgba {
    Rgba { a, ..rgb(color) }
}

fn unit(lines: &[(&str, bool)], color: Rgba, strong: Rgba) -> Div {
    div().flex().flex_col().flex_none().pl_1().children(lines.iter().map(|(text, bold)| {
        if *bold {
            div().text_size(px(20.)).line_height(px(24.)).font_weight(FontWeight::BOLD).text_color(strong).child(text.to_string())
        } else {
            div().text_size(px(12.)).line_height(px(15.)).text_color(color).child(text.to_string())
        }
    }))
}

struct Track<'a> {
    row: &'a ProviderOverview,
    state: Activity,
    y: usize,
    cells: Vec<(usize, usize)>,
}

impl Shell {
    pub(crate) fn note_requests(&mut self) {
        let Some(status) = &self.status else { return };
        let first = self.seen.is_empty();
        let earlier = Instant::now() - TRAIN_FOR - FLIP_FOR;
        let keys: Vec<String> = status.requests.iter().map(request_key).collect();
        self.seen.retain(|key, _| keys.contains(key));
        for key in keys {
            self.seen.entry(key).or_insert(if first { earlier } else { Instant::now() });
        }
    }

    pub(crate) fn logo_rows(&self, id: &str) -> [u32; 24] {
        self.custom_logos.get(id).or_else(|| pixel_logo(id)).copied().unwrap_or_else(|| monogram(&self.name_of(id)))
    }

    pub(crate) fn brand(&self, id: &str) -> Option<Rgba> {
        brand_color(id).filter(|_| !self.custom_logos.contains_key(id)).map(rgb)
    }

    pub(crate) fn mark(&self, id: &str, size: f32) -> Div {
        let rows = self.logo_rows(id);
        let color = self.brand(id).unwrap_or(col(TEXT));
        let (side, dots) = if size < 24. { (18., grid_dots(&half(&rows), 12, 1.5, color)) } else { (24., bitmap_dots(&rows, 1., color)) };
        div().size(px(side)).flex_none().child(paint_dots(side, side, dots))
    }

    pub(crate) fn logo_tile(&self, id: &str, size: f32) -> Div {
        let icon = (size * 0.67).round();
        div()
            .size(px(size))
            .flex_none()
            .rounded(px(size * 0.22))
            .bg(col(HOVER))
            .flex()
            .items_center()
            .justify_center()
            .child(paint_dots(icon, icon, bitmap_dots(&self.logo_rows(id), icon / 24., self.brand(id).unwrap_or(col(TEXT)))))
    }

    pub(crate) fn toast_visible(&self) -> bool {
        self.toast.as_ref().is_some_and(|toast| toast.at.elapsed() < toast.life() + crate::TOAST_EXIT)
    }

    fn apply_logo(&mut self, target: LogoTarget, result: Result<[u32; 24], String>) {
        let result = result.and_then(|rows| match &target {
            LogoTarget::Provider(id) => crate::logos::save(&self.gateway.config.root, id, &rows).map(|_| rows),
            LogoTarget::NewProvider => Ok(rows),
        });
        match (target, result) {
            (LogoTarget::Provider(id), Ok(rows)) => {
                self.custom_logos.insert(id, rows);
                self.message = Some((true, "Logo updated".into()));
            }
            (LogoTarget::NewProvider, Ok(rows)) => self.new_logo = Some(rows),
            (_, Err(error)) => self.message = Some((false, error)),
        }
    }

    fn load_logo(&mut self, target: LogoTarget, picture: Picture, cx: &mut Context<Self>) {
        cx.spawn(async move |this, cx| {
            let result = cx.background_executor().spawn(async move { crate::logos::pixelate_picture(picture) }).await;
            this.update(cx, |shell, cx| {
                shell.apply_logo(target, result);
                cx.notify();
            })
            .ok();
        })
        .detach();
    }

    pub(crate) fn choose_logo(&mut self, target: LogoTarget, cx: &mut Context<Self>) {
        let picked = cx.prompt_for_paths(PathPromptOptions { files: true, directories: false, multiple: false, prompt: Some("Use as logo".into()) });
        cx.spawn(async move |this, cx| {
            let Ok(Ok(Some(paths))) = picked.await else { return };
            let Some(path) = paths.into_iter().next() else { return };
            this.update(cx, |shell, cx| shell.load_logo(target, Picture::File(path), cx)).ok();
        })
        .detach();
    }

    pub(crate) fn paste_logo(&mut self, target: LogoTarget, cx: &mut Context<Self>) {
        let picture = cx.read_from_clipboard().and_then(|item| {
            item.entries().iter().find_map(|entry| match entry {
                ClipboardEntry::Image(image) => Some(Picture::Bytes(image.bytes.clone())),
                ClipboardEntry::ExternalPaths(paths) => paths.paths().first().cloned().map(Picture::File),
                ClipboardEntry::String(text) => crate::logos::picture_path(text.text()).map(Picture::File),
            })
        });
        match picture {
            Some(picture) => self.load_logo(target, picture, cx),
            None => self.message = Some((false, "The clipboard has no picture. Copy an image or an image file first.".into())),
        }
    }

    fn drop_logo(&mut self, target: LogoTarget, paths: &ExternalPaths, cx: &mut Context<Self>) {
        if let Some(path) = paths.paths().first() {
            self.load_logo(target, Picture::File(path.clone()), cx);
        }
    }

    fn reset_logo(&mut self, id: &str) {
        match crate::logos::remove(&self.gateway.config.root, id) {
            Ok(()) => {
                self.custom_logos.remove(id);
                self.message = Some((true, "Back to the letter".into()));
            }
            Err(error) => self.message = Some((false, error)),
        }
    }

    pub(crate) fn logo_drop_tile(&self, id: &'static str, rows: [u32; 24], color: Rgba, target: LogoTarget, size: f32, cx: &mut Context<Self>) -> Stateful<Div> {
        let icon = (size * 0.67).round();
        div()
            .id(id)
            .size(px(size))
            .flex_none()
            .rounded(px(size * 0.22))
            .bg(col(HOVER))
            .border_1()
            .border_color(col(HOVER))
            .flex()
            .items_center()
            .justify_center()
            .drag_over::<ExternalPaths>(|style, _, _, _| style.border_color(col(PRIMARY)))
            .on_drop(cx.listener(move |shell, paths: &ExternalPaths, _, cx| {
                shell.drop_logo(target.clone(), paths, cx);
                cx.notify();
            }))
            .child(paint_dots(icon, icon, bitmap_dots(&rows, icon / 24., color)))
    }

    pub(crate) fn logo_buttons(&self, prefix: &'static str, target: LogoTarget, cx: &mut Context<Self>) -> Div {
        let paste = target.clone();
        div()
            .flex()
            .flex_none()
            .gap_2()
            .child(button(SharedString::from(format!("{prefix}-paste")), "Paste", Some(IconName::Copy), Tone::Outline, true).on_click(cx.listener(move |shell, _, _, cx| {
                shell.paste_logo(paste.clone(), cx);
                cx.notify();
            })))
            .child(button(SharedString::from(format!("{prefix}-pick")), "Choose", Some(IconName::Plus), Tone::Outline, true).on_click(cx.listener(move |shell, _, _, cx| {
                shell.choose_logo(target.clone(), cx);
            })))
    }

    pub(crate) fn render_logo_picker(&self, id: &str, cx: &mut Context<Self>) -> Option<Div> {
        if pixel_logo(id).is_some() {
            return None;
        }
        let custom = self.custom_logos.contains_key(id);
        let reset = id.to_string();
        let target = LogoTarget::Provider(id.to_string());
        Some(
            card()
                .p_5()
                .flex()
                .items_center()
                .gap_5()
                .child(self.logo_drop_tile("logo-drop", self.logo_rows(id), self.brand(id).unwrap_or(col(TEXT)), target.clone(), 72., cx))
                .child(
                    div()
                        .flex_1()
                        .min_w_0()
                        .flex()
                        .flex_col()
                        .gap_1()
                        .child(div().text_size(px(16.)).font_weight(FontWeight::SEMIBOLD).child("Logo"))
                        .child(muted(if custom { "Drawn from your picture." } else { "The first letter until you add a picture: paste one, choose a file or drop it on the tile." }).text_size(px(13.))),
                )
                .when(custom, |this| {
                    this.child(button("logo-reset", "Use the letter", None, Tone::Outline, true).on_click(cx.listener(move |shell, _, _, cx| {
                        shell.reset_logo(&reset);
                        cx.notify();
                    })))
                })
                .child(self.logo_buttons("logo", target, cx)),
        )
    }

    pub(crate) fn animating(&self) -> bool {
        self.splash.is_some() || self.toast_visible() || (self.page == Page::Home && self.seen.values().any(|at| at.elapsed() < TRAIN_FOR + FLIP_FOR))
    }

    fn seen_for(&self, request: &RequestLog) -> Option<Duration> {
        self.seen.get(&request_key(request)).map(Instant::elapsed)
    }

    fn requests(&self) -> &[RequestLog] {
        self.status.as_ref().map(|status| status.requests.as_slice()).unwrap_or(&[])
    }

    fn connected(&self) -> Vec<(&ProviderOverview, Activity)> {
        self.overview.iter().map(|row| (row, activity(row, self.live(&row.id)))).filter(|(_, state)| *state != Activity::NotConnected).collect()
    }

    fn last_latency(&self, provider: &str) -> Option<i64> {
        self.requests().iter().find(|request| request.provider == provider && request.status == "success").and_then(|request| request.latency_ms)
    }

    pub(crate) fn render_home(&self, cx: &mut Context<Self>) -> AnyElement {
        let width = self.content_width;
        let side = ((width - GAP) / 3.).floor();
        let yard = width - GAP - side;
        let quarter = ((width - 2. * GAP) / 4.).floor();
        let gateway = quarter.max(340.);
        let board = width - 2. * GAP - gateway - quarter;
        div()
            .flex()
            .flex_col()
            .gap(px(GAP))
            .children(self.render_secret_banner(cx))
            .child(div().flex().gap(px(GAP)).child(self.render_yard(yard)).child(self.render_rate(side)))
            .child(div().flex().gap(px(GAP)).child(self.render_gateway_tile(gateway, cx)).child(self.render_latency(quarter)).child(self.render_departures(board)))
            .child(self.render_keys(cx))
            .into_any_element()
    }

    fn render_yard(&self, width: f32) -> Div {
        let inner = width - 48.;
        let connected = self.connected();
        let yard_rows = yard_rows(connected.len());
        let height = yard_rows as f32 * PITCH;
        let base = tile().w(px(width)).flex_none().h(px(height + 48.));
        if connected.is_empty() {
            return base.flex().flex_col().justify_center().items_center().gap_2().child(section_title("No tracks yet")).child(muted("Connect a provider and its track appears here."));
        }
        let columns = (inner / PITCH).floor() as usize;
        let end = columns.saturating_sub(LABEL_COLUMNS).max(20);
        let trunk = yard_rows / 2;
        let switch = (end as f32 * 0.42).round() as usize;
        let entry = walk((8, trunk), &[(1, 0, switch - 8)]);
        let tracks: Vec<Track> = connected
            .iter()
            .zip(track_rows(connected.len(), yard_rows))
            .map(|(&(row, state), y)| {
                let rise = y.abs_diff(trunk);
                let dy = if y > trunk { 1 } else { -1 };
                Track { row, state, y, cells: walk((switch, trunk), &[(1, dy, rise), (1, 0, end.saturating_sub(switch + rise))]) }
            })
            .collect();
        let trains: Vec<(usize, f32, bool)> = self
            .requests()
            .iter()
            .filter_map(|request| {
                let elapsed = self.seen_for(request)?;
                let track = tracks.iter().position(|track| track.row.id == request.provider)?;
                (elapsed < TRAIN_FOR).then(|| (track, elapsed.as_secs_f32() / TRAIN_FOR.as_secs_f32(), request.status != "success"))
            })
            .collect();
        let mut dots = Vec::new();
        let grid = col(HOVER);
        for row in 0..yard_rows {
            for column in 0..columns {
                dots.push(Dot { x: column as f32 * PITCH + 4.5, y: row as f32 * PITCH + 4.5, size: 3., color: grid, round: true });
            }
        }
        let rail = |cell: (usize, usize), color: Rgba, size: f32, dots: &mut Vec<Dot>| {
            let offset = (PITCH - size) / 2.;
            dots.push(Dot { x: cell.0 as f32 * PITCH + offset, y: cell.1 as f32 * PITCH + offset, size, color, round: true });
        };
        let busy_entry = !trains.is_empty();
        for cell in &entry {
            rail(*cell, col(if busy_entry { RAIL_BUSY } else { RAIL }), 6., &mut dots);
        }
        let set_track = trains.iter().min_by(|a, b| a.1.total_cmp(&b.1)).map(|train| train.0);
        for (index, track) in tracks.iter().enumerate() {
            let busy = trains.iter().any(|train| train.0 == index);
            for (step, cell) in track.cells.iter().enumerate() {
                let color = if track.state == Activity::Inactive {
                    alpha(RED, 0.45)
                } else if set_track == Some(index) && (1..4).contains(&step) {
                    col(MUTED)
                } else {
                    col(if busy { RAIL_BUSY } else { RAIL })
                };
                rail(*cell, color, 6., &mut dots);
            }
        }
        for (track, progress, failed) in &trains {
            let path: Vec<(usize, usize)> = entry.iter().chain(tracks[*track].cells.iter().skip(1)).copied().collect();
            let head = (ease(*progress) * (path.len() - 1) as f32).floor() as usize;
            for trail in 0..4usize {
                let Some(cell) = head.checked_sub(trail).and_then(|index| path.get(index)) else { break };
                let color = match (failed, trail) {
                    (true, 0) => rgb(RED),
                    (true, _) => alpha(RED, 0.7),
                    (false, 0) => col(TEXT),
                    (false, 1) => alpha(0xe9eaea, 0.85),
                    (false, _) => alpha(0xe9eaea, 0.55),
                };
                rail(*cell, color, if trail == 0 { 10. } else { 8. }, &mut dots);
            }
        }
        let label_x = end as f32 * PITCH + 14.;
        let label_width = inner - label_x;
        let figure = div()
            .relative()
            .w(px(inner))
            .h(px(height))
            .child(paint_dots(inner, height, dots))
            .child(div().absolute().left(px(0.)).top(px(trunk as f32 * PITCH - 4.)).w(px(84.)).flex().justify_end().text_size(px(14.)).font_weight(FontWeight::MEDIUM).text_color(col(if busy_entry { TEXT } else { MUTED })).child("Agents"))
            .children(tracks.iter().enumerate().map(|(index, track)| {
                let busy = trains.iter().any(|train| train.0 == index);
                let down = track.state == Activity::Inactive;
                let latency = if down { "down".to_string() } else { self.last_latency(&track.row.id).map(|ms| format!("{:.2}", ms as f64 / 1000.)).unwrap_or_else(|| "—".into()) };
                div()
                    .absolute()
                    .left(px(label_x))
                    .top(px(track.y as f32 * PITCH - 4.))
                    .w(px(label_width))
                    .flex()
                    .justify_between()
                    .gap_2()
                    .text_size(px(14.))
                    .line_height(px(20.))
                    .child(div().min_w_0().truncate().font_weight(FontWeight::MEDIUM).text_color(col(if busy { TEXT } else { MUTED })).child(self.name_of(&track.row.id)))
                    .child(div().flex_none().text_color(if down { rgb(RED) } else { col(MUTED) }).child(latency))
            }));
        base.child(figure)
    }

    fn render_rate(&self, width: f32) -> Div {
        let inner = width - 48.;
        let now = now_ms();
        let online = self.health == Health::Online;
        let rate = if online { requests_per_minute(self.requests(), now) } else { 0 };
        let text = format!("{:>3}", rate.min(999));
        let pitch = fit_pitch(&text, 1, inner - 86., 24.);
        let digits = dot_text(&text, pitch, 0.76, 1, rgb(INK), Some(rgb(RED_OFF)));
        let buckets = minute_buckets(self.requests(), now, 30);
        let total: i64 = buckets.iter().sum();
        let chart_pitch = inner / 30.;
        let rows = ((yard_rows(self.connected().len()) as f32 * PITCH - digits.height - 24.) / chart_pitch).floor().max(4.) as usize;
        let levels = if online { scale_to_rows(&buckets, rows) } else { vec![0; 30] };
        let peak = levels.iter().enumerate().max_by_key(|(index, level)| (**level, *index)).filter(|(_, level)| **level > 0).map(|(index, _)| index);
        let chart = bars(&levels, rows, chart_pitch, 0.72, |lit, column| if !lit { rgb(RED_OFF) } else if Some(column) == peak { rgb(PAPER) } else { rgb(INK) });
        div()
            .rounded(px(28.))
            .bg(rgb(RED))
            .p(px(24.))
            .flex_1()
            .min_w_0()
            .flex()
            .flex_col()
            .justify_between()
            .gap_6()
            .text_color(rgb(INK))
            .child(
                div()
                    .flex()
                    .items_end()
                    .gap_3()
                    .child(paint_dots(digits.width, digits.height, digits.dots))
                    .child(unit(&[("req", true), ("per min", false), (&format!("{total} in 30m"), false)], rgb(INK), rgb(INK))),
            )
            .child(paint_dots(chart.width, chart.height, chart.dots))
    }

    fn render_gateway_tile(&self, width: f32, cx: &mut Context<Self>) -> Div {
        let inner = width - 48.;
        let dark = is_dark();
        let paper = if dark { rgb(PAPER) } else { rgb(0xffffff) };
        let word = match self.health {
            Health::Online => "LIVE",
            Health::Starting => "BOOT",
            Health::Stopped if self.running => "BOOT",
            Health::Stopped => "OFF_",
        };
        let pitch = fit_pitch(word, 1, inner, 16.);
        let text = dot_text(word, pitch, 0.74, 1, rgb(INK), Some(rgb(0xd3d4d4)));
        let recent: Vec<&RequestLog> = self.requests().iter().take(24).collect();
        let strip = (0..24).rev().map(|index| match recent.get(index) {
            Some(request) if request.status == "success" => rgb(INK),
            Some(_) => rgb(RED),
            None => rgb(0xc4c5c5),
        });
        let enabled = !self.busy && self.health != Health::Starting;
        let running = self.health == Health::Online || self.running;
        let address = self.api_url().trim_start_matches("http://").to_string();
        let (host, rest) = address.split_once(':').map(|(host, rest)| (host.to_string(), format!(":{rest}"))).unwrap_or((address.clone(), String::new()));
        let power = bitmap_dots(&power_icon(), 2., if running { rgb(PAPER) } else { rgb(INK) });
        div()
            .w(px(width))
            .flex_none()
            .rounded(px(28.))
            .bg(paper)
            .p(px(24.))
            .flex()
            .flex_col()
            .gap_4()
            .text_color(rgb(INK))
            .child(paint_dots(text.width, text.height, text.dots))
            .child(div().mt_auto().flex().justify_between().children(strip.map(|color| div().w(px(5.)).h(px(18.)).rounded(px(3.)).bg(color))))
            .child(
                div()
                    .flex()
                    .gap(px(10.))
                    .child(
                        div()
                            .id("gateway-readout")
                            .flex_1()
                            .min_w_0()
                            .rounded(px(16.))
                            .bg(rgb(INK))
                            .pl(px(16.))
                            .pr(px(14.))
                            .flex()
                            .items_center()
                            .gap_3()
                            .cursor_pointer()
                            .hover(|style| style.bg(rgb(0x262626)))
                            .child(
                                div()
                                    .flex_1()
                                    .min_w_0()
                                    .flex()
                                    .flex_col()
                                    .child(div().text_size(px(18.)).line_height(px(24.)).font_weight(FontWeight::SEMIBOLD).text_color(rgb(PAPER)).truncate().child(host))
                                    .child(div().text_size(px(14.)).line_height(px(20.)).text_color(rgb(if self.copied { RED } else { 0x858686 })).truncate().child(if self.copied { "copied".to_string() } else { rest })),
                            )
                            .child(paint_dots(24., 24., bitmap_dots(&if self.copied { check_icon() } else { copy_icon() }, 1., rgb(if self.copied { RED } else { 0x858686 }))))
                            .on_click(cx.listener(|shell, _, _, cx| {
                                shell.copy_url(cx);
                                cx.notify();
                            })),
                    )
                    .child(
                        div()
                            .id("gateway-power")
                            .w(px(84.))
                            .h(px(84.))
                            .flex_none()
                            .rounded(px(20.))
                            .bg(rgb(if running { INK } else { RED }))
                            .border_b(px(3.))
                            .border_color(rgb(if running { 0x000000 } else { 0xb81f35 }))
                            .flex()
                            .items_center()
                            .justify_center()
                            .when(!enabled, |this| this.opacity(0.5))
                            .when(enabled, |this| {
                                this.cursor_pointer().on_click(cx.listener(|shell, _, _, cx| {
                                    shell.toggle_gateway(cx);
                                    cx.notify();
                                }))
                            })
                            .child(paint_dots(48., 48., power)),
                    ),
            )
    }

    fn render_latency(&self, width: f32) -> Div {
        let inner = width - 48.;
        let recent: Vec<&RequestLog> = self.requests().iter().take(30).collect();
        let median = median_seconds(self.requests());
        let text = seconds_text(median.unwrap_or(0.));
        let pitch = fit_pitch(&text, 1, inner - 72., 12.);
        let digits = dot_text(&text, pitch, 0.72, 1, if median.is_some() { col(TEXT) } else { col(RAIL) }, Some(col(DOT_OFF)));
        let latencies: Vec<i64> = recent.iter().rev().map(|request| request.latency_ms.unwrap_or(0)).collect();
        let mut padded = vec![0i64; 30usize.saturating_sub(latencies.len())];
        padded.extend(latencies);
        let failed: Vec<bool> = {
            let mut flags = vec![false; 30usize.saturating_sub(recent.len())];
            flags.extend(recent.iter().rev().map(|request| request.status != "success"));
            flags
        };
        let rows = 10;
        let levels: Vec<usize> = scale_to_rows(&padded, rows).into_iter().zip(&failed).map(|(level, failed)| if *failed { rows } else { level }).collect();
        let chart = bars(&levels, rows, inner / 30., 0.66, |lit, column| match (lit, failed[column], column == 29) {
            (false, _, _) => col(DOT_OFF),
            (true, true, _) | (true, _, true) => rgb(RED),
            _ => col(MUTED),
        });
        tile()
            .w(px(width))
            .flex_none()
            .flex()
            .flex_col()
            .gap_4()
            .child(
                div()
                    .flex()
                    .items_end()
                    .gap_2()
                    .child(paint_dots(digits.width, digits.height, digits.dots))
                    .child(unit(&[("s", true), ("median", false), ("latency", false)], col(MUTED), col(TEXT))),
            )
            .child(div().mt_auto().child(paint_dots(chart.width, chart.height, chart.dots)))
    }

    fn render_departures(&self, width: f32) -> Div {
        let now = now_ms();
        let columns: [(&str, f32); 5] = [("Time", 64.), ("Model", 0.), ("Track", 140.), ("Sec", 56.), ("", 56.)];
        let header = div().flex().px(px(14.)).pb_2().text_size(px(12.)).text_color(col(FAINT)).children(columns.iter().map(|(title, width)| cell(*width).child(*title)));
        let rows = self.requests().iter().take(5).enumerate().map(|(index, request)| {
            let flip = self.seen_for(request).filter(|elapsed| *elapsed < FLIP_FOR).map(|elapsed| elapsed.as_millis() as usize);
            let failed = request.status != "success";
            let slow = request.latency_ms.is_some_and(|ms| ms > 2000);
            let status = if failed { "fail" } else if slow { "slow" } else { "" };
            let texts = [
                age_label(request.created_at, now),
                request.model.clone(),
                self.name_of(&request.provider),
                request.latency_ms.map(|ms| format!("{:.2}", ms as f64 / 1000.)).unwrap_or_else(|| "—".into()),
                status.to_string(),
            ];
            let mut offset = 0usize;
            let cells = columns.iter().zip(texts).enumerate().map(|(column, ((_, width), text))| {
                let shown: String = text
                    .to_uppercase()
                    .chars()
                    .enumerate()
                    .map(|(position, ch)| match flip {
                        Some(ms) if ch != ' ' && ms < 140 + (offset + position) * 16 => SCRAMBLE[(offset + position * 7 + ms / 50) % SCRAMBLE.len()] as char,
                        _ => ch,
                    })
                    .collect();
                offset += text.chars().count();
                let color = match column {
                    0 => col(MUTED),
                    4 => rgb(RED),
                    _ => col(TEXT),
                };
                cell(*width).truncate().text_color(color).child(shown)
            });
            div()
                .flex()
                .items_center()
                .h(px(34.))
                .px(px(14.))
                .rounded(px(10.))
                .text_size(px(14.))
                .font_weight(FontWeight::MEDIUM)
                .when(index == 0, |this| this.bg(col(HOVER)))
                .children(cells)
        });
        let requests = self.requests();
        tile()
            .w(px(width))
            .flex_none()
            .flex()
            .flex_col()
            .gap(px(6.))
            .child(header)
            .children(rows)
            .when(requests.is_empty(), |this| this.child(div().px(px(14.)).child(muted(if self.health == Health::Online { "Waiting for the first request." } else { "Run the gateway and point an agent at it." }))))
    }

    pub(crate) fn provider_key(&self, row: &ProviderOverview, cx: &mut Context<Self>) -> Stateful<Div> {
        let live = self.live(&row.id);
        let state = activity(row, live);
        let paper = if is_dark() { rgb(PAPER) } else { rgb(0xffffff) };
        let busy = self.requests().iter().any(|request| request.provider == row.id && self.seen_for(request).is_some_and(|elapsed| elapsed < TRAIN_FOR));
        let name = self.name_of(&row.id);
        let rows = self.logo_rows(&row.id);
        let brand = self.brand(&row.id);
        let (look, corner, note) = match state {
            Activity::NotConnected => (
                Look { bg: col(HOVER), fg: col(TEXT), sub: col(FAINT), edge: col(CANVAS), logo: brand.unwrap_or(col(MUTED)) },
                plus_mark(col(FAINT)),
                if row.kind == "api-key" { "free key".to_string() } else { "sign in".to_string() },
            ),
            Activity::Inactive => (
                Look { bg: rgb(0x2a2a2a), fg: rgb(0x858686), sub: rgb(0x858686), edge: rgb(0x1a1a1a), logo: rgb(0x858686) },
                led(rgb(RED), true),
                "down".to_string(),
            ),
            _ => (
                Look { bg: paper, fg: rgb(INK), sub: rgb(0x585959), edge: rgb(0x9fa0a0), logo: brand.unwrap_or(rgb(INK)) },
                led(rgb(INK), busy),
                if state == Activity::Degraded { state.label().to_lowercase() } else { self.last_latency(&row.id).map(|ms| format!("{:.2}s", ms as f64 / 1000.)).unwrap_or_else(|| detail(row, live)) },
            ),
        };
        let id = row.id.clone();
        key(SharedString::from(format!("key-{}", row.id)), look, paint_dots(48., 48., bitmap_dots(&rows, 2., look.logo)).into_any_element(), corner, name, note).on_click(cx.listener(move |shell, _, _, cx| {
            shell.selected_provider = Some(id.clone());
            shell.page = Page::Provider;
            shell.message = None;
            cx.notify();
        }))
    }

    fn render_keys(&self, cx: &mut Context<Self>) -> Div {
        let keys: Vec<Stateful<Div>> = self.connected().into_iter().map(|(row, _)| self.provider_key(row, cx).flex_1().min_w_0().max_w(px(180.))).collect();
        let plus: [u32; 24] = std::array::from_fn(|y| match y {
            2..=8 | 15..=21 => 0b0000_0000_0111_1110_0000_0000,
            9..=14 => 0b0011_1111_1111_1111_1111_1100,
            _ => 0,
        });
        let add = div()
            .id("key-add")
            .flex_1()
            .min_w_0()
            .max_w(px(180.))
            .h(px(KEY_HEIGHT))
            .rounded(px(18.))
            .bg(rgb(RED))
            .border_b(px(3.))
            .border_color(rgb(0xb81f35))
            .flex()
            .items_center()
            .justify_center()
            .cursor_pointer()
            .hover(|style| style.opacity(0.92))
            .child(paint_dots(72., 72., bitmap_dots(&plus, 3., rgb(INK))))
            .on_click(cx.listener(|shell, _, _, cx| {
                shell.page = Page::Providers;
                shell.message = None;
                cx.notify();
            }));
        tile().p(px(20.)).flex().gap(px(10.)).children(keys).child(add)
    }
}

#[derive(Clone)]
pub enum LogoTarget {
    Provider(String),
    NewProvider,
}

pub const KEY_HEIGHT: f32 = 136.;
pub const KEY_MIN: f32 = 160.;

pub fn key_width(width: f32) -> f32 {
    let columns = ((width + GAP) / (KEY_MIN + GAP)).floor().max(1.);
    ((width - GAP * (columns - 1.)) / columns).floor()
}

#[derive(Clone, Copy)]
pub struct Look {
    bg: Rgba,
    fg: Rgba,
    sub: Rgba,
    edge: Rgba,
    logo: Rgba,
}

fn led(color: Rgba, lit: bool) -> AnyElement {
    div().size(px(9.)).rounded_full().border(px(1.5)).border_color(color).when(lit, |this| this.bg(color)).into_any_element()
}

fn plus_mark(color: Rgba) -> AnyElement {
    let rows: [u32; 24] = std::array::from_fn(|y| match y {
        0..=2 | 6..=8 => 0b0000_0000_0000_0000_0011_1000,
        3..=5 => 0b0000_0000_0000_0001_1111_1111,
        _ => 0,
    });
    paint_dots(9., 9., bitmap_dots(&rows, 1., color).into_iter().map(|dot| Dot { x: dot.x - 15., ..dot }).collect()).into_any_element()
}

fn key(id: impl Into<ElementId>, look: Look, logo: AnyElement, corner: AnyElement, name: String, note: String) -> Stateful<Div> {
    div()
        .id(id.into())
        .h(px(KEY_HEIGHT))
        .rounded(px(18.))
        .bg(look.bg)
        .border_b(px(3.))
        .border_color(look.edge)
        .p(px(14.))
        .flex()
        .flex_col()
        .justify_between()
        .cursor_pointer()
        .hover(|style| style.opacity(0.92))
        .child(div().flex().justify_between().items_start().child(logo).child(corner))
        .child(
            div()
                .flex()
                .flex_col()
                .child(div().text_size(px(14.)).font_weight(FontWeight::SEMIBOLD).text_color(look.fg).truncate().child(name))
                .child(div().text_size(px(12.)).text_color(look.sub).truncate().child(note)),
        )
}

#[cfg(test)]
mod tests {
    use super::{age_label, key_width, median_seconds, minute_buckets, requests_per_minute, seconds_text, track_rows, yard_rows};
    use crate::status::RequestLog;

    fn request(created_at: i64, status: &str, latency_ms: Option<i64>) -> RequestLog {
        RequestLog { created_at, provider: "groq".into(), model: "m".into(), status: status.into(), latency_ms, error: None, decision_id: None }
    }

    #[test]
    fn counts_requests_of_the_last_minute() {
        let now = 1_000_000;
        let requests = [request(now - 1_000, "success", None), request(now - 59_000, "error", None), request(now - 61_000, "success", None)];
        assert_eq!(requests_per_minute(&requests, now), 2);
    }

    #[test]
    fn buckets_requests_by_minute_oldest_first() {
        let now = 10 * 60_000;
        let requests = [request(now - 1, "success", None), request(now - 2, "success", None), request(now - 2 * 60_000 - 5, "success", None), request(now - 40 * 60_000, "success", None)];
        assert_eq!(minute_buckets(&requests, now, 3), vec![1, 0, 2]);
    }

    #[test]
    fn takes_the_median_of_recent_successes() {
        let requests = [request(0, "success", Some(400)), request(0, "error", Some(9000)), request(0, "success", Some(200)), request(0, "success", Some(1300))];
        assert_eq!(median_seconds(&requests), Some(0.4));
        assert_eq!(median_seconds(&[]), None);
        assert_eq!(seconds_text(0.4123), "0.41");
        assert_eq!(seconds_text(12.34), "12.3");
        assert_eq!(seconds_text(4321.), "999");
    }

    #[test]
    fn labels_ages_compactly() {
        assert_eq!(age_label(0, 2_000), "now");
        assert_eq!(age_label(0, 42_000), "42s");
        assert_eq!(age_label(0, 3 * 60_000), "3m");
        assert_eq!(age_label(0, 2 * 3_600_000), "2h");
    }

    #[test]
    fn fills_each_row_of_keys() {
        assert_eq!(key_width(1100.), 173.);
        assert_eq!(key_width(100.), 100.);
        let width = key_width(1360.);
        let columns = ((1360. + 12.) / (width + 12.)).floor();
        assert!(width >= 160.);
        assert!(columns * width + (columns - 1.) * 12. <= 1360.);
    }

    #[test]
    fn spreads_tracks_over_the_yard() {
        assert_eq!(track_rows(0, 26), Vec::<usize>::new());
        assert_eq!(track_rows(1, 26), vec![13]);
        let rows = track_rows(8, yard_rows(8));
        assert_eq!(rows.len(), 8);
        assert_eq!(rows[0], 2);
        assert_eq!(*rows.last().unwrap(), 23);
        assert!(rows.windows(2).all(|pair| pair[1] > pair[0]));
    }

    #[test]
    fn grows_the_yard_so_every_track_keeps_room_for_its_label() {
        assert_eq!(yard_rows(8), 26);
        for count in [9, 12, 20, 30] {
            let height = yard_rows(count);
            let rows = track_rows(count, height);
            assert_eq!(rows.len(), count);
            assert!(rows.windows(2).all(|pair| pair[1] >= pair[0] + 2));
            assert!(*rows.last().unwrap() <= height - 3);
        }
    }
}
