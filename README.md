# 西综研习台

306 西医综合的复习工作台：进度看板 · 学习转盘 · 成套讲义 · 作文批改。

- **介绍页**：<https://lulu3103.github.io/xizong-studio/>
- **网页版应用**：<https://lulu3103.github.io/xizong-studio/app/>

## 目录结构

```
仓库根/
├── index.html                 ← 产品介绍页（访问根路径先看到它）
├── 404.html                   ← 找不到页面时的兜底页
├── .nojekyll                  ← 必须保留，关闭 GitHub Pages 的 Jekyll 处理
└── app/                       ← 网页版应用本体
    ├── index.html             ← 应用入口
    ├── manifest.webmanifest   ← 添加到主屏幕清单
    ├── sw.js                  ← 离线缓存
    └── assets/
        ├── css/
        ├── data/
        ├── icons/
        └── js/
```

介绍页在根路径、应用在 `app/`，两者**同源**，所以 Service Worker 离线缓存、
`localStorage` 本地数据、PWA「添加到主屏幕」都正常工作。

## 本地预览

```bash
# 在仓库根目录
python -m http.server 8899
# 打开 http://127.0.0.1:8899/
```

直接双击 `index.html` 也能看介绍页，但 Service Worker 在 `file://` 下不生效。

## 部署

仓库 `Settings → Pages`：

- Source 选 **Deploy from a branch**
- Branch 选 **main**，目录选 **/ (root)**
- `Save`，等 1–2 分钟

`.nojekyll` 是隐藏文件，用命令行 `git add .` 能带上；网页拖拽上传可能漏掉，
漏了就在仓库里 `Add file → Create new file`，文件名填 `.nojekyll`，内容留空。

## 更新网页版

改了 `xizong-studio` 源码后，把这四个东西覆盖到 `app/`：

```
xizong-studio/index.html
xizong-studio/sw.js
xizong-studio/manifest.webmanifest
xizong-studio/assets/
```

注意：如果改了 `app/assets` 下任何文件，记得把 `app/sw.js` 顶部的
`const VERSION = 'xz-studio-v13';` 版本号 +1，否则老用户会一直吃旧缓存。

## 说明

- 安卓安装包（APK）托管在 Supabase Storage，与本仓库无关，链接照常可用。
- 讲义 PDF 默认从 `https://lulu3103.github.io/306-mini-book/` 加载，跨域资源，不占本仓库体积。
- 应用数据默认只存浏览器本机，无需注册，无后端。
