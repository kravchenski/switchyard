use gpui_kit::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Dot {
    pub x: f32,
    pub y: f32,
    pub size: f32,
    pub color: Rgba,
    pub round: bool,
}

pub fn paint_dots(width: f32, height: f32, dots: Vec<Dot>) -> Canvas<()> {
    canvas(
        |_, _, _| {},
        move |bounds, _, window, _| {
            for dot in &dots {
                let origin = point(bounds.origin.x + px(dot.x), bounds.origin.y + px(dot.y));
                let quad = fill(Bounds::new(origin, size(px(dot.size), px(dot.size))), dot.color);
                window.paint_quad(if dot.round { quad.corner_radii(px(dot.size / 2.)) } else { quad });
            }
        },
    )
    .w(px(width))
    .h(px(height))
    .flex_none()
}

const DIGITS: [[&str; 7]; 10] = [
    ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
    ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
];

pub fn glyph(ch: char) -> [&'static str; 7] {
    match ch {
        '0'..='9' => DIGITS[ch as usize - '0' as usize],
        '.' => ["00", "00", "00", "00", "00", "11", "11"],
        '-' => ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
        '_' => ["000"; 7],
        '?' => ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
        'A' => ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
        'B' => ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
        'C' => ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
        'D' => ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
        'E' => ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
        'F' => ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
        'G' => ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
        'J' => ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
        'K' => ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
        'M' => ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
        'N' => ["10001", "10001", "11001", "10101", "10011", "10001", "10001"],
        'P' => ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
        'Q' => ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
        'U' => ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
        'X' => ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
        'Z' => ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
        'H' => ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
        'I' => ["111", "010", "010", "010", "010", "010", "111"],
        'L' => ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
        'O' => ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
        'R' => ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
        'S' => ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
        'T' => ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
        'V' => ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
        'W' => ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
        'Y' => ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
        _ => ["00000"; 7],
    }
}

pub fn text_columns(text: &str, letter_gap: usize) -> usize {
    let widths: usize = text.chars().map(|ch| glyph(ch)[0].len()).sum();
    widths + letter_gap * text.chars().count().saturating_sub(1)
}

pub struct DotText {
    pub width: f32,
    pub height: f32,
    pub dots: Vec<Dot>,
}

pub fn dot_text(text: &str, pitch: f32, fill_ratio: f32, letter_gap: usize, on: Rgba, off: Option<Rgba>) -> DotText {
    let size = (pitch * fill_ratio).max(1.);
    let mut dots = Vec::new();
    let mut column = 0usize;
    for (index, ch) in text.chars().enumerate() {
        if index > 0 {
            column += letter_gap;
        }
        let rows = glyph(ch);
        for (row, bits) in rows.iter().enumerate() {
            for (offset, bit) in bits.chars().enumerate() {
                let color = if bit == '1' { Some(on) } else { off };
                if let Some(color) = color {
                    dots.push(Dot { x: (column + offset) as f32 * pitch, y: row as f32 * pitch, size, color, round: true });
                }
            }
        }
        column += rows[0].len();
    }
    DotText { width: column as f32 * pitch - (pitch - size), height: 7. * pitch - (pitch - size), dots }
}

pub fn fit_pitch(text: &str, letter_gap: usize, width: f32, max_pitch: f32) -> f32 {
    let columns = text_columns(text, letter_gap).max(1) as f32;
    (width / columns).min(max_pitch).floor().max(2.)
}

pub fn bars(values: &[usize], rows: usize, pitch: f32, fill_ratio: f32, color: impl Fn(bool, usize) -> Rgba) -> DotText {
    let size = (pitch * fill_ratio).max(1.);
    let mut dots = Vec::new();
    for (column, value) in values.iter().enumerate() {
        for row in 0..rows {
            let lit = rows - row <= *value;
            dots.push(Dot { x: column as f32 * pitch, y: row as f32 * pitch, size, color: color(lit, column), round: true });
        }
    }
    DotText { width: values.len() as f32 * pitch - (pitch - size), height: rows as f32 * pitch - (pitch - size), dots }
}

