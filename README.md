# 酱油大叔 · Cloudflare 博客部署指南

这是一个静态博客，托管在 Cloudflare Pages 上，全免费。文章是 Markdown 文件，
通过网页写作后台（Sveltia CMS）发布，后台一保存，Cloudflare 自动重新构建上线。

## 目录说明

- `posts/` 文章（Markdown 文件，写作后台会自动往这里加）
- `assets/uploads/` 封面图和文章图片（写作后台上传的图片放这里）
- `admin/` 写作后台页面和配置
- `build.js` 构建脚本：把文章生成网页（零依赖，只需要 Node）
- `dist/` 构建产物（自动生成，不用管）

## 第一步：建 GitHub 仓库

1. 打开 https://github.com 注册/登录（没有账号先注册，免费）
2. 点右上角 + → New repository，仓库名填 `jiangyou-blog`，选 Public，创建
3. 把本文件夹里的全部文件上传到仓库（网页上点 uploading an existing file，
   把文件拖进去提交；也可以用 GitHub Desktop 一次性传完）

## 第二步：配置已填好

仓库里的 `admin/config.yml` 已经填好你的仓库：`repo: czw12599/jiangyou-blog`，
这一步不用再改，直接进行第三步。

## 第三步：Cloudflare Pages 部署

1. 打开 https://dash.cloudflare.com 登录（没有账号先注册，免费）
2. 左侧「Workers & Pages」→「Create」→「Pages」→「Connect to Git」
3. 选择 GitHub 里的 `jiangyou-blog` 仓库
4. 构建设置这样填：
   - Framework preset：None
   - Build command：`node build.js`
   - Build output directory：`dist`
5. 点「Save and Deploy」，等一两分钟，部署完成
6. 得到一个免费网址，形如 `jiangyou-blog.pages.dev`，打开就能看博客
7. 有自己的域名的话，在该 Pages 项目的「Custom domains」里添加即可

## 第四步：写文章

1. 打开 `https://你的网址/admin/`
2. 登录方式选 GitHub 令牌（Token）：
   - 在 GitHub 头像 → Settings → Developer settings → Personal access tokens
     → Fine-grained tokens → Generate new token
   - Repository access 选 `jiangyou-blog` 这一个仓库，
     Permissions 里 Contents 选 Read and write，生成并复制令牌
   - 回到后台登录页，把令牌粘进去（令牌只存你浏览器里，不要发给任何人）
3. 点「文章」→「新建」，填标题、选分类、传封面、写正文，点保存/发布
4. 等一两分钟，刷新博客首页，新文章就上线了

## 本地预览（可选）

电脑装了 Node 的话，在本文件夹里运行 `node build.js`，
然后打开 `dist/index.html` 就能预览效果。

