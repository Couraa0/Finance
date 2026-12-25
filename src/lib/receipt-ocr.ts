import type { ReceiptOcrItem, ReceiptOcrResult } from '@/types/finance';

/**
 * Kompres foto struk (File atau Blob) di browser sebelum OCR & upload ke Supabase Storage.
 */
export async function compressReceiptImage(
  file: Blob,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file foto struk'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung'));
    el.src = dataUrl;
  });

  const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { blob: file, dataUrl };

  ctx.drawImage(img, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || file), 'image/jpeg', quality);
  });

  return { blob, dataUrl: compressedDataUrl };
}

function parseIntIDR(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const val = Math.round(raw);
    return val > 0 ? val : undefined;
  }
  if (typeof raw === 'string') {
    const digits = raw.replace(/[^\d]/g, '');
    const val = Number(digits);
    return val > 0 ? val : undefined;
  }
  return undefined;
}

/**
 * Parser teks struk fallback jika OCR AI offline/tidak mengembalikan JSON.
 */
export function parseReceiptTextHeuristic(text: string): ReceiptOcrResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const merchant = lines[0]?.slice(0, 60);

  const items: ReceiptOcrItem[] = [];
  const itemRegex = /^[-•*]?\s*([A-Za-z0-9][A-Za-z0-9\s./,&()-]{1,40}?)\s+(?:Rp\.?\s*)?([\d.,]{3,})$/i;
  for (const line of lines) {
    if (/(?:total|subtotal|sub\s*total|tunai|kembalian|kembali|ppn|tax|pajak|qris|bayar|cash|debit|card)/i.test(line)) {
      continue;
    }
    const m = line.match(itemRegex);
    if (m) {
      const price = parseIntIDR(m[2]);
      if (price && price >= 100) {
        items.push({ name: m[1].trim(), qty: 1, price });
      }
    }
  }

  let amount: number | undefined;
  const totalRegex = /(?:grand\s*total|total\s*bayar|total|jumlah|bayar|qris)[^\d]{0,12}([\d.,]{3,})/i;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const match = lines[i].match(totalRegex);
    if (match) {
      const val = parseIntIDR(match[1]);
      if (val && val >= 100) {
        amount = val;
        break;
      }
    }
  }

  if (!amount && items.length > 0) {
    amount = items.reduce((sum, it) => sum + (it.price || 0), 0);
  }

  return {
    amount,
    merchant,
    items: items.length > 0 ? items : undefined,
    confidence: 'heuristic',
    raw_text: text,
  };
}

/**
 * Ekstrak merchant, total nominal, tanggal, kategori, dan rincian item dari foto struk
 * memakai Groq Vision API jika VITE_GROQ_API_KEY tersedia. Selalu aman (graceful fallback).
 */
