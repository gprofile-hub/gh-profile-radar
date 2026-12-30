// api/admin.js - Vercel Serverless Function
import { collectTokens } from "../lib/github-tokens.js";
import { listTokens, probeToken } from "../lib/github-admin.js";
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  const tokens = collectTokens(process.env);
  const userAgent = "gh-profile-radar (https://gh-profile-radar.vercel.app)";
  try {
    const probe = req.query && req.query.probe;
    if (probe !== undefined) {
      if (!/^\d+$/.test(String(probe))) {
        return res.status(400).json({ error: "probe 参数不正确" });
      }
      const index = Number(probe);
      if (index < 0 || index >= tokens.length) {
        return res.status(404).json({ error: "Token 不存在" });
      }
      const result = await probeToken(tokens[index], index, { userAgent });
      return res.status(200).json(result);
    }
    const result = await listTokens(tokens, { userAgent });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: "后台查询失败" });
  }
}
