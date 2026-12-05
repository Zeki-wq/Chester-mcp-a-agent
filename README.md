# Chester MCP Agent

**Chester Video Editor** için resmi **Model Context Protocol (MCP)** sunucusu.  
**Claude Desktop, Claude Code, OpenAI Codex CLI, Antigravity, OpenCode** ve tüm MCP uyumlu AI ajanlarının doğrudan Chester masaüstü editörünü kontrol etmesini sağlar.

Repo: `https://github.com/Zeki-wq/Chester-mcp-a-agent`

---

## Nasıl Çalışır?

```text
[Claude / Codex / Antigravity / OpenCode]
          │  (MCP stdio)
          ▼
   [chester-mcp-agent]
          │  (HTTP 127.0.0.1 + Bearer Token via %APPDATA%/Chester/bridge.json)
          ▼
[Chester Masaüstü Editörü]
```

1. **Chester** masaüstü uygulamasını açın.
2. Üst çubuktaki **AI** düğmesinden **Köprüyü Aç** deyin (Chester bundan sonra bu seçimi hatırlar).
3. Aşağıdaki istemcinize uygun ayarı ekleyin.

---

## İstemci Kurulumları

*(Not: Windows’ta Node `spawn npx` / `npx.cmd` için `EINVAL`/`ENOENT` vermemesi adına `command: "cmd"` ve `args: ["/c", "npx", ...]` kullanılır. macOS/Linux için `"command": "npx"`, `"args": ["-y", "github:Zeki-wq/Chester-mcp-a-agent"]` yeterlidir.)*

### 1. Claude Desktop
`%APPDATA%\Claude\claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "chester": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "github:Zeki-wq/Chester-mcp-a-agent"]
    }
  }
}
```
*(macOS/Linux’ta `"command": "npx"`, `"args": ["-y", "github:Zeki-wq/Chester-mcp-a-agent"]`.)*

### 2. Claude Code
Windows PowerShell / CMD:
```powershell
claude mcp add --transport stdio chester -- cmd /c npx -y github:Zeki-wq/Chester-mcp-a-agent
```
macOS / Linux:
```bash
claude mcp add --transport stdio chester -- npx -y github:Zeki-wq/Chester-mcp-a-agent
```

### 3. OpenAI Codex CLI
Terminal komutu (Windows):
```powershell
codex mcp add chester -- cmd /c npx -y github:Zeki-wq/Chester-mcp-a-agent
```
Veya `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml`):
```toml
[mcp_servers.chester]
command = "cmd"
args = ["/c", "npx", "-y", "github:Zeki-wq/Chester-mcp-a-agent"]
startup_timeout_sec = 45
```

### 4. Antigravity
`mcp_config.json` (`~/.gemini/antigravity/mcp_config.json`):
```json
{
  "mcpServers": {
    "chester": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "github:Zeki-wq/Chester-mcp-a-agent"]
    }
  }
}
```

### 5. OpenCode
`~/.config/opencode/opencode.json` veya proje kökü `opencode.json`:
```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "chester": {
      "type": "local",
      "command": ["cmd", "/c", "npx", "-y", "github:Zeki-wq/Chester-mcp-a-agent"],
      "enabled": true
    }
  }
}
```

---

## Tek Komutla Kurulum (Opsiyonel)

Repoyu klonlayıp tüm yapılandırmaları otomatik yazdırmak için:

```bash
git clone https://github.com/Zeki-wq/Chester-mcp-a-agent.git
cd Chester-mcp-a-agent
npm install
npm run setup -- --local --write all
```

Sadece tek bir istemci için: `--write claude-desktop`, `--write codex`, `--write antigravity`, `--write opencode`.

---

## Araç Kategorileri (41 MCP Aracı)

- **Bağlantı & Keşif:** `verify_chester_connection`, `search_tools`, `list_tool_categories`, `list_tools_by_category`
- **Proje & Sekanslar:** `get_project_state`, `list_assets`, `import_media`, `save_project`, `list_sequences`, `create_sequence`, `switch_sequence`, `set_project_settings`
- **Zaman Çizelgesi:** `add_clip`, `trim_clip`, `split_clip`, `move_clip`, `duplicate_clips`, `delete_clip`, `set_playhead`, `set_in_out`, `undo`, `redo`
- **Dönüşüm, Renk & Efektler:** `update_clip_transform`, `set_speed`, `set_transition`, `add_effect`, `remove_effect`, `apply_color_grade`, `list_effects`, `list_transitions`
- **Yazı, Grafik & İşaretçi:** `add_text`, `update_text`, `add_graphic_template`, `add_marker`, `remove_marker`
- **Ses & Otomasyon:** `set_track_mixer`, `detect_beats`, `normalize_loudness`, `auto_reframe_vertical`
- **Önizleme & Çıktı:** `capture_frame`, `export_project`

## Güvenlik
- Sadece yerel `127.0.0.1` loopback bağlantısı ve oturumluk Bearer token kullanır.
- Tüm düzenlemeler Chester’da `Ctrl+Z` (`undo`) ile geri alınabilir.
- Toplu silme (`4+` klip) ve dışa aktarma (`export_project`) işlemleri Chester penceresinde kullanıcı onayı gerektirir.