export async function extractReceiptWithAI(
  base64DataUrl: string,
  categoryNames: string[]
): Promise<ReceiptOcrResult> {
  const apiKey = (import.meta.env.VITE_GROQ_API_KEY || '').trim();
  if (!apiKey) {
    return {
      confidence: 'heuristic',
      error_message: 'API Key OCR AI belum diatur di .env.',
    };
  }

  const prompt = `Kamu adalah asisten pencatatan keuangan Indonesia yang ahli membaca foto struk belanja.
Baca foto struk ini dengan teliti lalu kembalikan HANYA JSON valid (tanpa markdown/backtick/penjelasan) dengan format:
{
  "merchant": "nama toko/merchant singkat atau null",
  "amount": angka integer total akhir yang dibayar dalam IDR tanpa titik/koma atau null,
  "occurred_at": "YYYY-MM-DDTHH:mm" jika tanggal/jam terbaca atau null,
  "suggested_category": pilih tepat 1 paling cocok dari [${categoryNames.join(', ')}] atau null,
  "items": [
    { "name": "nama barang singkat", "qty": angka integer jumlah (default 1), "price": angka integer subtotal harga barang dalam IDR }
  ],
  "notes": "catatan singkat tambahan jika ada (misal diskon/metode bayar), atau null"
}
Pastikan setiap barang/item yang terlihat pada struk dimasukkan ke array "items" dengan harga subtotal masing-masing.`;

  const models: Array<{
    id: string;
    extra?: Record<string, unknown>;
  }> = [
    {
      id: 'qwen/qwen3.8-27b',
      extra: {
        response_format: { type: 'json_object' },
        reasoning_format: 'hidden',
        reasoning_effort: 'none',
      },
    },
    {
      id: 'qwen/qwen3.6-27b',
      extra: {
        response_format: { type: 'json_object' },
        reasoning_format: 'hidden',
      },
    },
    {
      id: 'meta-models/muse-spark-open',
      extra: {
        response_format: { type: 'json_object' },
        reasoning_format: 'hidden',
      },
    },
  ];

  // Tambahkan opsi override dari env jika user ingin pin model tertentu
  const envModel = (import.meta.env.VITE_GROQ_VISION_MODEL || '').trim();
  if (envModel) {
    models.unshift({ id: envModel });
  }

  let lastError = 'Gagal menghubungi layanan OCR AI.';

  const callGroqVision = async (
    modelId: string,
    extra?: Record<string, unknown>
  ): Promise<Response> =>
    fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        temperature: 0.1,
        max_tokens: 900,
        ...(extra || {}),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: base64DataUrl } },
            ],
          },
        ],
      }),
    });

  for (const candidate of models) {
    try {
      let res = await callGroqVision(candidate.id, candidate.extra);

      // Jika model menolak parameter reasoning_format / response_format (400), coba ulang tanpa extra flags
      if (res.status === 400 && candidate.extra) {
        res = await callGroqVision(candidate.id);
      }

      if (!res.ok) {
        const errPayload = await res.text().catch(() => '');
        let detail = '';
        try {
          const parsedErr = JSON.parse(errPayload) as { error?: { message?: string } };
          detail = parsedErr?.error?.message || errPayload.slice(0, 120);
        } catch {
          detail = errPayload.slice(0, 120);
        }
        lastError = `OCR AI error (${res.status})${detail ? `: ${detail}` : ''}`;
        continue;
      }

      const payload = await res.json();
      const rawContent: string = payload?.choices?.[0]?.message?.content || '';
      const cleanedContent = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      const jsonMatch = cleanedContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return parseReceiptTextHeuristic(cleanedContent);
      }

      const parsed = JSON.parse(jsonMatch[0]) as {
        merchant?: string | null;
        amount?: number | string | null;
        occurred_at?: string | null;
        suggested_category?: string | null;
        items?: Array<{
          name?: string | null;
          qty?: number | string | null;
          price?: number | string | null;
        }> | null;
        notes?: string | null;
      };

      const cleanItems: ReceiptOcrItem[] = Array.isArray(parsed.items)
        ? parsed.items
            .map((it) => ({
              name: String(it?.name || '').trim(),
              qty: Math.max(1, parseIntIDR(it?.qty) || 1),
              price: parseIntIDR(it?.price) || 0,
            }))
            .filter((it) => it.name.length > 0 && (it.price || 0) >= 0)
        : [];

      const itemsSum = cleanItems.reduce((sum, it) => sum + (it.price || 0), 0);
      const numericAmount = parseIntIDR(parsed.amount) || (itemsSum > 0 ? itemsSum : undefined);

      // Validasi occurred_at agar kompatibel dengan input datetime-local
      let validOccurredAt: string | undefined;
      if (parsed.occurred_at && /^\d{4}-\d{2}-\d{2}/.test(parsed.occurred_at)) {
        const normalized = parsed.occurred_at.length === 10
          ? `${parsed.occurred_at}T12:00`
          : parsed.occurred_at.slice(0, 16);
        const dt = new Date(normalized);
        if (!Number.isNaN(dt.getTime())) {
          validOccurredAt = normalized;
        }
      }

      return {
        merchant: parsed.merchant ? String(parsed.merchant).trim() : undefined,
        amount: numericAmount,
        occurred_at: validOccurredAt,
        suggested_category: parsed.suggested_category
          ? String(parsed.suggested_category).trim()
          : undefined,
        items: cleanItems.length > 0 ? cleanItems : undefined,
        notes: parsed.notes ? String(parsed.notes).trim() : undefined,
        confidence: 'ai',
        raw_text: cleanedContent,
      };
    } catch (err) {
      lastError = (err as Error).message || lastError;
    }
  }

  return {
    confidence: 'heuristic',
    error_message: lastError,
  };
}
