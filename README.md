# 📡 gh-profile-radar

> 一款部署在 Cloudflare Pages 上的 GitHub 账号年龄查询工具，通过安全的后端代理获取用户公开资料，自动计算账号年龄，并优雅展示统计信息。

[![GitHub Pages](https://img.shields.io/badge/Cloudflare-Pages-F38020?style=flat&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/pages/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](http://makeapullrequest.com)

---

## ✨ 功能特点

- 🔍 **查询 GitHub 用户公开信息**：用户名、头像、显示名、账号类型、所在地等。
- 📅 **自动计算账号年龄**：精确到“X 年 X 个月 X 天”，并显示总天数。
- 📊 **展示公开统计数据**：公开仓库数、粉丝数、关注数、公开 Gist 数。
- 🗂️ **批量查询模式**：切换到“批量查询”后，按行输入多个用户名（回车分隔），右侧只显示每个账号的年龄；查不到的用户名会显示错误提示。
- ✂️ **自动清理后缀**：用户名中 `--` 及其后的内容会被自动忽略（如 `user----name@icloud.com` 按 `user` 查询）。
- ⚡ **智能认证代理**：支持配置多个 GitHub Token（`GITHUB_TOKEN_1`、`GITHUB_TOKEN_2` … 或 `GITHUB_TOKENS`），某个 Token 的 5000 次/小时用完后会自动切换到下一个；未配置时使用未认证请求（60 次/小时）。
- 🎨 **现代化 UI**：毛玻璃质感、柔和渐变、响应式设计，适配桌面与移动端。
- 🔐 **令牌安全**：令牌存储在 Cloudflare 环境变量中，永不暴露给前端。
- 🛠️ **Token 管理页**：访问 `/admin` 可查看已配置 Token 的数量与所属用户名，并可逐个或批量探测剩余额度；所有接口都不会返回 Token 内容。
- 🚀 **一键部署**：基于 Cloudflare Pages Functions，无需管理服务器。

---

## 🖥️ 在线演示

<img width="1919" height="932" alt="image" src="https://github.com/user-attachments/assets/f9c60e08-2f93-42a0-9f1a-564e522df3cf" />

访问 [https://gh-profile-radar.pages.dev](https://gh-profile-radar.pages.dev) 即可体验（由作者部署，可能会因频率限制暂时不可用）。

---

## 📦 技术栈

- **前端**：原生 HTML5 + CSS3 + JavaScript（无框架依赖）
- **后端代理**：Cloudflare Pages Functions（基于 Workers）
- **API**：GitHub REST API（v3）
- **部署平台**：Cloudflare Pages

---

## 🚀 部署到 Cloudflare Pages（推荐）

### 前置要求

- 一个 [GitHub](https://github.com) 账号（用于生成 Personal Access Token，可选）
- 一个 [Cloudflare](https://dash.cloudflare.com/) 账号（免费版即可）

### 步骤

1. **Fork 或克隆本仓库**  
   ```bash
   git clone https://github.com/your-username/gh-profile-radar.git
   cd gh-profile-radar
   ```

2. **（可选）生成 GitHub Personal Access Token**  
   - 访问 https://github.com/settings/tokens → **Generate new token (classic)**
   - 无需勾选任何权限（仅读取公开信息），直接生成并**复制令牌**。

3. **在 Cloudflare Pages 中创建项目**  
   - 登录 Cloudflare Dashboard → **Pages** → **创建项目** → **连接到 Git**（或直接上传文件夹）。
   - 选择你的仓库，点击 **开始设置**。

4. **配置构建与部署**  
   - 项目名称：`gh-profile-radar`（可自定义）
   - 生产分支：`main`（或你的默认分支）
   - 构建命令：**留空**（纯静态页面无需构建）
   - 输出目录：**留空**（根目录即为输出）

5. **设置环境变量（重要）**  
   在 **环境变量（高级）** 部分添加：
   - 变量名：`GITHUB_TOKEN`，值：粘贴第 2 步生成的令牌（单个令牌时使用）
   - 需要多个令牌时，继续添加 `GITHUB_TOKEN_1`、`GITHUB_TOKEN_2` …（或将多个令牌用逗号写到 `GITHUB_TOKENS`）
   - 若都不设置则使用未认证请求，限额 60 次/小时

   后端按 `GITHUB_TOKEN` → `GITHUB_TOKENS` → `GITHUB_TOKEN_1、GITHUB_TOKEN_2 …` 的顺序取用：当前 Token 的 5000 次/小时用完后会自动切换到下一个，等待重置后可继续使用；所有 Token 都耗尽时返回 403 并提示最近的重置时间。

   > 提示：环境变量可在部署后随时修改并重新部署。

6. **点击“保存并部署”**  
   Cloudflare 会自动构建并发布，几分钟后你的站点即可访问。

---

## 🛠️ 本地开发（可选）

如果你希望在本地调试或修改：

1. **安装 Wrangler CLI（Cloudflare 开发工具）**  
   ```bash
   npm install -g wrangler
   ```

2. **克隆代码并在项目根目录运行**  
   ```bash
   wrangler pages dev . --compatibility-date=2024-01-01
   ```
   默认在 `http://localhost:8788` 启动开发服务器。

3. **设置本地环境变量**（可选）  
   创建 `.dev.vars` 文件：
   ```env
   GITHUB_TOKEN_1=your_personal_access_token_1
   GITHUB_TOKEN_2=your_personal_access_token_2
   ```

---

## 📁 项目结构

```
gh-profile-radar/
├── index.html                # 前端主页面
├── admin.html                # Token 管理页（/admin）
├── functions/
│   └── api/
│       ├── github.js         # Pages Functions 后端代理
│       └── admin.js          # Token 管理页接口
├── api/
│   ├── github.js             # Vercel Serverless 后端代理
│   └── admin.js              # Vercel Token 管理页接口
├── lib/
│   ├── github-tokens.js      # 多 Token 收集与自动轮换
│   └── github-admin.js       # 后台用户名查询与额度探测
├── vercel.json
└── README.md
```

- **前端**：单页应用，包含所有样式与交互逻辑。
- **后端代理**：接收前端请求，携带令牌（如果有）转发至 GitHub API，并返回结果或友好错误信息。
- **Token 轮换**：`lib/github-tokens.js` 负责解析环境变量中的多个 Token，并根据 GitHub 返回的速率限制自动切换。
- **Token 管理页**：`/admin` 展示 Token 数量与所属用户名，并支持探测剩余额度，任何接口都不会返回 Token 内容。

---

## ⚙️ 配置说明

| 环境变量 | 必填 | 说明 |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | 否 | 单个 GitHub Personal Access Token，兼容旧配置。 |
| `GITHUB_TOKEN_1`、`GITHUB_TOKEN_2` … | 否 | 多个 Token，按编号顺序使用；某个额度用完后自动切换下一个。 |
| `GITHUB_TOKENS` | 否 | 多个 Token 用逗号/空格/换行分隔，适合一次性配置。 |

可按需组合以上多种写法，后端会去重后按 `GITHUB_TOKEN` → `GITHUB_TOKENS` → 编号顺序取用。未配置任何 Token 时使用未认证请求（限额 60 次/小时）。

> 切换逻辑基于 GitHub 响应头 `X-RateLimit-Remaining` / `X-RateLimit-Reset`：Token 额度归零后会被跳过，直到重置时间；遇到返回 401 的失效 Token、返回 403/429 的限流 Token 也会自动换下一个。当前额度状态保存在函数实例内存中，实例回收后会重新按顺序探测，不影响正确性。

---

## 🛠️ Token 管理页（/admin）

部署后访问 `/admin`，可以看到：

- 当前配置的 GITHUB_TOKEN 数量；
- 每个 Token 对应的 GitHub 用户名；
- 每个 Token 的“探测”按钮，用于查询剩余额度（另有“探测全部”按钮）。

后台通过 GitHub `/user` 获取用户名、通过 `/rate_limit` 读取核心额度（该接口不消耗额度），返回的字段只有用户名、额度、已用量与重置时间，**任何接口都不会返回 Token 内容**。

接口：

- `GET /api/admin`：返回 Token 数量与用户名列表；
- `GET /api/admin?probe=<index>`：探测第 `index` 个 Token（从 0 开始）的剩余额度。

> 该页面按需求不设访问控制，任何知道地址的人都能查看 Token 数量和所属用户名，以及额度信息。

---

## 🔒 安全注意事项

- 令牌仅存储在 Cloudflare / Vercel 环境变量中，**不会发送到浏览器**，完全避免前端泄露风险。
- 该令牌无需任何权限（`repo`、`user` 等均不需勾选），仅用于提高 API 速率限制。
- 配置多个 Token 时，同样建议只在环境变量中配置、不要写入代码仓库；所有 Token 都不会下发到前端。
- 建议定期更换令牌，并确保仅在受信任的 Pages 项目中使用。

---

## 🤝 贡献

欢迎提出问题、建议或提交 PR！请遵循以下流程：

1. Fork 本仓库
2. 创建你的功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交修改 (`git commit -m 'Add some amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 打开一个 Pull Request

---

## 📄 许可证

本项目基于 [MIT License](LICENSE) 开源。

---


---

## ☁️ 部署到 Vercel（替代方案）

除 Cloudflare Pages 外，本项目同样支持部署到 **[Vercel](https://vercel.com/)**，适合已有 Vercel 工作流的用户。

### 前置要求

- 一个 [GitHub](https://github.com) 账号
- 一个 [Vercel](https://vercel.com/) 账号（免费版即可）

### 步骤

1. **Fork 本仓库**

2. **（可选）生成 GitHub Personal Access Token**

   访问 <https://github.com/settings/tokens> → **Generate new token (classic)**，无需勾选任何权限，生成后复制令牌。

3. **在 Vercel 中导入项目**

   登录 [Vercel Dashboard](https://vercel.com/dashboard) → **Add New Project** → 选择你 Fork 后的仓库 → **Import**。

4. **配置环境变量（重要）**

   在 **Environment Variables** 部分添加：

   | 变量名 | 值 |
   |---|---|
   | `GITHUB_TOKEN` | 粘贴你的 Personal Access Token（可选，留空则限额 60 次/小时） |
   | `GITHUB_TOKEN_1`、`GITHUB_TOKEN_2` … | 可选，配置多个 Token 时按编号使用，某个额度用完自动切换下一个 |
   | `GITHUB_TOKENS` | 可选，多个 Token 用逗号分隔 |

   Vercel 的 Token 轮换逻辑与 Cloudflare 版本一致（共用 `lib/github-tokens.js`）。

5. **点击 Deploy**

   Vercel 会自动读取项目根目录的 `vercel.json`，完成路由和函数配置后一键发布，几分钟内即可通过专属域名访问。

### 本地预览（可选）

```bash
npm i -g vercel
vercel dev
```

默认在 `http://localhost:3000` 启动，环境变量通过 `.env.local` 加载：

```
GITHUB_TOKEN_1=your_personal_access_token_1
GITHUB_TOKEN_2=your_personal_access_token_2
```

（单个 Token 时继续使用 `GITHUB_TOKEN=...` 即可。）

### 与 Cloudflare Pages 的差异

| 对比项 | Cloudflare Pages | Vercel |
|---|---|---|
| 后端运行时 | Pages Functions (Workers) | Serverless / Edge Function |
| API 文件位置 | `functions/api/github.js` | `api/github.js` |
| 环境变量配置 | Cloudflare Dashboard → Environment variables | Vercel Dashboard → Environment Variables |
| 全球节点 | Cloudflare 边缘网络 | Vercel Edge Network |
| 免费额度 | 100,000 请求/天 | 100 GB 带宽/月 + 100,000 函数调用/天 |

> 💡 两种部署方式均已支持，选择你更熟悉的平台即可。

## 🙏 致谢

- [GitHub API](https://docs.github.com/en/rest) 提供的丰富数据接口
- [Cloudflare Pages](https://pages.cloudflare.com/) 提供的无服务器部署平台
- 所有使用和反馈的朋友

---

**享受查询！** 如果觉得有用，别忘了给个 ⭐ Star 支持一下～ 😊
