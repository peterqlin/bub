import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  const key = process.env.MTD_API_KEY;
  if (!key) {
    res.status(500).json({ error: 'MTD_API_KEY not configured' });
    return;
  }

  const shapeId = req.query['shape_id'];
  if (!shapeId || typeof shapeId !== 'string') {
    res.status(400).json({ error: 'shape_id query param required' });
    return;
  }

  const mtdRes = await fetch(
    `https://developer.mtd.org/api/v2.2/json/getshape?key=${key}&shape_id=${encodeURIComponent(shapeId)}`,
  );
  if (!mtdRes.ok) {
    res.status(502).json({ error: `MTD API responded with ${mtdRes.status}` });
    return;
  }

  const data = await mtdRes.json();
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=3600');
  res.json(data);
}
