import { z } from 'zod'
import { callChester, checkHealth } from './bridgeClient.mjs'

function jsonText(value) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  }
}

function errResult(err) {
  return {
    isError: true,
    content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }],
  }
}

export const TOOL_CATEGORIES = {
  baglanti: ['verify_chester_connection', 'search_tools', 'list_tool_categories', 'list_tools_by_category'],
  'proje-sekans': [
    'get_project_state',
    'list_assets',
    'import_media',
    'save_project',
    'list_sequences',
    'create_sequence',
    'switch_sequence',
    'set_project_settings',
  ],
  'zaman-cizelgesi': [
    'add_clip',
    'trim_clip',
    'split_clip',
    'move_clip',
    'duplicate_clips',
    'delete_clip',
    'set_playhead',
    'set_in_out',
    'undo',
    'redo',
  ],
  'goruntu-renk-efekt': [
    'update_clip_transform',
    'set_speed',
    'set_transition',
    'add_effect',
    'remove_effect',
    'apply_color_grade',
    'list_effects',
    'list_transitions',
  ],
  'yazi-grafik-isaretci': ['add_text', 'update_text', 'add_graphic_template', 'add_marker', 'remove_marker'],
  'ses-otomasyon': ['set_track_mixer', 'detect_beats', 'normalize_loudness', 'auto_reframe_vertical'],
  'onizleme-cikti': ['capture_frame', 'export_project'],
}

