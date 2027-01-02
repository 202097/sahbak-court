const MODELS = ['gemini-2.5-flash', 'gemini-3.1-flash-lite'];

module.exports.config = { maxDuration: 60 };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ ok: false, reason: 'method' }); return; }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const key = process.env.GEMINI_KEY;

  if (body && body.list) {
    if (!key) { res.status(200).json({ ok: false, reason: 'no_key_in_env' }); return; }
    try {
      const lr = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + key);
      const lj = await lr.json();
      const names = (lj.models || [])
        .filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
        .map(m => m.name);
      res.status(200).json({ ok: true, models: names.slice(0, 40) });
    } catch (e) { res.status(200).json({ ok: false, reason: 'list_failed' }); }
    return;
  }

  const text = ((body && body.text) || '').toString()
    .replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!text) { res.status(400).json({ ok: false, reason: 'empty' }); return; }
  if (!key) { res.status(200).json({ ok: false, text, reason: 'no_key_in_env' }); return; }

const prompt = 'انت صاحب في "محكمة الصحاب"، لعبة بين أصحاب في مصر. حوّل الجملة دي لتهمة بالعامية المصرية '
    + 'زي ما صاحب بيشتكي من صاحبه: كلام طبيعي زي «سابني مستنيه ساعتين وماردش»، من غير أي صيغة '
    + 'محضر رسمي، ومن غير «المتهم قام بـ» أو «حيث إن». '
    + 'شرط مهم: التهمة لازم تكون واضحة من أول مرة — اكتب الموقف نفسه بالتفصيل: عمل إيه، امتى، مع مين '
    + '(مثال: «خد مني ٢٠٠ جنيه من ٣ أسابيع ومبيردش على التليفون»). ممنوع كلام ملغوز أو تشبيهات أو '
    + 'كلام عام زي «غدر بالعهد». '
    + 'سطر واحد، أقصى حاجة ٨٥ حرف، من غير علامات تنصيص ومن غير إيموجي ومن غير أي شرح. الجملة: ' + text;
  const reasons = [];

  for (const m of MODELS) {
    try {
      const ctl = new AbortController();
      const tm = setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 12000);
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + key, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1, maxOutputTokens: 200, thinkingConfig: { thinkingBudget: 0 } }
        })
      });
      clearTimeout(tm);
      if (!r.ok) {
        const t = await r.text();
        reasons.push(m + ' ' + r.status + ' ' + t.slice(0, 100).replace(/\s+/g, ' '));
        continue;
      }
      const j = await r.json();
      const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      const out = parts.map(p => p.text || '').join(' ')
        .replace(/["«»"'`]/g, '').replace(/\s+/g, ' ').trim();
      if (out) { res.status(200).json({ ok: true, text: out.slice(0, 90), model: m }); return; }
      reasons.push(m + ' empty');
    } catch (e) {
      reasons.push(m + ' threw ' + String(e && e.message || e).slice(0, 80));
    }
  }
  res.status(200).json({ ok: false, text, reason: reasons.join(' | ').slice(0, 200) });
};

