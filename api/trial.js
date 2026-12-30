const MODELS = ['gemini-2.0-flash', 'gemini-1.5-flash'];

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const text = ((body && body.text) || '').toString()
    .replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!text) { res.status(400).json({ ok: false }); return; }

  const key = process.env.GEMINI_KEY;
  if (!key) { res.status(200).json({ ok: false, text }); return; }

  const prompt = 'انت كاتب محضر في "محكمة الصحاب" بين أصحاب في مصر. حوّل الجملة دي لتهمة قضائية مضحكة بأسلوب قاضي مصري ساخر: سطر واحد، أقصى حاجة ٨٥ حرف، من غير علامات تنصيص ومن غير إيموجي ومن غير أي شرح. الجملة: ' + text;

  for (const m of MODELS) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + key, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1, maxOutputTokens: 160 }
        })
      });
      if (!r.ok) continue;
      const j = await r.json();
      const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      const out = parts.map(p => p.text || '').join(' ')
        .replace(/["«»"'`]/g, '').replace(/\s+/g, ' ').trim();
      if (out) { res.status(200).json({ ok: true, text: out.slice(0, 90), model: m }); return; }
    } catch (e) {}
  }
  res.status(200).json({ ok: false, text });
};
