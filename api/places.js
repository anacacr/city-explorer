// Proxies Google Places' Nearby Search (the legacy REST endpoint — a plain GET with
// no request body, which keeps this function simple; Google's newer "Places API
// (New)" is POST + JSON body + response field masks and is a reasonable upgrade
// later, but isn't needed to get real POI data flowing).
//
// The existing frontend attraction shape (from Wikipedia geosearch) is
// {title, lat, lon, dist}. This returns a superset — {title, lat, lon, dist, rating,
// ratingCount, category, mapsUrl} — so the frontend can show richer info (rating,
// category) when it's there, while `title`/`lat`/`lon`/`dist` still work with the
// existing rendering as a baseline.
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

// Google's most specific/generic category types first — used to label each result.
const CATEGORY_PRIORITY = [
  'museum', 'park', 'church', 'hindu_temple', 'mosque', 'synagogue', 'zoo', 'aquarium',
  'art_gallery', 'stadium', 'amusement_park', 'landmark', 'natural_feature',
  'tourist_attraction', 'point_of_interest'
];

export default async function handler(req, res) {
  const { lat, lon } = req.query;
  if (!lat || !lon) return res.status(400).json({ error: 'Missing lat/lon query parameters' });

  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return res.status(500).json({ error: 'GOOGLE_PLACES_API_KEY not configured' });

  const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lon}&radius=8000&type=tourist_attraction&key=${key}`;

  let upstream;
  try {
    upstream = await fetch(url);
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach Google Places' });
  }
  if (!upstream.ok) {
    return res.status(502).json({ error: `Google Places returned ${upstream.status}` });
  }

  const data = await upstream.json();
  if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    return res.status(502).json({ error: `Google Places status: ${data.status}` });
  }

  const results = (data.results || [])
    .filter(p => p.business_status !== 'CLOSED_PERMANENTLY')
    .map(p => {
      const pLat = p.geometry?.location?.lat;
      const pLon = p.geometry?.location?.lng;
      const category = CATEGORY_PRIORITY.find(c => p.types?.includes(c));
      return {
        title: p.name,
        lat: pLat,
        lon: pLon,
        dist: (pLat != null && pLon != null) ? haversineKm(Number(lat), Number(lon), pLat, pLon) * 1000 : undefined,
        rating: p.rating,
        ratingCount: p.user_ratings_total,
        category: category ? category.replace(/_/g, ' ') : undefined,
        mapsUrl: p.place_id ? `https://www.google.com/maps/place/?q=place_id:${p.place_id}` : undefined
      };
    })
    .filter(p => p.title && p.lat != null && p.lon != null)
    .sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity))
    .slice(0, 8);

  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate');
  res.status(200).json({ results });
}
