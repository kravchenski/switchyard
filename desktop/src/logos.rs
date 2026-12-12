use std::collections::HashMap;
use std::path::{Path, PathBuf};

const GRID: usize = 24;
const INNER: usize = 22;
const MAX_BYTES: usize = 8 * 1024 * 1024;
const MAX_SIDE: u32 = 4096;

pub type Bitmap = [u32; GRID];

fn logo_dir(root: &Path) -> PathBuf {
    root.join("data").join("logos")
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.') && !id.starts_with('.')
}

fn logo_file(root: &Path, id: &str) -> Result<PathBuf, String> {
    if valid_id(id) { Ok(logo_dir(root).join(format!("{id}.txt"))) } else { Err(format!("Not a provider id: {id}")) }
}

pub fn encode(rows: &Bitmap) -> String {
    rows.iter().map(|row| format!("{row:06x}\n")).collect()
}

pub fn decode(text: &str) -> Option<Bitmap> {
    let rows: Vec<u32> = text.lines().map(|line| u32::from_str_radix(line.trim(), 16).ok().filter(|row| *row < 1 << GRID)).collect::<Option<_>>()?;
    rows.try_into().ok()
}

pub fn load_all(root: &Path) -> HashMap<String, Bitmap> {
    let Ok(entries) = std::fs::read_dir(logo_dir(root)) else { return HashMap::new() };
    entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let path = entry.path();
            let id = path.file_stem()?.to_str()?.to_string();
            (path.extension()? == "txt" && valid_id(&id)).then_some(())?;
            Some((id, decode(&std::fs::read_to_string(&path).ok()?)?))
        })
        .collect()
}

pub fn save(root: &Path, id: &str, rows: &Bitmap) -> Result<(), String> {
    let file = logo_file(root, id)?;
    std::fs::create_dir_all(logo_dir(root)).map_err(|error| error.to_string())?;
    std::fs::write(file, encode(rows)).map_err(|error| error.to_string())
}

pub fn remove(root: &Path, id: &str) -> Result<(), String> {
    match std::fs::remove_file(logo_file(root, id)?) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.to_string()),
        _ => Ok(()),
    }
}

pub enum Picture {
    Bytes(Vec<u8>),
    File(PathBuf),
}

fn without_slash_before_drive(path: &str) -> &str {
    match path.as_bytes() {
        [b'/', drive, b':', ..] if drive.is_ascii_alphabetic() => &path[1..],
        _ => path,
    }
}

fn local_file_url_path(line: &str) -> Option<&str> {
    let Some(rest) = line.strip_prefix("file://") else { return Some(line) };
    let (host, path) = rest.split_at(rest.find('/').unwrap_or(rest.len()));
    (host.is_empty() || host.eq_ignore_ascii_case("localhost")).then(|| without_slash_before_drive(path))
}

fn network_path(path: &str) -> bool {
    let mut chars = path.chars();
    matches!((chars.next(), chars.next()), (Some('/' | '\\'), Some('/' | '\\')))
}

pub fn picture_path(text: &str) -> Option<PathBuf> {
    let line = text.lines().map(str::trim).find(|line| !line.is_empty() && !line.starts_with('#'))?;
    let raw = local_file_url_path(line)?;
    let bytes = raw.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        let hex = (bytes[index] == b'%').then(|| raw.get(index + 1..index + 3)).flatten().and_then(|hex| u8::from_str_radix(hex, 16).ok());
        match hex {
            Some(byte) => {
                decoded.push(byte);
                index += 3;
            }
            None => {
                decoded.push(bytes[index]);
                index += 1;
            }
        }
    }
    let text = String::from_utf8(decoded).ok()?;
    if network_path(&text) {
        return None;
    }
    let path = PathBuf::from(text);
    path.is_absolute().then_some(path)
}

pub fn pixelate_picture(picture: Picture) -> Result<Bitmap, String> {
    match picture {
        Picture::Bytes(bytes) => pixelate(&bytes),
        Picture::File(path) => pixelate_file(&path),
    }
}

pub fn pixelate_file(path: &Path) -> Result<Bitmap, String> {
    use std::io::Read;
    let file = std::fs::File::open(path).map_err(|error| format!("Could not open the picture: {error}"))?;
    let mut bytes = Vec::new();
    file.take(MAX_BYTES as u64 + 1).read_to_end(&mut bytes).map_err(|error| format!("Could not read the picture: {error}"))?;
    pixelate(&bytes)
}

