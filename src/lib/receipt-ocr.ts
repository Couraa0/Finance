import type { ReceiptOcrResult } from '@/types/finance';

/**
 * Kompres foto struk di browser sebelum diunggah ke Supabase Storage.
 */
export async function compressReceiptImage(
  file: File,
  maxDimension = 1280,
  quality = 0.8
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
    canvas.toBlob(
      (b) => resolve(b || file),
      'image/jpeg',
      quality
    );
  });

  return { blob, dataUrl: compressedDataUrl };
}

/**
 * Parser teks struk fallback jika OCR AI offline/tidak dikonfigurasi.
 */
export function parseReceiptTextHeuristic(text: string): ReceiptOcrResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const merchant = lines[0]?.slice(0, 60);

  let amount: number | undefined;
  const totalRegex = /(?:total|grand\s*total|jumlah|bayar|tunai|qris)[^\d]{0,12}([\d.,]{3,})/i;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const match = lines[i].match(totalRegex);
    if (match) {
      const digits = match[1].replace(/[^\d]/g, '');
      const val = Number(digits);
      if (val >= 100) {
        amount = val;
        break;
      }
    }
  }

  return {
    amount,
    merchant,
    confidence: 'heuristic',
    raw_text: text,
  };
}

/**
 * Ekstrak total nominal, nama toko/merchant, tanggal, dan catatan item dari foto struk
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
      notes: 'Foto struk terlampir (isi nominal & merchant secara manual).',
    };
  }

  try {
    const prompt = `Analisis foto struk belanja Indonesia ini dan kembalikan HANYA JSON valid (tanpa markdown code block) dengan struktur:
{
  "merchant": "nama toko/merchant singkat atau null",
  "amount": angka integer total akhir belanja dalam IDR tanpa titik/koma atau null,
  "occurred_at": "YYYY-MM-DDTHH:mm" jika terbaca atau null,
  "suggested_category": pilih 1 paling cocok dari [${categoryNames.join(', ')}] atau null,
  "notes": "ringkasan singkat item belanja maks 120 karakter"
}`;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        temperature: 0.1,
        max_tokens: 400,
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

    if (!res.ok) {
      return {
        confidence: 'heuristic',
        notes: 'Foto struk terlampir (OCR AI tidak tersedia, silakan cek manual).',
      };
    }

    const payload = await res.json();
    const rawContent: string = payload?.choices?.[0]?.message?.content || '';
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return parseReceiptTextHeuristic(rawContent);
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      merchant?: string | null;
      amount?: number | string | null;
      occurred_at?: string | null;
      suggested_category?: string | null;
      notes?: string | null;
    };

    const numericAmount =
      typeof parsed.amount === 'number'
        ? Math.round(parsed.amount)
        : typeof parsed.amount === 'string'
          ? Number(parsed.amount.replace(/[^\d]/g, '')) || undefined
          : undefined;

    const noteParts: string[] = [];
    if (parsed.suggested_category) noteParts.push(`Kategori: ${parsed.suggested_category}`);
    if (parsed.notes) noteParts.push(parsed.notes);

    return {
      merchant: parsed.merchant || undefined,
      amount: numericAmount,
      occurred_at: parsed.occurred_at || undefined,
      notes: noteParts.join(' • ') || undefined,
      confidence: 'ai',
      raw_text: rawContent,
    };
  } catch {
    return {
      confidence: 'heuristic',
      notes: 'Foto struk terlampir (silakan verifikasi nominal & detail secara manual).',
    };
  }
}
