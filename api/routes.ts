import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(
  _req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  const key = process.env.MTD_API_KEY;
  if (!key) {
    res.status(500).json({ error: 'MTD_API_KEY not configured' });
    return;
  }

  const mtdRes = await fetch(
    `https://developer.mtd.org/api/v2.2/json/getroutes?key=${key}`,
  );
  if (!mtdRes.ok) {
    res.status(502).json({ error: `MTD API responded with ${mtdRes.status}` });
    return;
  }

  const data = await mtdRes.json();
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=3600');
  res.json(data);
}
