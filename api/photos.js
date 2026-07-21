// Proxies Unsplash's Search Photos endpoint. The API key lives only here, server-side —
// it must never be sent to the browser, which is the whole reason this function exists
// instead of calling Unsplash directly from the frontend.
//
// Unsplash's API guidelines require attribution: every returned photo must credit the
// photographer with a link back to their Unsplash profile, and back to Unsplash itself.
// The `credit` and `link` fields below exist so the frontend can render that, not just
// for decoration.
export default async function handler(req, res) {
  const { q } = req.query;
  if (!q) return res.status(400).json({ error: 'Missing query parameter "q"' });

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return res.status(500).json({ error: 'UNSPLASH_ACCESS_KEY not configured' });

  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=10&orientation=landscape&client_id=${key}`;

  let upstream;
  try {
    upstream = await fetch(url);
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach Unsplash' });
  }
  if (!upstream.ok) {
    return res.status(502).json({ error: `Unsplash returned ${upstream.status}` });
  }

  const data = await upstream.json();
  const photos = (data.results || []).map(p => ({
    title: p.description || p.alt_description || q,
    src: p.urls?.regular,
    credit: p.user?.name,
    link: p.links?.html
  })).filter(p => p.src);

  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate');
  res.status(200).json({ photos });
}