pub fn pixelate(bytes: &[u8]) -> Result<Bitmap, String> {
    if bytes.len() > MAX_BYTES {
        return Err("The picture is larger than 8 MB".into());
    }
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(MAX_SIDE);
    limits.max_image_height = Some(MAX_SIDE);
    limits.max_alloc = Some(128 * 1024 * 1024);
    let mut reader = image::ImageReader::new(std::io::Cursor::new(bytes)).with_guessed_format().map_err(|error| format!("Could not read the image: {error}"))?;
    reader.limits(limits);
    let image = reader.decode().map_err(|error| format!("Could not read the image: {error}"))?.to_rgba8();
    let (width, height) = image.dimensions();
    let corners = [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)].map(|(x, y)| image.get_pixel(x, y).0);
    let transparent = corners.iter().filter(|pixel| pixel[3] < 128).count() >= 2;
    let background = corners.iter().fold([0u32; 3], |sum, pixel| [sum[0] + pixel[0] as u32, sum[1] + pixel[1] as u32, sum[2] + pixel[2] as u32]).map(|channel| (channel / 4) as i32);
    let lit = |x: u32, y: u32| {
        let [r, g, b, a] = image.get_pixel(x, y).0;
        a >= 128 && (transparent || (r as i32 - background[0]).abs() + (g as i32 - background[1]).abs() + (b as i32 - background[2]).abs() > 96)
    };
    let (mut left, mut top, mut right, mut bottom) = (width, height, 0, 0);
    for y in 0..height {
        for x in 0..width {
            if lit(x, y) {
                left = left.min(x);
                top = top.min(y);
                right = right.max(x);
                bottom = bottom.max(y);
            }
        }
    }
    if left > right {
        return Err("The image has nothing to draw".into());
    }
    let side = (right - left + 1).max(bottom - top + 1) as f32;
    let origin_x = (left + right + 1) as f32 / 2. - side / 2.;
    let origin_y = (top + bottom + 1) as f32 / 2. - side / 2.;
    let cell = side / INNER as f32;
    let offset = (GRID - INNER) / 2;
    let mut rows = [0u32; GRID];
    for gy in 0..INNER {
        for gx in 0..INNER {
            let (mut hits, mut total) = (0u32, 0u32);
            let samples = 4;
            for sy in 0..samples {
                for sx in 0..samples {
                    let x = origin_x + (gx as f32 + (sx as f32 + 0.5) / samples as f32) * cell;
                    let y = origin_y + (gy as f32 + (sy as f32 + 0.5) / samples as f32) * cell;
                    if x < 0. || y < 0. || x >= width as f32 || y >= height as f32 {
                        continue;
                    }
                    total += 1;
                    hits += lit(x as u32, y as u32) as u32;
                }
            }
            if total > 0 && hits * 5 >= total * 2 {
                rows[offset + gy] |= 1 << (GRID - 1 - (offset + gx));
            }
        }
    }
    Ok(rows)
}

#[cfg(test)]
mod tests {
    use super::{decode, encode, load_all, picture_path, pixelate, pixelate_file, remove, save};
    use std::path::PathBuf;
    use image::{ImageFormat, Rgba, RgbaImage};

    fn png(image: &RgbaImage) -> Vec<u8> {
        let mut bytes = std::io::Cursor::new(Vec::new());
        image.write_to(&mut bytes, ImageFormat::Png).unwrap();
        bytes.into_inner()
    }

    fn count(rows: &[u32; 24]) -> u32 {
        rows.iter().map(|row| row.count_ones()).sum()
    }

    #[test]
    fn draws_a_dark_mark_on_a_light_background() {
        let mut image = RgbaImage::from_pixel(100, 100, Rgba([255, 255, 255, 255]));
        for y in 20..80 {
            for x in 40..60 {
                image.put_pixel(x, y, Rgba([20, 20, 20, 255]));
            }
        }
        let rows = pixelate(&png(&image)).unwrap();
        assert_eq!(rows[0], 0);
        assert_eq!(rows[23], 0);
        assert!(rows[1..23].iter().all(|row| *row != 0));
        assert!(count(&rows) > 22 * 6 && count(&rows) < 22 * 10);
    }

