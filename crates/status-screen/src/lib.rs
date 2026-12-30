//! Native SH1107 OLED status screen service.
//!
//! The service deliberately keeps the I²C protocol and framebuffer rendering
//! independent from the HTTP polling loop so both pieces can be tested without
//! hardware.

use std::fs::{File, OpenOptions};
use std::io::{self, Write};
use std::os::fd::AsRawFd;
use std::path::Path;
use std::time::Duration;

use serde::Deserialize;
use thiserror::Error;
use tokio::time::sleep;
use tracing::{info, warn};

pub const WIDTH: usize = 128;
pub const HEIGHT: usize = 128;
const PAGE_COUNT: usize = HEIGHT / 8;
const I2C_SLAVE: nix::libc::c_ulong = 0x0703;

#[derive(Debug, Error)]
pub enum StatusScreenError {
    #[error("I²C error: {0}")]
    Io(#[from] io::Error),
    #[error("HTTP error: {0}")]
    Http(#[from] reqwest::Error),
    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("invalid status screen configuration: {0}")]
    Config(String),
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub enabled: bool,
    pub bus: String,
    pub address: u16,
    pub rotation: u16,
    pub brightness: u8,
    pub refresh_interval_ms: u64,
    pub pages: Vec<Page>,
    #[serde(default)]
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub id: String,
    pub title: String,
    pub duration_seconds: u64,
    pub widgets: Vec<Widget>,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Widget {
    pub id: String,
    #[serde(rename = "type")]
    pub widget_type: WidgetType,
    pub enabled: bool,
}

#[derive(Debug, Clone, Copy, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum WidgetType {
    Hostname,
    NetworkAddresses,
    NetworkTraffic,
    Disks,
    StoragePools,
    Cpu,
    Memory,
    Uptime,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub collected_at: String,
    pub hostname: String,
    pub uptime_seconds: u64,
    pub cpu_usage_percent: Option<f64>,
    pub memory: Memory,
    pub network: Network,
    pub disks: Vec<Disk>,
    pub pools: Vec<Pool>,
    #[serde(default)]
    pub issues: Vec<Issue>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Memory {
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub used_percent: f64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Network {
    pub interfaces: Vec<NetworkInterface>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInterface {
    pub id: String,
    pub name: String,
    pub state: String,
    pub addresses: Vec<NetworkAddress>,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
    pub rx_bytes_per_second: Option<f64>,
    pub tx_bytes_per_second: Option<f64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkAddress {
    pub family: String,
    pub address: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Disk {
    pub id: String,
    pub name: String,
    pub model: Option<String>,
    pub size_bytes: Option<u64>,
    pub status: String,
    pub smart: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pool {
    pub id: String,
    pub name: String,
    pub status: String,
    pub total_bytes: Option<u64>,
    pub used_bytes: Option<u64>,
    pub available_bytes: Option<u64>,
    pub used_percent: Option<f64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Issue {
    pub source: String,
    pub message: String,
}

#[derive(Debug, Clone, Deserialize)]
struct SettingsResponse {
    settings: Settings,
}

#[derive(Debug, Clone, Deserialize)]
struct SnapshotResponse {
    snapshot: Snapshot,
}

#[derive(Debug, Clone)]
pub struct Framebuffer {
    pixels: [u8; WIDTH * PAGE_COUNT],
}

impl Default for Framebuffer {
    fn default() -> Self {
        Self {
            pixels: [0; WIDTH * PAGE_COUNT],
        }
    }
}

impl Framebuffer {
    pub fn clear(&mut self) {
        self.pixels.fill(0);
    }

    pub fn set_pixel(&mut self, x: usize, y: usize, on: bool) {
        if x >= WIDTH || y >= HEIGHT {
            return;
        }
        let index = y / 8 * WIDTH + x;
        let mask = 1u8 << (y % 8);
        if on {
            self.pixels[index] |= mask;
        } else {
            self.pixels[index] &= !mask;
        }
    }

    pub fn pixel(&self, x: usize, y: usize) -> bool {
        if x >= WIDTH || y >= HEIGHT {
            return false;
        }
        self.pixels[y / 8 * WIDTH + x] & (1u8 << (y % 8)) != 0
    }

    pub fn as_bytes(&self) -> &[u8] {
        &self.pixels
    }

    pub fn rotated(&self, rotation: u16) -> Self {
        let rotation = rotation % 360;
        if rotation == 0 {
            return self.clone();
        }
        let mut output = Self::default();
        for y in 0..HEIGHT {
            for x in 0..WIDTH {
                let (nx, ny) = match rotation {
                    90 => (HEIGHT - 1 - y, x),
                    180 => (WIDTH - 1 - x, HEIGHT - 1 - y),
                    270 => (y, WIDTH - 1 - x),
                    _ => (x, y),
                };
                output.set_pixel(nx, ny, self.pixel(x, y));
            }
        }
        output
    }
}

/// SH1107 command bytes used by the 128×128 panel.
pub fn initialization_commands(brightness: u8) -> Vec<u8> {
    vec![
        0xAE, // display off
        0xD5, 0x51, // clock divide/oscillator
        0x20, // page addressing mode on SH1107
        0x81, brightness, // contrast
        0xAD, 0x8A, // DC-DC on
        0xA0, // segment remap
        0xC0, // scan direction
        0xDC, 0x00, // display start line
        0xD3, 0x00, // display offset
        0xD9, 0x22, // pre-charge
        0xDB, 0x35, // VCOMH
        0xA8, 0x7F, // multiplex ratio 128 rows
        0xA4, // resume RAM display
        0xA6, // normal display
        0xAF, // display on
    ]
}

/// Commands sent before one SH1107 page of display data.
pub fn page_commands(page: u8) -> [u8; 3] {
    [0xB0 | (page & 0x0F), 0x00, 0x10]
}

pub struct I2cDisplay {
    file: File,
}

impl I2cDisplay {
    pub fn open(path: impl AsRef<Path>, address: u16) -> Result<Self, StatusScreenError> {
        if !(0x03..=0x77).contains(&address) {
            return Err(StatusScreenError::Config(
                "I²C address is outside 0x03..0x77".into(),
            ));
        }
        let path = path.as_ref();
        let path_text = path.to_string_lossy();
        let prefix = "/dev/i2c-";
        if !path_text.starts_with(prefix)
            || path_text.len() == prefix.len()
            || !path_text[prefix.len()..]
                .chars()
                .all(|character| character.is_ascii_digit())
        {
            return Err(StatusScreenError::Config(
                "I²C bus must be a /dev/i2c-N device".into(),
            ));
        }
        let file = OpenOptions::new().read(true).write(true).open(path)?;
        // SAFETY: ioctl receives a valid I²C fd and a scalar address. The fd is
        // owned by `file` for the lifetime of this display.
        let result =
            unsafe { nix::libc::ioctl(file.as_raw_fd(), I2C_SLAVE, address as nix::libc::c_ulong) };
        if result < 0 {
            return Err(StatusScreenError::Io(io::Error::last_os_error()));
        }
        Ok(Self { file })
    }

    pub fn initialize(&mut self, brightness: u8) -> Result<(), StatusScreenError> {
        self.command(&initialization_commands(brightness))
    }

    pub fn set_brightness(&mut self, brightness: u8) -> Result<(), StatusScreenError> {
        self.command(&[0x81, brightness])
    }

    pub fn clear(&mut self) -> Result<(), StatusScreenError> {
        self.write_frame(&Framebuffer::default())
    }

    pub fn write_frame(&mut self, framebuffer: &Framebuffer) -> Result<(), StatusScreenError> {
        for page in 0..PAGE_COUNT {
            self.command(&page_commands(page as u8))?;
            let start = page * WIDTH;
            let mut data = [0u8; WIDTH + 1];
            data[0] = 0x40;
            data[1..].copy_from_slice(&framebuffer.as_bytes()[start..start + WIDTH]);
            self.file.write_all(&data)?;
        }
        Ok(())
    }

    fn command(&mut self, commands: &[u8]) -> Result<(), StatusScreenError> {
        let mut data = Vec::with_capacity(commands.len() + 1);
        data.push(0x00);
        data.extend_from_slice(commands);
        self.file.write_all(&data)?;
        Ok(())
    }
}

/// Render a page into a 128×128 one-bit framebuffer.
pub fn render_page(page: &Page, snapshot: &Snapshot, rotation: u16) -> Framebuffer {
    let mut framebuffer = Framebuffer::default();
    let mut lines = Vec::with_capacity(16);
    lines.push(page.title.clone());
    for widget in page.widgets.iter().filter(|widget| widget.enabled) {
        lines.extend(widget_lines(widget.widget_type, snapshot));
    }
    for (line, text) in lines.iter().take(16).enumerate() {
        draw_text(&mut framebuffer, 0, line * 8, text, 21);
    }
    framebuffer.rotated(rotation)
}

pub fn widget_lines(widget: WidgetType, snapshot: &Snapshot) -> Vec<String> {
    match widget {
        WidgetType::Hostname => vec![format!("HOST {}", snapshot.hostname)],
        WidgetType::Cpu => vec![format!("CPU {}", percent(snapshot.cpu_usage_percent))],
        WidgetType::Memory => vec![format!(
            "MEM {}",
            percent(Some(snapshot.memory.used_percent))
        )],
        WidgetType::Uptime => vec![format!("UP {}", format_uptime(snapshot.uptime_seconds))],
        WidgetType::NetworkAddresses => snapshot
            .network
            .interfaces
            .iter()
            .filter(|item| item.name != "lo")
            .take(2)
            .map(|item| {
                let address = item
                    .addresses
                    .iter()
                    .filter(|address| address.family == "inet")
                    .map(|address| address.address.as_str())
                    .collect::<Vec<_>>()
                    .join(",");
                format!(
                    "{} {}",
                    item.name,
                    if address.is_empty() { "-" } else { &address }
                )
            })
            .collect(),
        WidgetType::NetworkTraffic => snapshot
            .network
            .interfaces
            .iter()
            .filter(|item| item.name != "lo")
            .take(2)
            .map(|item| {
                format!(
                    "{} D{} U{}",
                    item.name,
                    rate(item.rx_bytes_per_second),
                    rate(item.tx_bytes_per_second)
                )
            })
            .collect(),
        WidgetType::Disks => snapshot
            .disks
            .iter()
            .take(5)
            .map(|disk| format!("{} {}", disk.name, disk.status))
            .collect(),
        WidgetType::StoragePools => snapshot
            .pools
            .iter()
            .map(|pool| {
                format!(
                    "{} {} {}",
                    pool.name,
                    bytes(pool.used_bytes),
                    percent(pool.used_percent)
                )
            })
            .collect(),
    }
}

fn draw_text(framebuffer: &mut Framebuffer, x: usize, y: usize, text: &str, max_chars: usize) {
    let mut cursor = x;
    for character in text.chars().take(max_chars) {
        let glyph = glyph(character);
        for (column, bits) in glyph.iter().enumerate() {
            for row in 0..7 {
                if bits & (1 << row) != 0 {
                    framebuffer.set_pixel(cursor + column, y + row, true);
                }
            }
        }
        cursor += 6;
        if cursor + 5 >= WIDTH {
            break;
        }
    }
}

fn glyph(character: char) -> [u8; 5] {
    // Compact 5×7 font for the operational text used on the screen. Lowercase
    // letters intentionally share the uppercase glyph to keep the display clear.
    let upper = character.to_ascii_uppercase();
    match upper {
        '0' => [0x3E, 0x51, 0x49, 0x45, 0x3E],
        '1' => [0x00, 0x42, 0x7F, 0x40, 0x00],
        '2' => [0x42, 0x61, 0x51, 0x49, 0x46],
        '3' => [0x21, 0x41, 0x45, 0x4B, 0x31],
        '4' => [0x18, 0x14, 0x12, 0x7F, 0x10],
        '5' => [0x27, 0x45, 0x45, 0x45, 0x39],
        '6' => [0x3C, 0x4A, 0x49, 0x49, 0x30],
        '7' => [0x01, 0x71, 0x09, 0x05, 0x03],
        '8' => [0x36, 0x49, 0x49, 0x49, 0x36],
        '9' => [0x06, 0x49, 0x49, 0x29, 0x1E],
        'A' => [0x7E, 0x11, 0x11, 0x11, 0x7E],
        'B' => [0x7F, 0x49, 0x49, 0x49, 0x36],
        'C' => [0x3E, 0x41, 0x41, 0x41, 0x22],
        'D' => [0x7F, 0x41, 0x41, 0x22, 0x1C],
        'E' => [0x7F, 0x49, 0x49, 0x49, 0x41],
        'F' => [0x7F, 0x09, 0x09, 0x09, 0x01],
        'G' => [0x3E, 0x41, 0x49, 0x49, 0x7A],
        'H' => [0x7F, 0x08, 0x08, 0x08, 0x7F],
        'I' => [0x00, 0x41, 0x7F, 0x41, 0x00],
        'J' => [0x20, 0x40, 0x41, 0x3F, 0x01],
        'K' => [0x7F, 0x08, 0x14, 0x22, 0x41],
        'L' => [0x7F, 0x40, 0x40, 0x40, 0x40],
        'M' => [0x7F, 0x02, 0x0C, 0x02, 0x7F],
        'N' => [0x7F, 0x04, 0x08, 0x10, 0x7F],
        'O' => [0x3E, 0x41, 0x41, 0x41, 0x3E],
        'P' => [0x7F, 0x09, 0x09, 0x09, 0x06],
        'Q' => [0x3E, 0x41, 0x51, 0x21, 0x5E],
        'R' => [0x7F, 0x09, 0x19, 0x29, 0x46],
        'S' => [0x46, 0x49, 0x49, 0x49, 0x31],
        'T' => [0x01, 0x01, 0x7F, 0x01, 0x01],
        'U' => [0x3F, 0x40, 0x40, 0x40, 0x3F],
        'V' => [0x1F, 0x20, 0x40, 0x20, 0x1F],
        'W' => [0x3F, 0x40, 0x38, 0x40, 0x3F],
        'X' => [0x63, 0x14, 0x08, 0x14, 0x63],
        'Y' => [0x07, 0x08, 0x70, 0x08, 0x07],
        'Z' => [0x61, 0x51, 0x49, 0x45, 0x43],
        '-' => [0x08, 0x08, 0x08, 0x08, 0x08],
        '.' => [0x00, 0x60, 0x60, 0x00, 0x00],
        ':' => [0x00, 0x36, 0x36, 0x00, 0x00],
        '/' => [0x20, 0x10, 0x08, 0x04, 0x02],
        '%' => [0x63, 0x13, 0x08, 0x64, 0x63],
        '_' => [0x40, 0x40, 0x40, 0x40, 0x40],
        _ => [0, 0, 0, 0, 0],
    }
}

fn percent(value: Option<f64>) -> String {
    value
        .map(|value| format!("{value:.0}%"))
        .unwrap_or_else(|| "-".into())
}

fn rate(value: Option<f64>) -> String {
    value
        .map(|value| format_bytes(value.max(0.0) as u64) + "/s")
        .unwrap_or_else(|| "-".into())
}

fn bytes(value: Option<u64>) -> String {
    value.map(format_bytes).unwrap_or_else(|| "-".into())
}

fn format_bytes(value: u64) -> String {
    const UNITS: [&str; 5] = ["B", "K", "M", "G", "T"];
    let mut value = value as f64;
    let mut unit = 0;
    while value >= 1024.0 && unit < UNITS.len() - 1 {
        value /= 1024.0;
        unit += 1;
    }
    if unit == 0 {
        format!("{}{}", value as u64, UNITS[unit])
    } else {
        format!("{value:.1}{}", UNITS[unit])
    }
}

fn format_uptime(seconds: u64) -> String {
    let days = seconds / 86_400;
    let hours = seconds / 3_600 % 24;
    let minutes = seconds / 60 % 60;
    if days > 0 {
        format!("{}d{}h", days, hours)
    } else {
        format!("{}h{}m", hours, minutes)
    }
}

#[derive(Debug, Clone)]
pub struct StatusScreenClient {
    client: reqwest::Client,
    base_url: String,
}

impl StatusScreenClient {
    pub fn new(base_url: impl Into<String>) -> Result<Self, StatusScreenError> {
        let base_url = base_url.into().trim_end_matches('/').to_owned();
        let url = reqwest::Url::parse(&base_url)
            .map_err(|error| StatusScreenError::Config(format!("API URL is invalid: {error}")))?;
        let host = url.host_str().unwrap_or_default();
        if url.scheme() != "http"
            || !matches!(host, "127.0.0.1" | "localhost" | "::1")
            || url.port_or_known_default() != Some(3010)
            || !url.path().is_empty() && url.path() != "/"
            || url.query().is_some()
            || url.fragment().is_some()
        {
            return Err(StatusScreenError::Config(
                "API URL must be the local CyberOS API at http://127.0.0.1:3010".into(),
            ));
        }
        Ok(Self {
            client: reqwest::Client::builder()
                .no_proxy()
                .timeout(Duration::from_secs(8))
                .build()?,
            base_url,
        })
    }

    pub async fn settings(&self) -> Result<Settings, StatusScreenError> {
        let body = self
            .client
            .get(format!("{}/api/settings/status-screen", self.base_url))
            .send()
            .await?
            .error_for_status()?
            .bytes()
            .await?;
        Ok(serde_json::from_slice::<SettingsResponse>(&body)?.settings)
    }

    pub async fn snapshot(&self) -> Result<Snapshot, StatusScreenError> {
        let body = self
            .client
            .get(format!(
                "{}/api/system/status-screen/snapshot",
                self.base_url
            ))
            .send()
            .await?
            .error_for_status()?
            .bytes()
            .await?;
        Ok(serde_json::from_slice::<SnapshotResponse>(&body)?.snapshot)
    }
}

pub async fn run_service(client: StatusScreenClient) -> Result<(), StatusScreenError> {
    let mut display: Option<I2cDisplay> = None;
    let mut active_connection: Option<(String, u16)> = None;
    let mut page_index = 0usize;
    let mut next_page_at = tokio::time::Instant::now();
    let shutdown = shutdown_signal();
    tokio::pin!(shutdown);
    loop {
        tokio::select! {
            _ = &mut shutdown => {
                if let Some(display) = display.as_mut() { let _ = display.clear(); }
                info!("status screen stopped");
                return Ok(());
            }
            result = client.settings() => {
                match result {
                    Ok(settings) => {
                        let interval = Duration::from_millis(settings.refresh_interval_ms.clamp(500, 60_000));
                        if !settings.enabled {
                            if let Some(display) = display.as_mut()
                                && let Err(error) = display.clear()
                            {
                                warn!(%error, "failed to clear disabled status screen");
                            }
                            display = None;
                            active_connection = None;
                            tokio::select! {
                                _ = &mut shutdown => {
                                    info!("status screen stopped");
                                    return Ok(());
                                }
                                _ = sleep(interval) => {}
                            }
                            continue;
                        }
                        if active_connection.as_ref() != Some(&(settings.bus.clone(), settings.address)) {
                            match I2cDisplay::open(&settings.bus, settings.address) {
                                Ok(mut next) => {
                                    if let Err(error) = next.initialize(settings.brightness) { warn!(%error, "OLED initialization failed"); display = None; active_connection = None; }
                                    else { display = Some(next); active_connection = Some((settings.bus.clone(), settings.address)); page_index = 0; next_page_at = tokio::time::Instant::now(); }
                                }
                                Err(error) => warn!(%error, bus = %settings.bus, address = settings.address, "OLED unavailable, retrying"),
                            }
                        } else if let Some(display) = display.as_mut() { let _ = display.set_brightness(settings.brightness); }
                        if display.is_some() {
                            match client.snapshot().await {
                                Ok(snapshot) => {
                                    if page_index >= settings.pages.len() { page_index = 0; }
                                    if tokio::time::Instant::now() >= next_page_at
                                        && let Some(page) = settings.pages.get(page_index)
                                    {
                                        let frame = render_page(page, &snapshot, settings.rotation);
                                        let write_failed = if let Some(display) = display.as_mut() {
                                            if let Err(error) = display.write_frame(&frame) {
                                                warn!(%error, "OLED write failed");
                                                true
                                            } else {
                                                false
                                            }
                                        } else {
                                            false
                                        };
                                        if write_failed {
                                            display = None;
                                            active_connection = None;
                                        }
                                        page_index = (page_index + 1) % settings.pages.len().max(1);
                                        next_page_at = tokio::time::Instant::now()
                                            + Duration::from_secs(page.duration_seconds.clamp(2, 300));
                                    }
                                }
                                Err(error) => warn!(%error, "status snapshot unavailable"),
                            }
                        }
                        tokio::select! {
                            _ = &mut shutdown => {
                                if let Some(display) = display.as_mut() { let _ = display.clear(); }
                                info!("status screen stopped");
                                return Ok(());
                            }
                            _ = sleep(interval) => {}
                        }
                    }
                    Err(error) => {
                        warn!(%error, "status screen settings unavailable");
                        tokio::select! {
                            _ = &mut shutdown => {
                                info!("status screen stopped");
                                return Ok(());
                            }
                            _ = sleep(Duration::from_secs(5)) => {}
                        }
                    }
                }
            }
        }
    }
}

async fn shutdown_signal() {
    #[cfg(unix)]
    {
        let mut terminate =
            match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
                Ok(signal) => signal,
                Err(error) => {
                    warn!(%error, "could not install SIGTERM handler");
                    return;
                }
            };
        let mut interrupt =
            match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::interrupt()) {
                Ok(signal) => signal,
                Err(error) => {
                    warn!(%error, "could not install SIGINT handler");
                    return;
                }
            };
        tokio::select! { _ = terminate.recv() => {}, _ = interrupt.recv() => {} }
    }
    #[cfg(not(unix))]
    if let Err(error) = tokio::signal::ctrl_c().await {
        warn!(%error, "could not install Ctrl-C handler");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snapshot() -> Snapshot {
        serde_json::from_str(r#"{
          "collectedAt":"2026-01-01T00:00:00Z", "hostname":"nas", "uptimeSeconds":3661,
          "cpuUsagePercent":42.5, "memory":{"totalBytes":1000,"usedBytes":500,"usedPercent":50},
          "network":{"interfaces":[{"id":"eth0","name":"eth0","state":"connected","addresses":[{"family":"inet","address":"192.168.1.2"}],"rxBytes":1,"txBytes":2,"rxBytesPerSecond":1024,"txBytesPerSecond":2048}]},
          "disks":[{"id":"sda","name":"sda","model":null,"sizeBytes":100,"status":"healthy","smart":"passed"}],
          "pools":[{"id":"pool","name":"pool","status":"ready","totalBytes":1000,"usedBytes":500,"availableBytes":500,"usedPercent":50}], "issues":[]
        }"#).unwrap()
    }

    #[test]
    fn initialization_and_page_commands_are_protocol_stable() {
        assert_eq!(initialization_commands(0x4f)[0], 0xae);
        assert_eq!(initialization_commands(0x4f).last(), Some(&0xaf));
        assert_eq!(page_commands(0), [0xb0, 0, 0x10]);
        assert_eq!(page_commands(17), [0xb1, 0, 0x10]);
    }

    #[test]
    fn framebuffer_rotation_moves_pixels() {
        let mut frame = Framebuffer::default();
        frame.set_pixel(0, 0, true);
        assert!(frame.rotated(180).pixel(127, 127));
        assert!(frame.rotated(90).pixel(127, 0));
    }

    #[test]
    fn widget_text_contains_requested_operational_values() {
        let value = snapshot();
        assert_eq!(widget_lines(WidgetType::Hostname, &value), ["HOST nas"]);
        assert!(widget_lines(WidgetType::NetworkAddresses, &value)[0].contains("192.168.1.2"));
        assert!(widget_lines(WidgetType::NetworkTraffic, &value)[0].contains("1.0K/s"));
        assert!(widget_lines(WidgetType::StoragePools, &value)[0].contains("500B"));
    }

    #[test]
    fn render_page_fills_framebuffer() {
        let page = Page {
            id: "overview".into(),
            title: "Overview".into(),
            duration_seconds: 8,
            widgets: vec![Widget {
                id: "cpu".into(),
                widget_type: WidgetType::Cpu,
                enabled: true,
            }],
        };
        let frame = render_page(&page, &snapshot(), 0);
        assert!(frame.as_bytes().iter().any(|byte| *byte != 0));
    }

    #[test]
    fn client_rejects_non_loopback_api_urls() {
        // Unit tests invoke the client constructor without going through the
        // binary entry point, so install the same rustls provider first.
        let _ = rustls::crypto::ring::default_provider().install_default();
        assert!(StatusScreenClient::new("https://example.invalid").is_err());
        assert!(StatusScreenClient::new("http://192.0.2.10:3010").is_err());
        assert!(StatusScreenClient::new("http://127.0.0.1:3011").is_err());
        assert!(StatusScreenClient::new("http://127.0.0.1:3010/api").is_err());
        assert!(StatusScreenClient::new("http://127.0.0.1:3010").is_ok());
    }

    #[test]
    fn i2c_path_validation_rejects_arbitrary_files() {
        assert!(matches!(
            I2cDisplay::open("/tmp/i2c-0", 0x3c),
            Err(StatusScreenError::Config(message)) if message.contains("/dev/i2c-N")
        ));
    }
}
