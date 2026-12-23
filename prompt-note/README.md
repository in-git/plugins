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
| `GITHUB_DEV_CLIENT_ID` | 本地开发用 GitHub OAuth App 的 Client ID（仅 localhost 请求时启用） |
| `GITHUB_DEV_CLIENT_SECRET` | 本地开发用 GitHub OAuth App 的 Client Secret |
| `GITHUB_DEV_CALLBACK_URL` | 本地开发回调地址，默认 `http://localhost:3030/` |

GitHub 登录配置：GitHub OAuth App 的 Authorization callback URL 只能精确匹配一个地址，因此线上与本地各建一个应用（GitHub → Settings → Developer settings → OAuth Apps → New OAuth App）：
- 线上应用：Homepage URL 与 Authorization callback URL 均填 `https://mx2d.cn/prompt-note/`，Client ID / Client Secret 填入 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`。
- 本地应用：Homepage URL 与 Authorization callback URL 均填 `http://localhost:3030/`，Client ID / Client Secret 填入 `.env` 的 `GITHUB_DEV_CLIENT_ID` / `GITHUB_DEV_CLIENT_SECRET`。服务端会按请求来源自动切换，本地开发访问 `http://localhost:3030` 即使用本地应用。

密钥只在服务端使用，请勿写入前端代码或提交到仓库。
