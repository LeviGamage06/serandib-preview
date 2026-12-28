// Keep the existing Google Form and its spreadsheet/email triggers as the sole destination.
const endpoint = 'https://docs.google.com/forms/d/e/1FAIpQLSewRLq8Vox6QqEsX6zylSP2rvhYmKbMeVgSbBtefBeamG0CVg/formResponse?hl=en';
const fields = ["entry.427814898","entry.227290243","entry.531066937","entry.1204836107","entry.236080911","entry.1969684539","entry.99424861","entry.1179713667","entry.1766454496","entry.1495782867","entry.2093234247","entry.1874064472"];
const reply = (recorded, status) => Response.json({ recorded }, {
  status, headers: { 'Cache-Control': 'no-store' }
});

export async function onRequestPost({ request }) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('Origin') !== origin) return reply(false, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) return reply(false, 415);
  if (+request.headers.get('Content-Length') > 65536) return reply(false, 413);
  const raw = await request.text();
  if (raw.length > 65536) return reply(false, 413);
  const data = new URLSearchParams(raw);
  // A Golden Pass must never enter the ordinary Google Form, even on a stale client.
  if (/^F100[0-9A-F]{16}$/i.test((data.get("entry.1179713667")||"").replace(/[\s-]/g,""))) return reply(false, 400);
  if (data.size !== fields.length || fields.some(key => !data.has(key)) ||
      !['entry.1204836107','entry.1969684539','entry.99424861'].every(k => data.get(k)?.trim())) {
    return reply(false, 400);
  }
  try {
    const response = await fetch(endpoint, {
      method: 'POST', body: data.toString(), redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept-Language': 'en' }
    });
    if (!response.ok) return reply(false, 502);
    const html = await response.text();
    const recorded = />\s*Your response has been recorded\.\s*</i.test(html);
    return reply(recorded, recorded ? 200 : 502);
  } catch {
    return reply(false, 502);
  }
}

export function onRequestGet() {
  return Response.json({ ready: true }, { headers: { 'Cache-Control': 'no-store' } });
}
