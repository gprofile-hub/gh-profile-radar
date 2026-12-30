// functions/api/admin.js
import { collectTokens } from "../../lib/github-tokens.js";
import { listTokens, probeToken } from "../../lib/github-admin.js";
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}
export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const tokens = collectTokens(env);
  const userAgent = "gh-profile-radar (https://gh-profile-radar.pages.dev)";
  try {
    const probe = url.searchParams.get("probe");
    // /api/admin?probe=<index>：探测单个 Token 的剩余额度
    if (probe !== null) {
      if (!/^\d+$/.test(probe)) {
        return jsonResponse({ error: "probe 参数不正确" }, 400);
      }
      const index = Number(probe);
      if (index < 0 || index >= tokens.length) {
        return jsonResponse({ error: "Token 不存在" }, 404);
      }
      const result = await probeToken(tokens[index], index, { userAgent });
      return jsonResponse(result, 200);
    }
    // /api/admin：Token 数量与对应用户名
    const result = await listTokens(tokens, { userAgent });
    return jsonResponse(result, 200);
  } catch (error) {
    return jsonResponse({ error: "后台查询失败" }, 500);
  }
}
