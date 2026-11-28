# 文龙主页

简洁高效的 Edge 新标签页扩展，支持桌面文件夹、收藏夹浏览与壁纸切换。

## 本地开发

1. 安装依赖：`npm install`
2. 启动开发服务：`npm run dev`

## 目录结构

- `assets/`：壁纸等未打包资源
- `src/`：React + TypeScript 源码，扩展清单位于 `src/manifest.json`
- `scripts/build.mjs`：构建脚本，先执行 Vite 构建，再复制扩展清单到 `dist/`
- `scripts/pack.mjs`：打包脚本，生成固定名称的 ZIP 与解压目录
- `scripts/sync-to-edge.mjs`：把 `dist/` 同步到已安装的 Edge 解包扩展目录
- `scripts/bump-version.mjs`：打包前递增 `package.json` 与 `src/manifest.json` 版本号
- `dist/`：构建产物，可用于「加载解压缩的扩展」
- `releases/`：固定名称的发布产物

## 构建 Edge 扩展

1. 执行 `npm run build`
2. 打开 Edge，进入 `edge://extensions/`
3. 开启「开发人员模式」，点击「加载解压缩的扩展」
4. 选择项目根目录下的 `dist` 文件夹

## 打包发布

执行 `npm run pack`，会自动递增版本号并生成：

- `releases/wenlong-home-page.zip`
- `releases/wenlong-home-page/`

`dist/manifest.json` 使用 `chrome_url_overrides.newtab` 将新标签页替换为文龙主页，同时注册工具栏按钮：点击插件图标会聚焦已打开的主页，没有则新建一个标签页打开主页。所有资源均为相对路径，便于直接加载或打包。
