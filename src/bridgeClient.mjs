import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function bridgeFilePath() {
  if (process.env.CHESTER_BRIDGE_PATH) {
    return path.resolve(process.env.CHESTER_BRIDGE_PATH)
  }
  if (process.platform === 'win32' && process.env.APPDATA) {
    return path.join(process.env.APPDATA, 'Chester', 'bridge.json')
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Chester', 'bridge.json')
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Chester', 'bridge.json')
}

export function readBridgeConfig() {
  if (process.env.CHESTER_BRIDGE_URL && process.env.CHESTER_BRIDGE_TOKEN) {
    return {
      url: process.env.CHESTER_BRIDGE_URL.replace(/\/$/, ''),
      token: process.env.CHESTER_BRIDGE_TOKEN,
      source: 'env',
    }
  }
  const file = bridgeFilePath()
  if (!fs.existsSync(file)) {
    throw new Error(
      `Chester AI Köprüsü etkin değil (${file} bulunamadı). Çözüm: Chester masaüstü uygulamasını açın → üst çubuktaki "AI" düğmesine basın → "Köprüyü Aç" butonunu etkinleştirin.`,
    )
  }
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (err) {
    throw new Error(`Chester bridge.json okunamadı (${file}): ${err instanceof Error ? err.message : String(err)}`)
  }
  if (!raw?.url || !raw?.token) {
    throw new Error(`Chester bridge.json geçersiz (${file}). Chester'da AI Köprüsünü kapatıp yeniden açın.`)
  }
  return { ...raw, url: String(raw.url).replace(/\/$/, ''), source: file }
}

function explainFetchError(err, cfg) {
  const code = err?.cause?.code || err?.code || ''
  if (code === 'ECONNREFUSED' || String(err?.message).includes('fetch failed')) {
    return new Error(
      `Chester uygulamasına bağlanılamadı (${cfg.url}). Chester kapalı görünüyor veya köprü yenilenmemiş. Lütfen Chester'ı açın ve "AI → Köprüyü Aç" durumunu kontrol edin.`,
    )
  }
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return new Error(`Chester bağlantısı zaman aşımına uğradı (${cfg.url}).`)
  }
  return err instanceof Error ? err : new Error(String(err))
}

export async function checkHealth() {
  const cfg = readBridgeConfig()
  try {
    const res = await fetch(`${cfg.url}/health`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(4000),
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) {
      throw new Error('Chester köprü anahtarı (token) uyuşmuyor. Chester içinde AI Köprüsünü kapatıp yeniden açın.')
    }
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `Chester sağlık kontrolü başarısız (HTTP ${res.status})`)
    }
    return {
      ...data,
      url: cfg.url,
      configSource: cfg.source,
    }
  } catch (err) {
    throw explainFetchError(err, cfg)
  }
}

export async function callChester(method, params = {}) {
  const cfg = readBridgeConfig()
  const timeoutMs = method === 'export_project' ? 610_000 : 65_000
  try {
    const res = await fetch(`${cfg.url}/rpc`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({ method, params }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const data = await res.json().catch(() => null)
    if (res.status === 401) {
      throw new Error('Chester köprü yetkisi reddedildi (401). Chester içinde AI Köprüsünü kapatıp tekrar açın.')
    }
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `Chester RPC hatası (HTTP ${res.status})`)
    }
    return data.result
  } catch (err) {
    throw explainFetchError(err, cfg)
  }
}
