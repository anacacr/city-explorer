// Proxies GNews.io. Picked over NewsAPI.org because NewsAPI's free tier's terms
// restrict it to localhost/development use only — not legal to use on a deployed
// public site. GNews's free tier (100 requests/day) explicitly allows production use.
//
// Reshapes into the exact {url, title, domain, seendate} shape the frontend's news
// card already renders (previously fed by GDELT), so no frontend markup needs to
// change — only which source fills it in.
export default async function handler(req, res) {
  const { q } = req.query;
  if (!q) return res.status(400).json({ error: 'Missing query parameter "q"' });

  const key = process.env.GNEWS_API_KEY;
  if (!key) return res.status(500).json({ error: 'GNEWS_API_KEY not configured' });

  const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(q)}&lang=en&max=10&apikey=${key}`;

  let upstream;
  try {
    upstream = await fetch(url);
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach GNews' });
  }
  if (!upstream.ok) {
    return res.status(502).json({ error: `GNews returned ${upstream.status}` });
  }

  const data = await upstream.json();
  const articles = (data.articles || []).map(a => ({
    url: a.url,
    title: a.title,
    domain: a.source?.name,
    // GDELT's seendate was "YYYYMMDDTHHMMSSZ"; the frontend just slices the first 8
    // chars off it for a date. Reformat GNews's ISO date the same way.
    seendate: a.publishedAt ? a.publishedAt.replace(/[-:]/g, '').slice(0, 8) : undefined
  })).filter(a => a.url && a.title);

  res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate');
  res.status(200).json({ articles });
}