pub fn scale_to_rows(values: &[i64], rows: usize) -> Vec<usize> {
    let max = values.iter().copied().max().unwrap_or(0).max(1) as f64;
    values.iter().map(|value| if *value <= 0 { 0 } else { ((*value as f64 / max) * rows as f64).ceil().clamp(1., rows as f64) as usize }).collect()
}

pub fn monogram(name: &str) -> [u32; 24] {
    let letter = name.chars().find(char::is_ascii_alphanumeric).unwrap_or('?').to_ascii_uppercase();
    let rows = glyph(letter);
    let width = rows[0].len();
    let left = (24 - width * 3) / 2;
    let mut bitmap = [0u32; 24];
    for (row, bits) in rows.iter().enumerate() {
        for (column, bit) in bits.chars().enumerate() {
            if bit != '1' {
                continue;
            }
            for dy in 0..3 {
                for dx in 0..3 {
                    let x = left + column * 3 + dx;
                    bitmap[1 + row * 3 + dy] |= 1 << (23 - x);
                }
            }
        }
    }
    bitmap
}

pub fn half(rows: &[u32; 24]) -> [u32; 12] {
    std::array::from_fn(|y| {
        (0..12).filter(|x| (0..2).any(|dy| (0..2).any(|dx| rows[y * 2 + dy] & (1 << (23 - (x * 2 + dx))) != 0))).fold(0, |row, x| row | 1 << (11 - x))
    })
}

pub fn bitmap_dots(rows: &[u32; 24], cell: f32, color: Rgba) -> Vec<Dot> {
    grid_dots(rows, 24, cell, color)
}

pub fn grid_dots(rows: &[u32], width: usize, cell: f32, color: Rgba) -> Vec<Dot> {
    let mut dots = Vec::new();
    for (y, row) in rows.iter().enumerate() {
        for x in 0..width {
            if row & (1 << (width - 1 - x)) != 0 {
                dots.push(Dot { x: x as f32 * cell, y: y as f32 * cell, size: cell, color, round: false });
            }
        }
    }
    dots
}

pub fn power_icon() -> [u32; 24] {
    let mut rows = [0u32; 24];
    for (y, row) in rows.iter_mut().enumerate() {
        for x in 0..24 {
            let dx = x as f32 - 11.5;
            let dy = y as f32 - 10.5;
            let distance = (dx * dx + dy * dy).sqrt();
            let angle = dx.atan2(-dy).to_degrees().abs();
            let ring = (7.6..10.2).contains(&distance) && angle > 38.;
            let bar = dx.abs() < 1.1 && (1..=11).contains(&y);
            if ring || bar {
                *row |= 1 << (23 - x);
            }
        }
    }
    rows
}

pub fn copy_icon() -> [u32; 24] {
    let ring = |x: usize, y: usize, from: usize, to: usize| (from..=to).contains(&x) && (from..=to).contains(&y) && (x < from + 2 || x > to - 2 || y < from + 2 || y > to - 2);
    std::array::from_fn(|y| {
        (0..24).filter(|x| ring(*x, y, 8, 21) || (ring(*x, y, 2, 15) && !((7..=21).contains(x) && (7..=21).contains(&y)))).fold(0, |row, x| row | 1 << (23 - x))
    })
}

pub fn check_icon() -> [u32; 24] {
    std::array::from_fn(|y| {
        (0..24)
            .filter(|x| {
                let (x, y) = (*x as f32, y as f32);
                let down = x >= 3. && x <= 9.5 && (y - (x + 8.)).abs() <= 1.6;
                let up = x >= 8.5 && x <= 21. && (y - (17. - (x - 9.))).abs() <= 1.6;
                down || up
            })
            .fold(0, |row, x| row | 1 << (23 - x))
    })
}

