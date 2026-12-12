import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Heartbeats bulk endpoint — accept and acknowledge payloads
  // (used by monitoring / error-reporting clients)
  try {
    const body = req.body;
    if (body && Array.isArray(body)) {
      // nothing to store; just acknowledge receipt
      return res.status(204).end();
    }
    return res.status(204).end();
  } catch {
    return res.status(204).end();
  }
}
