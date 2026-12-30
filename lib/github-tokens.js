// lib/github-tokens.js
// 多 GitHub Token 轮换：
//   - 支持 GITHUB_TOKEN（单个，兼容旧配置）
//   - 支持 GITHUB_TOKENS（逗号/空格/换行分隔的多个 Token）
//   - 支持 GITHUB_TOKEN_1、GITHUB_TOKEN_2 …（也兼容 GITHUB_TOKEN1 这种写法）
// 按顺序取用 Token；当某个 Token 的 X-RateLimit-Remaining 归零、返回 403/429
// 或被 401 判定无效时，当前请求会自动切换到下一个 Token。

const tokenState = new Map();

function stateOf(token) {
  let state = tokenState.get(token);
  if (!state) {
    state = {
      remaining: null, // 最近一次响应的 X-RateLimit-Remaining
      reset: 0, // 最近一次响应的 X-RateLimit-Reset（Unix 秒）
      invalid: false, // 401 表示 Token 失效
      limitedUntil: 0 // 被限流/拒绝后的冷却截止时间（Unix 秒）
    };
    tokenState.set(token, state);
  }
  return state;
}

function isUsable(state, nowSec) {
  if (state.invalid) return false;
  if (state.remaining === 0 && state.reset > nowSec) return false;
  if (state.limitedUntil > nowSec) return false;
  return true;
}

function getHeader(response, name) {
  if (!response || !response.headers || typeof response.headers.get !== "function") {
    return null;
  }
  return response.headers.get(name);
}

/**
 * 从环境变量对象中收集所有 Token，顺序为：
 * GITHUB_TOKEN → GITHUB_TOKENS → GITHUB_TOKEN_1、GITHUB_TOKEN_2 …
 */
export function collectTokens(source) {
  if (!source) return [];

  const tokens = [];
  const seen = new Set();

  const add = (value) => {
    if (typeof value !== "string") return;
    value.split(/[\s,;]+/).forEach((part) => {
      const token = part.trim();
      if (token && !seen.has(token)) {
        seen.add(token);
        tokens.push(token);
      }
    });
  };

  add(source.GITHUB_TOKEN);
  add(source.GITHUB_TOKENS);

  // 显式读取 1..20，兼容 env 属性不可枚举的实现
  for (let i = 1; i <= 20; i += 1) {
    add(source[`GITHUB_TOKEN_${i}`]);
    add(source[`GITHUB_TOKEN${i}`]);
  }

  // 超过 20 个时继续扫描，按编号排序
  Object.keys(source)
    .map((key) => {
      const match = /^GITHUB_TOKEN_?(\d+)$/.exec(key);
      return match ? [Number(match[1]), source[key]] : null;
    })
    .filter((entry) => entry && entry[0] > 20)
    .sort((a, b) => a[0] - b[0])
    .forEach(([, value]) => add(value));

  return tokens;
}

/** 取下一个可用且本次请求尚未尝试过的 Token */
export function pickToken(tokens, attempted = new Set(), nowSec = Math.floor(Date.now() / 1000)) {
  for (const token of tokens) {
    if (attempted.has(token)) continue;
    if (isUsable(stateOf(token), nowSec)) return token;
  }
  return null;
}

/** 根据 GitHub 响应头更新 Token 状态 */
export function recordResponse(token, response) {
  const state = stateOf(token);
  const remaining = getHeader(response, "X-RateLimit-Remaining");
  const reset = getHeader(response, "X-RateLimit-Reset");

  if (remaining !== null && remaining !== "" && Number.isFinite(Number(remaining))) {
    state.remaining = Number(remaining);
  }
  if (reset !== null && reset !== "" && Number.isFinite(Number(reset))) {
    state.reset = Number(reset);
  }

  if (response.status === 401) {
    state.invalid = true;
    return;
  }

  if (response.status === 403 || response.status === 429) {
    const nowSec = Math.floor(Date.now() / 1000);
    const retryAfter = Number(getHeader(response, "Retry-After"));
    const cooldown = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60;

    if (state.remaining === 0 && state.reset > nowSec) {
      state.limitedUntil = Math.max(state.limitedUntil, state.reset);
    } else {
      state.limitedUntil = Math.max(state.limitedUntil, nowSec + cooldown);
    }
  } else if (response.ok || response.status === 404) {
    // 请求成功/未找到用户，说明 Token 当前可用，清除旧的冷却标记
    state.limitedUntil = 0;
  }
}

function nextResetAt(tokens, nowSec) {
  let earliest = null;
  for (const token of tokens) {
    const state = stateOf(token);
    const candidate = Math.max(
      state.limitedUntil || 0,
      state.remaining === 0 ? state.reset || 0 : 0
    );
    if (candidate > nowSec && (earliest === null || candidate < earliest)) {
      earliest = candidate;
    }
  }
  return earliest;
}

/**
 * 请求 GitHub 用户资料，必要时在多个 Token 间自动切换。
 * 返回：
 *   { response, tokenUsed, allExhausted, resetAt }
 *   - response 为 GitHub 的原始 Response；若所有 Token 已提前被判定不可用则为 null
 *   - allExhausted 表示已配置的 Token 全部不可用（用完/失效/被限流）
 *   - resetAt 为最近一个 Token 重置时间（Unix 秒），可能为 null
 */
export async function requestGithubUser(username, tokens, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const userAgent = options.userAgent || "gh-profile-radar";
  const apiUrl = `https://api.github.com/users/${encodeURIComponent(username)}`;
  const list = Array.isArray(tokens) ? tokens : [];

  const attempt = async (token) => {
    const headers = {
      Accept: "application/vnd.github+json",
      "User-Agent": userAgent
    };
    if (token) headers.Authorization = `token ${token}`;

    const response = await fetchImpl(apiUrl, { headers });
    if (token) recordResponse(token, response);
    return response;
  };

  // 未配置任何 Token：保持原来的匿名请求行为
  if (list.length === 0) {
    const response = await attempt(null);
    return { response, tokenUsed: null, allExhausted: false, resetAt: null };
  }

  const attempted = new Set();
  let lastResponse = null;
  let lastToken = null;

  const maxAttempts = list.length;
  for (let i = 0; i < maxAttempts; i += 1) {
    const token = pickToken(list, attempted);
    if (!token) break;

    attempted.add(token);
    lastToken = token;
    const response = await attempt(token);
    lastResponse = response;

    // 失效 / 限流 / 被拒：换下一个 Token 继续尝试
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      continue;
    }

    return { response, tokenUsed: token, allExhausted: false, resetAt: null };
  }

  return {
    response: lastResponse,
    tokenUsed: lastToken,
    allExhausted: true,
    resetAt: nextResetAt(list, Math.floor(Date.now() / 1000))
  };
}