export function registerChesterTools(server) {
  const catalog = []

  function addTool(name, description, inputSchema, handler) {
    catalog.push({ name, description })
    server.registerTool(
      name,
      inputSchema ? { description, inputSchema } : { description },
      async (args = {}) => {
        try {
          return await handler(args)
        } catch (err) {
          return errResult(err)
        }
      },
    )
  }

  /* ── Bağlantı & Keşif ─────────────────────────────────────── */

  addTool(
    'verify_chester_connection',
    'Chester masaüstü editörüyle AI Köprüsü bağlantısını doğrular, sürümü ve açık projenin özetini döner.',
    undefined,
    async () => {
      const health = await checkHealth()
      const project = await callChester('get_project_state')
      return jsonText({
        connected: true,
        bridge: health,
        projectSummary: {
          name: project?.name,
          view: project?.view,
          activeSequence: project?.activeSequence,
          resolution: `${project?.width}x${project?.height} @ ${project?.fps}fps`,
          duration: project?.duration,
          clipCount: project?.clips?.length ?? 0,
          trackCount: project?.tracks?.length ?? 0,
        },
      })
    },
  )

  addTool(
    'list_tool_categories',
    'Chester araçlarını kullanım alanlarına göre kategoriler halinde listeler.',
    undefined,
    async () =>
      jsonText(
        Object.fromEntries(
          Object.entries(TOOL_CATEGORIES).map(([category, tools]) => [category, { tools, count: tools.length }]),
        ),
      ),
  )

  addTool(
    'list_tools_by_category',
    'Belirtilen kategorideki Chester MCP araçlarını listeler.',
    {
      category: z
        .string()
        .describe(
          'Kategori adı: baglanti, proje-sekans, zaman-cizelgesi, goruntu-renk-efekt, yazi-grafik-isaretci, ses-otomasyon, onizleme-cikti',
        ),
    },
    async (args) => {
      const category = String(args.category || '').trim()
      const names = TOOL_CATEGORIES[category]
      if (!names) {
        throw new Error(`Bilinmeyen kategori: ${category}. Geçerliler: ${Object.keys(TOOL_CATEGORIES).join(', ')}`)
      }
      const items = names.map((n) => catalog.find((c) => c.name === n) || { name: n, description: '' })
      return jsonText({ category, tools: items })
    },
  )

  addTool(
    'search_tools',
    'Anahtar kelimeyle Chester MCP araçlarında arama yapar.',
    { query: z.string().describe('Aranacak kelime (ör. renk, ses, trim, 9:16, text)') },
    async (args) => {
      const q = String(args.query || '').trim().toLowerCase()
      const matches = !q
        ? catalog
        : catalog.filter((t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q))
      return jsonText({ query: q, count: matches.length, tools: matches })
    },
  )

  /* ── Proje, Medya & Sekanslar ─────────────────────────────── */

  addTool(
    'get_project_state',
    'Mevcut Chester projesinin aktif sekansını, boyutunu, kanallarını, kliplerini, işaretçilerini ve imlecini döner.',
    undefined,
    async () => jsonText(await callChester('get_project_state')),
  )

  addTool(
    'list_assets',
    'Medya havuzundaki tüm içe aktarılmış video, ses ve görsel dosyalarını listeler.',
    undefined,
    async () => jsonText(await callChester('list_assets')),
  )

  addTool(
    'import_media',
    'Yerel diskten bir veya daha fazla video, ses ya da görseli Chester projesine içe aktarır.',
    { paths: z.array(z.string()).min(1).describe('Mutlak dosya yolları listesi') },
    async (args) => jsonText(await callChester('import_media', args)),
  )

  addTool(
    'save_project',
    'Mevcut Chester projesini (.chester) diske kaydetme penceresini açarak kaydeder.',
    undefined,
    async () => jsonText(await callChester('save_project')),
  )

  addTool(
    'list_sequences',
    'Projedeki tüm sekansları ve aktif sekansı listeler.',
    undefined,
    async () => jsonText(await callChester('list_sequences')),
  )

  addTool(
    'create_sequence',
    'Projede yeni bir sekans oluşturur ve aktif hale getirir.',
    { name: z.string().optional().describe('Yeni sekans adı (boşsa otomatik Sekans N)') },
    async (args) => jsonText(await callChester('create_sequence', args)),
  )

  addTool(
    'switch_sequence',
    'Belirtilen sekans kimliğine geçiş yapar.',
    { sequenceId: z.string().describe('Sekans ID') },
    async (args) => jsonText(await callChester('switch_sequence', args)),
  )

  addTool(
    'set_project_settings',
    'Projenin adını, çözünürlüğünü (width/height), kare hızını (fps) veya ana ses düzeyini (masterVolume) günceller.',
    {
      name: z.string().optional(),
      width: z.number().int().min(320).max(3840).optional(),
      height: z.number().int().min(320).max(3840).optional(),
      fps: z.number().int().min(15).max(60).optional(),
      masterVolume: z.number().min(0).max(2).optional(),
    },
    async (args) => jsonText(await callChester('set_project_settings', args)),
  )

  /* ── Zaman Çizelgesi & Klipler ────────────────────────────── */

  addTool(
    'add_clip',
    'Medya havuzundaki bir varlığı zaman çizelgesine klip olarak ekler.',
    {
      assetId: z.string().describe('Varlık ID'),
      trackId: z.string().optional().describe('Hedef kanal ID (boşsa otomatik seçilir)'),
      start: z.number().optional().describe('Başlangıç saniyesi'),
      inPoint: z.number().optional().describe('Kaynak içi başlangıç (saniye)'),
      duration: z.number().optional().describe('Klip süresi (saniye)'),
    },
    async (args) => jsonText(await callChester('add_clip', args)),
  )

  addTool(
    'trim_clip',
    'Var olan bir klibin başlangıç (start), süre (duration) veya inPoint değerlerini düzenler.',
    {
      clipId: z.string(),
      start: z.number().optional(),
      duration: z.number().optional(),
      inPoint: z.number().optional(),
    },
    async (args) => jsonText(await callChester('trim_clip', args)),
  )

  addTool(
    'split_clip',
    'Belirtilen klibi verilen zaman noktasından ikiye böler.',
    {
      clipId: z.string(),
      time: z.number().describe('Zaman çizelgesinde bölme zamanı (saniye)'),
    },
    async (args) => jsonText(await callChester('split_clip', args)),
  )

  addTool(
    'move_clip',
    'Klibi yeni bir zaman konumuna veya başka bir uygun kanala taşır.',
    {
      clipId: z.string(),
      start: z.number(),
      trackId: z.string().optional(),
    },
    async (args) => jsonText(await callChester('move_clip', args)),
  )

  addTool(
    'duplicate_clips',
    'Belirtilen (veya seçili) klipleri çoğaltır.',
    { clipIds: z.array(z.string()).optional() },
    async (args) => jsonText(await callChester('duplicate_clips', args)),
  )

  addTool(
    'delete_clip',
    'Verilen ID listesindeki klipleri siler (4+ klipte uygulama içi onay ister).',
    {
      clipIds: z.array(z.string()).min(1),
      ripple: z.boolean().optional().describe('Varsayılan true: boşluğu kapatarak sil'),
    },
    async (args) => jsonText(await callChester('delete_clip', args)),
  )

  addTool(
    'set_playhead',
    'Oynatma imlecini belirtilen saniyeye taşır.',
    { time: z.number().min(0) },
    async (args) => jsonText(await callChester('set_playhead', args)),
  )

  addTool(
    'set_in_out',
    'Zaman çizelgesinde Giriş/Çıkış (I/O) aralığını ayarlar veya temizler.',
    {
      inPoint: z.number().min(0).nullable().optional(),
      outPoint: z.number().min(0).nullable().optional(),
      clear: z.boolean().optional().describe('true ise I/O aralığını tamamen temizler'),
    },
    async (args) => jsonText(await callChester('set_in_out', args)),
  )

  addTool(
    'undo',
    'Son yapılan kurgu işlemlerini geri alır.',
    { steps: z.number().int().min(1).max(20).optional() },
    async (args) => jsonText(await callChester('undo', args)),
  )

  addTool(
    'redo',
    'Geri alınan işlemleri yeniden uygular.',
    { steps: z.number().int().min(1).max(20).optional() },
    async (args) => jsonText(await callChester('redo', args)),
  )

  /* ── Dönüşüm, Hız, Geçiş, Efekt & Renk ────────────────────── */

  addTool(
    'update_clip_transform',
    'Klibin konum (x/y -1..1), ölçek (scale), döndürme (rotation), opaklık (opacity), çevirme (flipH/flipV), ses (volume/muted) ve kırpma (crop) ayarlarını günceller.',
    {
      clipId: z.string(),
      x: z.number().min(-2).max(2).optional(),
      y: z.number().min(-2).max(2).optional(),
      scale: z.number().min(0.05).max(8).optional(),
      rotation: z.number().optional(),
      opacity: z.number().min(0).max(1).optional(),
      flipH: z.boolean().optional(),
      flipV: z.boolean().optional(),
      volume: z.number().min(0).max(2).optional(),
      muted: z.boolean().optional(),
      crop: z
        .object({
          top: z.number().min(0).max(0.45).optional(),
          right: z.number().min(0).max(0.45).optional(),
          bottom: z.number().min(0).max(0.45).optional(),
          left: z.number().min(0).max(0.45).optional(),
        })
        .optional(),
    },
    async (args) => jsonText(await callChester('update_clip_transform', args)),
  )

  addTool(
    'set_speed',
    'Video veya ses klibinin oynatma hızını ayarlar (0.1 - 4.0x).',
    {
      clipId: z.string(),
      speed: z.number().min(0.1).max(4),
    },
    async (args) => jsonText(await callChester('set_speed', args)),
  )

  addTool(
    'set_transition',
    'Kliplere giriş/çıkış geçiş efekti uygular.',
    {
      kind: z.string().describe('Geçiş türü (list_transitions ile görülebilir; ör. fade, dissolve, whipPanLeft, cameraBlur)'),
      side: z.enum(['in', 'out', 'both']).optional(),
      duration: z.number().optional(),
      clipIds: z.array(z.string()).optional(),
    },
    async (args) => jsonText(await callChester('set_transition', args)),
  )

  addTool(
    'add_effect',
    'Seçili veya belirtilen kliplere GPU efekti ekler.',
    {
      type: z.string().describe('Efekt türü (list_effects ile görülebilir)'),
      clipIds: z.array(z.string()).optional(),
    },
    async (args) => jsonText(await callChester('add_effect', args)),
  )

  addTool(
    'remove_effect',
    'Klipten belirtilen efekt ID’sini kaldırır.',
    {
      clipId: z.string(),
      effectId: z.string(),
    },
    async (args) => jsonText(await callChester('remove_effect', args)),
  )

  addTool(
    'apply_color_grade',
    'Bir veya daha fazla klibe hazır renk filtresi, temel renk ayarları ve isteğe bağlı Lumetri renk tekerleği/curves ayarları uygular.',
    {
      clipId: z.string().optional(),
      clipIds: z.array(z.string()).optional(),
      filterId: z.string().optional(),
      filterAmount: z.number().min(0).max(1).optional(),
      adjust: z.record(z.string(), z.number()).optional(),
      colorGrade: z.record(z.string(), z.unknown()).optional().describe('Lumetri: enabled, lift, gamma, gain, curves'),
    },
    async (args) => jsonText(await callChester('apply_color_grade', args)),
  )

  addTool(
    'list_effects',
    'Chester içindeki tüm GPU efekt türlerini ve açıklamalarını döner.',
    undefined,
    async () => jsonText(await callChester('list_effects')),
  )

  addTool(
    'list_transitions',
    'Chester içindeki tüm geçiş türlerini ve kategorilerini döner.',
    undefined,
    async () => jsonText(await callChester('list_transitions')),
  )

  /* ── Yazı, Hazır Grafikler & İşaretçiler ──────────────────── */

  addTool(
    'add_text',
    'Zaman çizelgesine metin / başlık klibi ekler.',
    {
      content: z.string(),
      start: z.number().optional(),
      duration: z.number().optional(),
      fontSize: z.number().optional(),
      color: z.string().optional(),
      animation: z.string().optional(),
    },
    async (args) => jsonText(await callChester('add_text', args)),
  )

  addTool(
    'update_text',
    'Var olan bir yazı klibinin metnini, font boyutunu, rengini, arka planını veya animasyonunu günceller.',
    {
      clipId: z.string(),
      content: z.string().optional(),
      fontSize: z.number().optional(),
      color: z.string().optional(),
      bold: z.boolean().optional(),
      italic: z.boolean().optional(),
      bgColor: z.string().optional(),
      bgOpacity: z.number().min(0).max(1).optional(),
      animation: z.string().optional(),
    },
    async (args) => jsonText(await callChester('update_text', args)),
  )

  addTool(
    'add_graphic_template',
    'Hazır animasyonlu grafik şablonu ekler (lower-third, subscribe-card, social-handle, big-title, quote-card, counter-badge, cinema-title, corner-watermark, breaking-tag, chapter-tag).',
    {
      templateId: z.string(),
      start: z.number().optional(),
    },
    async (args) => jsonText(await callChester('add_graphic_template', args)),
  )

  addTool(
    'add_marker',
    'Zaman çizelgesine işaretçi (marker) ekler.',
    {
      time: z.number().optional(),
      label: z.string().optional(),
      color: z.string().optional(),
    },
    async (args) => jsonText(await callChester('add_marker', args)),
  )

  addTool(
    'remove_marker',
    'Zaman çizelgesinden belirtilen işaretçiyi siler.',
    { markerId: z.string() },
    async (args) => jsonText(await callChester('remove_marker', args)),
  )

  /* ── Ses & Otomasyon ──────────────────────────────────────── */

  addTool(
    'set_track_mixer',
    'Ses veya video kanalının mikser ayarlarını (gain 0..2, pan -1..1, muted, solo, ducking) günceller.',
    {
      trackId: z.string(),
      gain: z.number().min(0).max(2).optional(),
      pan: z.number().min(-1).max(1).optional(),
      muted: z.boolean().optional(),
      solo: z.boolean().optional(),
      ducking: z.boolean().optional(),
    },
    async (args) => jsonText(await callChester('set_track_mixer', args)),
  )

  addTool(
    'detect_beats',
    'Ses veya video klibindeki ritim vuruşlarını otomatik algılayıp işaretçi koyar.',
    { clipId: z.string().optional() },
    async (args) => jsonText(await callChester('detect_beats', args)),
  )

  addTool(
    'normalize_loudness',
    'Klibin ses seviyesini hedef LUFS/dB düzeyine (varsayılan -14 dB) dengeler.',
    {
      clipId: z.string().optional(),
      targetDb: z.number().optional(),
    },
    async (args) => jsonText(await callChester('normalize_loudness', args)),
  )

  addTool(
    'auto_reframe_vertical',
    'Projeyi otomatik 9:16 dikey formata çevirir ve özneyi takip eder.',
    undefined,
    async () => jsonText(await callChester('auto_reframe_vertical')),
  )

  /* ── Kare Yakalama & Dışa Aktarma ─────────────────────────── */

  addTool(
    'capture_frame',
    'Belirtilen zamandaki önizleme karesini JPEG görüntüsü olarak yakalar (görsel denetim için).',
    {
      time: z.number().min(0).optional(),
      width: z.number().optional(),
    },
    async (args) => {
      const res = await callChester('capture_frame', args)
      return {
        content: [
          { type: 'image', data: res.base64, mimeType: res.mimeType || 'image/jpeg' },
          {
            type: 'text',
            text: JSON.stringify({ width: res.width, height: res.height, playhead: res.playhead }),
          },
        ],
      }
    },
  )

  addTool(
    'export_project',
    'Projeyi MP4 olarak dışa aktarır (çalıştırmadan önce uygulama içinde kullanıcı onayı ister).',
    {
      outputPath: z.string().optional(),
      height: z.number().optional(),
      fps: z.number().optional(),
      quality: z.number().int().min(1).max(3).optional(),
    },
    async (args) => jsonText(await callChester('export_project', args)),
  )

  return catalog
}
