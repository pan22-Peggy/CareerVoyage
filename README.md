# CareerVoyage

CareerVoyage 是一个职业规划反思工具。访客可以参考演示内容，也可以在空白工作区记录自己的方向、经历和日记。

## 发布到 GitHub Pages

1. 解压 ZIP。把 `CareerVoyage` 文件夹**里面的内容**上传到 GitHub 仓库根目录，使 `index.html` 位于最外层。
2. 打开仓库的 **Settings → Pages**，选择 **Deploy from a branch**，再选择默认分支和 **/ (root)**，保存。
3. 部署成功后，在同一页面复制网站链接分享。静态页面无需安装依赖或执行构建。

[GitHub Pages 发布说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

本地预览可打开 `index.html`，也可以在源码目录运行 `python3 -m http.server 8765` 并访问 [本地站点](http://localhost:8765/)。

## 使用

- **Prompts** 按分类查找提示词，点击后在输入框内继续修改。**My History** 会记录使用过的提示词。
- **Guide** 可向下滚动，选择专业和岗位、填写优先级与多选项问题，再把答案整理成聊天草稿。
- **Direction** 在 **Edit direction** 中切换探索中或目标明确。点击卡片编辑内容。
- **Journey** 支持四种日历视图。点击日期查看当天，点击时间格创建事件，点击事件查看或编辑。天视图右侧可以直接编辑进展、下一步和笔记。
- **Portrait** 的三块资料均可点击编辑。**Settings** 中可以改名字、切换工作区、配置 AI。
- 输入框的 **+** 可附加文本文件或将草稿记入 Journey。也可以输入 `Add a note: …` 后提交，在弹窗里确认保存地点和内容。
- 点击 **CareerVoyage** 打开简短介绍，可用 **Start blank** 或 **View examples** 切换。两个工作区的记录独立保存在当前浏览器。

英文界面沿用参考图的文案。标题使用 IM FELL Great Primer。正文样式声明 Lao Sans Pro，其字体文件缺少英文字形，英文由浏览器的默认无衬线字体补字。两份字体授权位于 `assets/`。

## 可选 AI 接入

GitHub Pages 上未配置服务时，聊天根据输入和当前页面提供内置反思问题。日期、日记、对话和个人资料通过浏览器本地存储保存。

`ai/` 是一个可选的 Cloudflare Worker 示例，调用 [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)。进入该目录，用 Wrangler 为 Worker 设置 `OPENAI_API_KEY`、`OPENAI_MODEL`、`REFLECTION_ACCESS_CODE` 和 `SITE_ORIGIN`。可逐项运行 `npx wrangler secret put 变量名`。模型填写你账户可用且支持 Responses API 的 ID。站点来源只含协议和主机，例如 `https://your-name.github.io`。运行 `npx wrangler deploy` 后，在 **Portrait → Settings** 填写 Worker 的 `/reflect` 地址和访问码。

配置后，发送一条消息会把本次对话与相关页面内容发送到所配置的服务。OpenAI API 密钥保存在 Worker 中。访问码用于受邀体验，公开站点的访客仍可直接使用内置反思。前端也可连接已有服务，发送的请求为 `POST { messages, context }`，预期 JSON 响应为 `{ "reply": "…" }`。
