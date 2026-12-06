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
