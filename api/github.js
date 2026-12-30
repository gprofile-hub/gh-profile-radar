// api/github.js - Vercel Serverless Function
// Compatible with Vercel deployment alongside the existing Cloudflare Pages Functions
import { collectTokens, requestGithubUser } from "../lib/github-tokens.js";
async function readGithubMessage(response) {
  if (!response) return "";
  try {
    const data = await response.json();
    return data && data.message ? data.message : "";
  } catch (_) {
    return "";
  }
}
function exhaustedMessage(tokenCount, resetAt, detail) {
  let message = `已配置的 ${tokenCount} 个 GITHUB_TOKEN 额度均已用完或暂时不可用。`;
  if (resetAt) {
    message += `\n最近的重置时间：${new Date(resetAt * 1000).toLocaleString()}`;
  }
  message += `\n请等待重置，或继续添加 GITHUB_TOKEN_${tokenCount + 1} 等环境变量。`;
  if (detail) {
    message += `\n（API 返回：${detail}）`;
  }
  return message;
}
export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  const { username } = req.query;
  if (!username) {
    return res.status(400).json({ error: '缺少 username 参数' });
  }
  const tokens = collectTokens(process.env);
  const hasTokens = tokens.length > 0;
  let result;
  try {
    result = await requestGithubUser(username, tokens, {
      userAgent: 'gh-profile-radar (https://gh-profile-radar.vercel.app)'
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || '代理请求失败' });
  }
  // 所有 Token 都已用完 / 无效 / 被拒绝
  if (result.allExhausted) {
    return res.status(403).json({
      error: exhaustedMessage(
        tokens.length,
        result.resetAt,
        await readGithubMessage(result.response)
      )
    });
  }
  const response = result.response;
  // 404 handling
  if (response.status === 404) {
    return res.status(404).json({ error: '没有找到这个 GitHub 用户。' });
  }
  // 403 / 429 handling
  if (response.status === 403 || response.status === 429) {
    let rawMessage = '';
    try {
      const errorData = await response.json();
      rawMessage = errorData.message || '';
    } catch (_) {
      rawMessage = response.statusText || '';
    }
    let userFriendly = '';
    if (!hasTokens) {
      userFriendly = `未配置认证令牌，GitHub 未认证请求限制为 60 次/小时。\n建议：等待一小时后恢复，或在 Vercel 环境变量中设置 GITHUB_TOKEN（支持 GITHUB_TOKEN_1、GITHUB_TOKEN_2 … 自动轮换）。`;
    } else {
      userFriendly = `已配置 GITHUB_TOKEN，但请求仍被 GitHub 拒绝。\n建议：等待 5～30 分钟重试，或添加更多 GITHUB_TOKEN 环境变量。`;
    }
    const finalMessage = rawMessage ? `${userFriendly}\n（API 返回：${rawMessage}）` : userFriendly;
    return res.status(response.status).json({ error: finalMessage });
  }
  // other errors
  if (!response.ok) {
    const errorText = await response.text();
    return res.status(response.status).json({ error: `GitHub API 异常 (${response.status}): ${errorText}` });
  }
  const userData = await response.json();
  return res.status(200).json(userData);
}