    #[test]
    fn draws_a_shape_on_a_transparent_background() {
        let mut image = RgbaImage::from_pixel(64, 64, Rgba([0, 0, 0, 0]));
        for y in 0..64 {
            for x in 0..64 {
                if (x as i32 - 32).pow(2) + (y as i32 - 32).pow(2) < 20 * 20 {
                    image.put_pixel(x, y, Rgba([240, 40, 60, 255]));
                }
            }
        }
        let rows = pixelate(&png(&image)).unwrap();
        assert!(rows[12] & (1 << 12) != 0);
        assert_eq!(rows[1] & (1 << 22), 0);
        assert!(count(&rows) > 300);
    }

    #[test]
    fn refuses_an_empty_or_broken_image() {
        assert!(pixelate(&png(&RgbaImage::from_pixel(8, 8, Rgba([255, 255, 255, 255])))).is_err());
        assert!(pixelate(b"not an image").is_err());
        assert!(pixelate(&vec![0u8; 9 * 1024 * 1024]).is_err());
        assert!(pixelate(&png(&RgbaImage::new(5000, 1))).is_err());
        let big = std::env::temp_dir().join(format!("switchyard-big-picture-{}", std::process::id()));
        std::fs::write(&big, vec![0u8; 9 * 1024 * 1024]).unwrap();
        assert_eq!(pixelate_file(&big), Err("The picture is larger than 8 MB".into()));
        std::fs::remove_file(&big).ok();
        assert!(pixelate_file(std::path::Path::new("/nonexistent/picture.png")).is_err());
    }

    #[test]
    fn finds_a_picture_path_in_copied_text() {
        assert_eq!(picture_path("relative/c.png"), None);
        assert_eq!(picture_path("https://example.com/d.png"), None);
        assert_eq!(picture_path(""), None);
    }

    #[test]
    fn refuses_network_paths_in_copied_text() {
        for text in [
            r"\\host\share\x.png",
            r"\\?\UNC\host\share\x.png",
            r"\\?\C:\x.png",
            r"\\.\pipe\x",
            r"\/host/share/x.png",
            "//host/share/x.png",
            "file://host/share/x.png",
            "file://host",
            r"file://host\share\x.png",
            "file://127.0.0.1/C:/x.png",
            "file:////host/share/x.png",
            "file://///host/share/x.png",
            "file:///%5C%5Chost/share/x.png",
            "file:///%2F%2Fhost/share/x.png",
            "%5C%5Chost%5Cshare%5Cx.png",
        ] {
            assert_eq!(picture_path(text), None, "{text}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn finds_a_unix_picture_path_in_copied_text() {
        assert_eq!(picture_path("file:///home/me/My%20Logo.png\r\n"), Some(PathBuf::from("/home/me/My Logo.png")));
        assert_eq!(picture_path("# comment\nfile://localhost/tmp/a.png"), Some(PathBuf::from("/tmp/a.png")));
        assert_eq!(picture_path("  /tmp/b.webp  "), Some(PathBuf::from("/tmp/b.webp")));
    }

    #[cfg(windows)]
    #[test]
    fn finds_a_windows_picture_path_in_copied_text() {
        assert_eq!(picture_path("file:///C:/Users/me/My%20Logo.png\r\n"), Some(PathBuf::from("C:/Users/me/My Logo.png")));
        assert_eq!(picture_path("# comment\nfile://localhost/D:/a.png"), Some(PathBuf::from("D:/a.png")));
        assert_eq!(picture_path("  C:\\Users\\me\\b.webp  "), Some(PathBuf::from("C:\\Users\\me\\b.webp")));
        assert_eq!(picture_path("/tmp/b.webp"), None);
    }

    #[test]
    fn saves_loads_and_removes_a_logo() {
        let root = std::env::temp_dir().join(format!("switchyard-logos-test-{}", std::process::id()));
        let rows: [u32; 24] = std::array::from_fn(|index| (index as u32 * 7919) & 0xffffff);
        assert_eq!(decode(&encode(&rows)), Some(rows));
        assert_eq!(decode("zz"), None);
        save(&root, "my-proxy", &rows).unwrap();
        assert!(save(&root, "../escape", &rows).is_err());
        assert_eq!(load_all(&root).get("my-proxy"), Some(&rows));
        remove(&root, "my-proxy").unwrap();
        remove(&root, "my-proxy").unwrap();
        assert!(load_all(&root).is_empty());
        std::fs::remove_dir_all(&root).ok();
    }
}
