// Shared vision-model caller for the scan-plate and read-label edge functions.
// Secrets: PLATE_PROVIDER ("gemini" default | "claude"), PLATE_MODEL (optional), GEMINI_API_KEY, ANTHROPIC_API_KEY.
const DEFAULT_MODEL = { gemini: 'gemini-2.5-flash', claude: 'claude-haiku-5-5' } as const;

export type Img = { mime: string; data: string };

export async function callVision(prompt: string, img: Img): Promise<string> {
  const provider = (Deno.env.get('PLATE_PROVIDER') ?? 'gemini').toLowerCase() === 'claude' ? 'claude' : 'gemini';
  const model = Deno.env.get('PLATE_MODEL') || DEFAULT_MODEL[provider];
  if (provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY') ?? '', 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model, max_tokens: 1500, temperature: 0.1,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: img.mime, data: img.data } },
          { type: 'text', text: prompt },
        ] }],
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error(`claude_${res.status}`);
    const j = await res.json();
    return j?.content?.map((b: { text?: string }) => b.text ?? '').join('') ?? '';
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: img.mime, data: img.data } }] }],
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 1500 },
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`gemini_${res.status}`);
  const j = await res.json();
  return j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
}
