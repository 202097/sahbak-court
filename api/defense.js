const MODELS = ['gemini-2.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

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
  const name = ((body && body.name) || '').toString().replace(/[<>\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  const charge = ((body && body.charge) || '').toString().replace(/[<>\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!charge) { res.status(400).json({ ok: false, reason: 'empty' }); return; }
  if (!key) { res.status(200).json({ ok: false, reason: 'no_key_in_env' }); return; }

  const prompt = 'انت بتكتب "دفاع المتهم" في لعبة محكمة صحاب مصرية.\n'
    + 'المتهم اسمه: ' + (name || 'المتهم') + '\n'
    + 'التهمة: ' + charge + '\n'
    + 'اكتب دفاع المتهم عن نفسه بصوته هو: سطرين تلاتة بالعامية المصرية، ساخر وخفة دم ومحترم.\n'
    + 'ممنوع: الإهانة، السب، الكلام الجنسي، التحريض، العنف، أو أي إشارة للأهل أو الدين.\n'
    + 'من غير اسم المتهم في أول الكلام، ومن غير أي شرح أو علامات تنصيص — ابعت الدفاع بس.';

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
          generationConfig: { temperature: 1.1, maxOutputTokens: 220, thinkingConfig: { thinkingBudget: 0 } }
        })
      });
      clearTimeout(tm);
      if (!r.ok) {
        const t = await r.text();
        reasons.push(m + ' ' + r.status + ' ' + t.slice(0, 80).replace(/\s+/g, ' '));
        continue;
      }
      const j = await r.json();
      const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      const out = parts.map(p => p.text || '').join(' ')
        .replace(/["«»"'`]/g, '').replace(/\s+/g, ' ').trim();
      if (out) { res.status(200).json({ ok: true, text: out.slice(0, 340), model: m }); return; }
      reasons.push(m + ' empty');
    } catch (e) {
      reasons.push(m + ' ' + ((e && e.message) || 'err'));
    }
  }
  res.status(200).json({ ok: false, reason: reasons.join(' | ').slice(0, 300) });
};
