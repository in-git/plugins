# 文龙AI提示词便签

融合 Apple 极简美学与小红书瀑布流风格的 AI 提示词卡片工具，支持多风格卡片创作、多分类筛选、一键复制与本地收藏。

## 功能

- **瀑布流卡片浏览**：小红书风格的多列瀑布流布局，按分类筛选提示词卡片。
- **多风格卡片创作**：内置多种卡片视觉风格，创作时自由选择。
- **提示词变量**：支持在提示词中定义变量，使用时动态填写。
- **一键复制**：点击即可复制卡片中的提示词内容。
- **本地收藏**：将喜欢的提示词收藏到本地，方便随时取用。
- **管理后台**：通过独立的管理页面批量管理提示词与分类。
- **AI 生成**：服务端集成 Gemini API，辅助生成提示词内容。

## 本地开发

**环境要求**：Node.js

1. 安装依赖：`npm install`
2. 配置环境变量：复制 `.env.example` 为 `.env`，并填写 `GEMINI_API_KEY`
3. 启动开发服务（前端 + API）：`npm run dev`
   - 前端：`http://localhost:3030`
   - 管理后台：`http://localhost:3030/admin.html`
4. 单独启动前端：`npm run dev:web`
5. 单独启动 API：`npm run dev:api`

## 局域网测试

前端 dev server 以 `--host=0.0.0.0` 启动，局域网内可用 `http://<本机IP>:3030/` 访问；`/api` 由 Vite 代理转发到本机 API（`localhost:3031`），因此局域网访问 dev server 时 API 仍然走本机数据。

若要测试**构建产物**（`npm run build` / `npm run build:frontend`）在局域网的表现，需注意前端会自动识别内网地址并改用 `http://<本机IP>:3031/api` 直连本机 API（不再走线上接口），同时服务端已放行内网来源的 CORS。

GitHub 登录在局域网下的回调地址要求：
- GitHub OAuth App 的 Authorization callback URL **必须精确匹配**服务端发出的 `redirect_uri`，否则 GitHub 会返回 "Invalid Redirect URI" 页面。
- 当前 GitHub App 注册的回调地址是 `http://<本机IP>:3030/`（如 `http://192.168.31.156:3030/`），因此 `.env` 的 `GITHUB_DEV_CALLBACK_URL` 也设为该值——这样本机 `localhost:3030` 与手机等其它局域网设备访问 `<本机IP>:3030` 都能通过 GitHub 回调到本机 dev server。
- 改动 GitHub 后台回调地址后，必须同步修改 `.env` 的 `GITHUB_DEV_CALLBACK_URL`（保持完全一致）并**重启 API 服务**（`tsx watch` 只监听 `.ts`，不会自动重载 `.env`），否则服务端仍会用旧的 `redirect_uri` 而被 GitHub 拒绝。
- 一个 OAuth App 只能有一个精确匹配的回调地址；修改后需同时更新 GitHub 后台和 `.env`。

### 换 GitHub 账号登录时出现 GitHub 404 页

若地址栏停在 `https://github.com/login/oauth/authorize?...` 并显示 GitHub 官方 404 "This is not the web page you are looking for"，这不是本应用的接口 404，而是 GitHub 拒绝了**当前这个 GitHub 账号**的授权。可按以下顺序排查：

1. 授权页已加 `prompt=select_account`，会强制显示账号选择页；点「Use a different account」换一个账号登录再授权。
2. 确认该 GitHub 账号**邮箱已验证**（GitHub 要求验证邮箱后才能授权 OAuth App），且账号未被 GitHub 限制/申诉中（受限账号会提示 "This account is flagged, and therefore cannot authorize a third party application"）。
3. 若该账号属于启用了 SAML SSO 或第三方应用访问限制的组织，需先在 GitHub 完成 SSO 授权或由组织管理员批准本应用。
4. 用无痕窗口 / 换个干净浏览器重试，排除已登录的旧账号或 cookie、翻译等扩展干扰；必要时先退出 GitHub 上其它账号再重新登录目标账号。

> 判断是配置问题还是账号问题：用 App 拥有者账号打开同一条授权 URL 若能成功，说明 `client_id` / `redirect_uri` 配置无误，404 属于该账号在 GitHub 侧的限制；若 `redirect_uri` 与注册回调不符，GitHub 会显示 "Invalid Redirect URI" 而非 404。

## 构建

`npm run build`

## 前端构建（history 模式）

`npm run build:frontend`

生成 `releases/frontend/`（index.html + assets），部署在 `/prompt-note/` 子目录。路由为 history 模式，部署时需由静态服务器把未命中的路径回退到 index.html。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API 密钥，用于 AI 生成提示词功能 |
| `GITHUB_CLIENT_ID` | GitHub OAuth App 的 Client ID，用于 GitHub 登录 |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App 的 Client Secret，仅服务端使用 |
| `GITHUB_CALLBACK_URL` | 线上 GitHub OAuth 回调地址，默认 `https://mx2d.cn/prompt-note/`，需与线上 OAuth App 的 Authorization callback URL 一致 |
| `GITHUB_DEV_CLIENT_ID` | 本地开发用 GitHub OAuth App 的 Client ID（localhost 或内网 IP 请求时启用） |
| `GITHUB_DEV_CLIENT_SECRET` | 本地开发用 GitHub OAuth App 的 Client Secret |
| `GITHUB_DEV_CALLBACK_URL` | 本地/局域网开发回调地址，必须与 GitHub OAuth App 注册的回调地址完全一致（当前为 `http://<本机IP>:3030/`）；改后需重启 API 服务 |

GitHub 登录配置：GitHub OAuth App 的 Authorization callback URL 只能精确匹配一个地址，因此线上与本地各建一个应用（GitHub → Settings → Developer settings → OAuth Apps → New OAuth App）：
- 线上应用：Homepage URL 与 Authorization callback URL 均填 `https://mx2d.cn/prompt-note/`，Client ID / Client Secret 填入 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`。
- 本地应用：Homepage URL 与 Authorization callback URL 均填 `http://localhost:3030/`，Client ID / Client Secret 填入 `.env` 的 `GITHUB_DEV_CLIENT_ID` / `GITHUB_DEV_CLIENT_SECRET`。服务端会按请求来源自动切换，本地开发访问 `http://localhost:3030` 即使用本地应用。

> 注意：线上接口部署的是 `server/index.ts`。若线上 API 未包含 GitHub OAuth 路由（`/api/auth/github/url`、`/api/auth/github/exchange`），前台点击“使用 GitHub 登录”会返回 **404 Cannot GET /api/auth/github/url**，需要重新部署 API 服务后才会生效。

密钥只在服务端使用，请勿写入前端代码或提交到仓库。
