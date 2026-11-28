# 文龙主页

简洁高效的 Edge 新标签页扩展，支持桌面文件夹、收藏夹浏览与壁纸切换。

## 本地开发

1. 安装依赖：`npm install`
2. 启动开发服务：`npm run dev`

## 构建 Edge 扩展

1. 执行 `npm run build`
2. 打开 Edge，进入 `edge://extensions/`
3. 开启「开发人员模式」，点击「加载解压缩的扩展」
4. 选择项目根目录下的 `dist` 文件夹

`dist/manifest.json` 使用 `chrome_url_overrides.newtab` 将新标签页替换为文龙主页。所有资源均为相对路径，便于直接加载或打包。
