// lib/github-admin.js
// /admin 后台使用的辅助函数：只返回 Token 对应的用户名和额度信息，
// 任何返回值中都不包含 Token 本身。
const USER_CACHE_TTL_MS = 10 * 60 * 1000;
const usernameCache = new Map();
function githubHeaders(token, userAgent) {
  return {
    Accept: "application/vnd.github+json",
    "User-Agent": userAgent || "gh-profile-radar",
    Authorization: `token ${token}`
  };
}
async function readErrorMessage(response) {
  try {
    const data = await response.json();
    if (data && typeof data.message === "string") return data.message;
  } catch (_) {
    // 忽略解析失败
  }
  return `HTTP ${response.status}`;
}
/**
 * 查询 Token 对应的 GitHub 用户名（带内存缓存）。
 * 返回值只有用户名字符串，不包含 Token。
 */
export async function resolveUsername(token, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const userAgent = options.userAgent || "gh-profile-radar";
  const cached = usernameCache.get(token);
  if (cached && Date.now() - cached.checkedAt < USER_CACHE_TTL_MS) {
    return cached.username;
  }
  const response = await fetchImpl("https://api.github.com/user", {
    headers: githubHeaders(token, userAgent)
  });
  if (!response.ok) {
    const error = new Error(await readErrorMessage(response));
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  const username = data && typeof data.login === "string" ? data.login : "";
  if (!username) {
    throw new Error("GitHub 未返回用户名");
  }
  usernameCache.set(token, { username, checkedAt: Date.now() });
  return username;
}
/**
 * 列出所有 Token 的数量与用户名（不含 Token 内容）。
 * 返回：[{ index, username, status, error? }]
 */
export async function listTokens(tokens, options = {}) {
  const items = await Promise.all(
    tokens.map(async (token, index) => {
      try {
        const username = await resolveUsername(token, options);
        return { index, username, status: "ok" };
      } catch (error) {
        const status = error && error.status === 401 ? "invalid" : "error";
        return {
          index,
          username: null,
          status,
          error: (error && error.message) || "查询失败"
        };
      }
    })
  );
  return { count: tokens.length, tokens: items };
}
/**
 * 探测单个 Token 的剩余额度。
 * 使用 GitHub 的 /rate_limit 接口（不消耗额度）读取 core 资源。
 * 返回结果只有用户名与数字/时间信息，不包含 Token。
 */
export async function probeToken(token, index, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const userAgent = options.userAgent || "gh-profile-radar";
  const result = {
    index,
    username: null,
    status: "ok",
    limit: null,
    remaining: null,
    used: null,
    reset: null,
    resetAt: null,
    error: null
  };
  // 用户名：即使 /user 被限流，也继续查 /rate_limit
  try {
    result.username = await resolveUsername(token, options);
  } catch (error) {
    result.status = error && error.status === 401 ? "invalid" : "error";
    result.error = (error && error.message) || "无法验证 Token";
    if (result.status === "invalid") return result;
  }
  try {
    const response = await fetchImpl("https://api.github.com/rate_limit", {
      headers: githubHeaders(token, userAgent)
    });
    if (!response.ok) {
      result.status = response.status === 401 ? "invalid" : "error";
      result.error = await readErrorMessage(response);
      return result;
    }
    const data = await response.json();
    const core = (data && data.resources && data.resources.core) || (data && data.rate) || null;
    if (!core || typeof core.remaining !== "number") {
      result.status = "error";
      result.error = "GitHub 未返回额度信息";
      return result;
    }
    result.status = "ok";
    result.error = null;
    result.limit = typeof core.limit === "number" ? core.limit : null;
    result.remaining = core.remaining;
    result.used =
      typeof core.used === "number"
        ? core.used
        : core.limit != null
          ? core.limit - core.remaining
          : null;
    result.reset = typeof core.reset === "number" ? core.reset : null;
    result.resetAt = result.reset ? new Date(result.reset * 1000).toISOString() : null;
  } catch (error) {
    result.status = "error";
    result.error = (error && error.message) || "额度查询失败";
  }
  return result;
}