pub fn ease(progress: f32) -> f32 {
    let p = progress.clamp(0., 1.);
    if p < 0.5 { 2. * p * p } else { 1. - (-2. * p + 2.).powi(2) / 2. }
}

#[cfg(test)]
mod tests {
    use super::{bars, check_icon, copy_icon, dot_text, fit_pitch, half, monogram, power_icon, scale_to_rows, text_columns};
    use gpui_kit::rgb;

    #[test]
    fn lays_out_dot_text_one_glyph_after_another() {
        let on = rgb(0xffffff);
        let text = dot_text("10", 10., 0.8, 1, on, None);
        assert_eq!(text_columns("10", 1), 11);
        assert_eq!(text.width, 11. * 10. - 2.);
        assert_eq!(text.height, 70. - 2.);
        assert!(text.dots.iter().all(|dot| dot.x < text.width && dot.y < text.height));
        assert_eq!(text.dots.iter().filter(|dot| dot.x >= 60.).count(), 19);
    }

    #[test]
    fn keeps_unlit_dots_only_when_asked() {
        let lit = dot_text("1", 4., 1., 0, rgb(0xffffff), None).dots.len();
        let all = dot_text("1", 4., 1., 0, rgb(0xffffff), Some(rgb(0x000000))).dots.len();
        assert_eq!(lit, 10);
        assert_eq!(all, 35);
    }

    #[test]
    fn fits_text_into_the_width_it_has() {
        assert_eq!(fit_pitch("LIVE", 1, 210., 40.), 10.);
        assert_eq!(fit_pitch("LIVE", 1, 2100., 40.), 40.);
    }

    #[test]
    fn scales_values_to_the_rows_of_a_bar_chart() {
        assert_eq!(scale_to_rows(&[0, 5, 10], 10), vec![0, 5, 10]);
        assert_eq!(scale_to_rows(&[1, 1000], 8), vec![1, 8]);
        assert_eq!(scale_to_rows(&[], 8), Vec::<usize>::new());
        let chart = bars(&[2, 0], 3, 10., 0.5, |lit, _| if lit { rgb(0xffffff) } else { rgb(0x000000) });
        assert_eq!(chart.dots.iter().filter(|dot| dot.color == rgb(0xffffff)).count(), 2);
    }

    #[test]
    fn draws_a_monogram_from_the_first_letter() {
        let ovh = monogram("OVHcloud AI");
        assert_eq!(ovh, monogram("o"));
        assert_ne!(ovh, monogram("xAI"));
        assert!(monogram("").iter().any(|row| *row != 0));
        assert_eq!(ovh.iter().map(|row| row.count_ones()).sum::<u32>(), 9 * 16);
        assert_eq!(ovh[0], 0);
        assert!(ovh[1] & (1 << (23 - 7)) != 0);
    }

    #[test]
    fn draws_copy_and_check_icons_inside_the_grid() {
        let copy = copy_icon();
        assert!(copy[21] & (1 << (23 - 21)) != 0);
        assert!(copy[2] & (1 << (23 - 2)) != 0);
        assert_eq!(copy[12] & (1 << (23 - 12)), 0);
        let check = check_icon();
        assert!(check.iter().map(|row| row.count_ones()).sum::<u32>() > 25);
        assert_eq!(check[0], 0);
    }

    #[test]
    fn halves_a_bitmap_without_losing_thin_strokes() {
        let mut rows = [0u32; 24];
        rows[5] = 1 << (23 - 9);
        let small = half(&rows);
        assert_eq!(small[2], 1 << (11 - 4));
        assert_eq!(small.iter().map(|row| row.count_ones()).sum::<u32>(), 1);
        assert_eq!(half(&[0xffffff; 24]), [0xfff; 12]);
    }

    #[test]
    fn draws_a_power_symbol() {
        let icon = power_icon();
        assert!(icon[1] & (1 << 12) != 0);
        assert!(icon.iter().map(|row| row.count_ones()).sum::<u32>() > 60);
    }
}
