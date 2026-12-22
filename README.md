# TubeScope · YouTube 博主排行榜

收录订阅 ≥5 万的 YouTube 频道，按国家、分类、订阅层级排名，每日更新。

- 前台：Next.js 14（App Router）+ [Ant Design 5](https://ant.design/index-cn)
- 数据库：PostgreSQL（Prisma ORM）
- 邮件：[Resend](https://resend.com)（后台可配置）
- 采集：YouTube Data API v3，独立采集容器每天定时运行，自动发现新频道
- 部署：代码放 GitHub；可用 Docker 部署到任意服务器，或部署到支持 Node.js 的平台

> 这个版本的代码还没有在本机运行过（当前机器没有 Node.js 和 PostgreSQL）。第一次运行时如有报错，把报错发给我修。

## 功能

**前台**
- 首页：本周榜单（订阅总榜 / 周增长榜 / 新晋百万 / 播放总榜）、分类和国家入口、广告位
- 排行榜：顶部筛选（国家多选、分类、订阅区间、周增长率、近 4 周发布数、语言等），5 种排序；列表首屏 100 条，滚动时每次再加载 100 条，一次最多 1,000 条（`/api/rank/rows`）
- 频道详情：订阅/播放每周走势、全球/国家/分类排名、同类频道
- AI 博主专题、数据分布、搜索（支持粘贴频道链接）
- 注册（邮箱验证码）/ 登录、收藏、保存筛选条件、提交收录 / 认领 / 纠错、个人中心邮件偏好
- 全部功能免费（导出 CSV、收藏只需登录）；广告投放页 `/advertise`（`/pricing` 永久跳转过去）
- 广告位：导航下方全站通栏、首页推荐位、排行榜与榜单页通栏、频道详情页通栏 / 侧栏 / 底部通栏、专题榜赞助（列表内不插广告）

**管理后台** `/admin`（仅管理员）
- 概览与访问统计：今日 PV/UV、7/30/90 天趋势、热门页面、来源、站内搜索词
- 频道管理：增删改、隐藏/下榜、**锁定字段**（周更不覆盖手工修改）、CSV 批量导入（先校验再导入）、修改记录
- 收录审核：收录 / 认领 / 纠错，通过后自动建档或修改并锁定字段，邮件通知提交人
- 分类与国家维护
- 采集任务：查看历史、手动触发采集、发送周报
- 邮件 · Resend：API Key（加密存储）、发件人、回复地址、Webhook 密钥、域名 DNS 记录查看、模板编辑、测试发送、发送日志
- SEO：站点名称与地址、默认描述、分享图、Google/Bing 验证码、robots 禁止路径、sitemap 开关、结构化数据、各页面标题/描述模板（支持变量）

## 本地运行

### 方式一：Docker（推荐，只需要安装 Docker Desktop）

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec app npx tsx prisma/seed.ts
```

打开 http://localhost:3000 ，后台 http://localhost:3000/admin ，管理员账号见 `.env` 里的 `ADMIN_EMAIL` / `ADMIN_PASSWORD`。

### 方式二：Node.js + PostgreSQL

需要 Node.js 20+ 和 PostgreSQL 14+。

```bash
npm install
cp .env.example .env        # 修改 DATABASE_URL 指向你的数据库
npm run db:migrate          # 按 prisma/migrations 建表
npm run db:seed             # 写入分类、国家、模板、管理员和样例频道
npm run dev
```

### 样例数据说明

`db:seed` 写入 18 个头部频道（订阅数、总播放来自 vidIQ 2026-12-13 公开榜单）和 5 个 AI 博主（只有名称，统计待采集）。没有公开数据的字段为空，不编造。
样例频道没有 YouTube 频道 ID，配置 `YOUTUBE_API_KEY` 后运行一次采集会按 handle 自动补齐。周增长需要积累 7 天数据，走势图需要两周以上的快照。

## 中英文

前台支持中文 / English，页头右上角切换（手机在顶部 EN/中 按钮）。语言保存在 `ts_lang` cookie；首次访问按浏览器语言，非中文默认英文；链接加 `?hl=en` / `?hl=zh` 可直接指定（不用 `lang`，它是排行榜的「频道语言」筛选）（会写入 cookie，sitemap 中也列出了英文入口，页面带 hreflang）。

- 文案词典：`src/lib/i18n/en/*.ts`，以中文原文为键；没有翻译的文案回退中文
- 服务端组件用 `getT()`（`@/lib/i18n/server`），客户端组件用 `useT()`（`@/components/LangProvider`）
- 国家名英文按 ISO 代码自动换算；分类英文名在后台「分类与国家」里填写
- 管理后台、邮件模板、接口报错信息保持中文；英文页面的 SEO 标题使用内置英文模板

## 中文博主专题

与 AI 博主专题并列（`/chinese`，页面顶部可在两个专题间切换），按中国大陆、台湾、香港、马来西亚、新加坡、其他地区细分。

- 后台频道编辑里打开「中文博主」开关即可加入；CSV 导入支持 `isChinese` 列；排行榜筛选有「仅看中文博主」
- 每次采集时，国家为中国大陆 / 港澳台的频道自动标为中文博主（只会打开，不会自动取消；在「锁定字段」勾选「中文标注」后采集不再改动）
- 认领人可通过纠错直接修改该标注

## 移动端（H5）

前台与后台都适配手机：顶部菜单抽屉 + 底部标签栏，排行榜在手机上显示为卡片列表，筛选条件放进底部弹出层；后台侧边栏在窄屏收起为抽屉菜单，表格可横向滑动。

## 安全与上线检查

- `SESSION_SECRET`：生产环境必须是 32 位以上随机字符串（`openssl rand -hex 32`），使用示例值时登录功能会拒绝工作
- `ENCRYPTION_KEY`（可选）：后台保存的 Resend 密钥的加密密钥，不填则沿用 `SESSION_SECRET`；设置后不要随意更换
- `POSTGRES_PASSWORD`：docker compose 中数据库密码；数据库端口只绑定 `127.0.0.1`，端口号用 `DB_HOST_PORT` 修改（本机已有 PostgreSQL 时改成 5433）
- 登录、验证码、提交、频道识别接口有限流（进程内存实现，单实例部署适用；多实例请改为 Redis）
- 验证码输错 5 次作废；退出登录会使该账号所有设备上的登录失效；降级或删除的管理员立即失去权限
- 周报邮件带一键退订链接与 `List-Unsubscribe` 头，按约每秒 1.6 封节流发送

## 数据库迁移

表结构由 `prisma/migrations` 管理，应用容器启动时自动执行 `prisma migrate deploy`；采集任务不修改表结构。

- 修改 `prisma/schema.prisma` 后，在开发环境执行 `npm run db:migrate:dev -- --name 说明` 生成迁移并提交
- **之前用 `db push` 建过表的数据库**，先执行一次 `npx prisma migrate resolve --applied 20261217000000_init`，再补上新增字段（或备份数据后重建）

## 数据采集

1. 在 [Google Cloud Console](https://console.cloud.google.com/) 启用 YouTube Data API v3，创建 API Key，填到 `.env` 的 `YOUTUBE_API_KEY`
2. `docker compose up -d` 会启动独立的 `worker` 容器，每天太平洋时间 1 点（北京时间 16～17 点，YouTube 配额刚重置）自动采集；改了 `.env` 后执行 `docker compose up -d worker`
3. 也可以手动运行：后台「采集任务」→「立即采集」，或 `npm run collect`

每天的任务：

- **刷新**：每 50 个频道 1 单位配额。约 45 万个以内每天全部刷新；超过时 100 万订阅以上的每天刷新，其余按最久没更新的顺序轮流
- **发现新频道**：各地区热门视频榜（YouTube 目前主要给出音乐、电影、游戏类）+ 每天 95 次搜索（18 种语言 × 14 个主题轮换）。满 5 万订阅直接收录并自动分类，2 万～5 万进观察池，每 7 天复查
- **断点续跑**：中断、重启或配额用完后，接着没处理完的频道继续，不重复消耗配额
- **失败**：每 30 分钟重试，一天最多 6 次；第一次失败时邮件通知所有管理员（需配置 Resend）
- **周报**：周一采集完成后自动发送；周一没采集成功时周二、周三补发，中断后接着发
- **快照**：每日快照（`ChannelDaily`）保留 90 天，周快照（`ChannelSnapshot`）长期保留。周增长 = 今天 − 7 天前；隔几天才轮到一次的频道用 7～10 天前最近的一条

可选环境变量：`COLLECT_HOUR`（太平洋时间几点后开始，默认 1）、`YOUTUBE_DAILY_QUOTA`（默认 10000，提额后改大）、`COLLECT_DISCOVER=0`（关闭自动发现）、`COLLECT_KEEP_DAYS`（每日快照保留天数，默认 90，最少 35）。

> 上线前请核对 [YouTube 开发者政策](https://developers.google.com/youtube/terms/developer-policies) III.E.4 对统计数据保存时长和衍生指标的要求，并按需调整。

采集规则：订阅跌破 5 万转入观察池，回到 5 万重新上榜；API 不再返回的频道标记为已下榜；后台锁定的字段不会被覆盖。

## 部署到 GitHub

```bash
git init
git add .
git commit -m "TubeScope 初始版本"
git remote add origin git@github.com:<你的账号>/tubescope.git
git push -u origin main
```

在仓库 Settings → Secrets and variables → Actions 添加：

| Secret | 说明 |
| --- | --- |
| `DATABASE_URL` | 生产数据库连接串（需要能从 GitHub Actions 访问） |
| `YOUTUBE_API_KEY` | YouTube Data API 密钥 |
| `SESSION_SECRET` | 与网站服务器相同，用于解密后台保存的 Resend 配置 |
| `SITE_URL` | 网站正式地址 |

- `.github/workflows/ci.yml`：每次推送检查类型并构建
- `.github/workflows/collect.yml`：备用，只能在 Actions 页面手动运行（定时采集由 worker 容器负责）

首次 `npm install` 后请把生成的 `package-lock.json` 一起提交。

## Resend 需要准备的信息

1. Resend 账号和 API Key（Full access 可以在后台看到域名验证状态）
2. 一个你能修改 DNS 的域名，建议用子域名（如 `mail.example.com`），按 Resend 提示添加 SPF、DKIM 记录
3. 发件邮箱（属于已验证域名，如 `noreply@mail.example.com`）和发件人名称
4. 回复地址（可选）
5. Webhook Signing Secret（可选）：Resend → Webhooks 添加 `https://你的域名/api/webhooks/resend`

都在后台「邮件 · Resend」里填写。没配置时，验证码等邮件会打印在服务器控制台，方便本地调试。

## 目录

```
prisma/schema.prisma     数据模型
prisma/seed.ts           初始化数据
scripts/                 采集、周报脚本
src/app/(site)/          前台页面
src/app/admin/           管理后台
src/app/api/             接口
src/components/          组件（admin/ 为后台组件）
src/lib/                 数据库、鉴权、排行查询、采集、邮件、SEO、统计
```

## 榜单与频道工具

- **榜单大全** `/top`：精选榜单、分类卡片、国家/语言目录（搜索、按大洲筛选、点表头排序）、国家 × 分类矩阵
- **名次变化**：采集完成后由 `src/lib/ranks.ts` 计算全球、国家、一级分类名次，以及与 7 天前相比的变化。只在按订阅数排序、且范围是全部/单个国家/单个一级分类的列表中显示
- **频道对比** `/compare?ids=a,b,c`：最多 4 个，带参数的页面不让搜索引擎收录
- **名次徽章** `/api/badge/<频道 id>?by=category|country|global&hl=en`：SVG 图片，缓存 6 小时
- **数据说明** `/methodology`

## 长尾榜单页（/top）

为搜索引擎准备的固定地址榜单页，内容全部来自数据库实时聚合：

- `/top`：榜单大全（按国家、分类、语言、国家 × 分类）
- `/top/country/jp`、`/top/category/gaming`、`/top/country/jp/gaming`、`/top/language/ja`

每页包含根据数据生成的摘要、订阅 Top 100、本周增长榜、相关榜单内链、常见问题，以及 BreadcrumbList / ItemList / FAQPage 结构化数据。
频道数少于 `TOP_INDEX_MIN`（`src/lib/top.ts`，默认 10）的页面设为 `noindex`，也不写入 sitemap；达到门槛后自动进入 sitemap（中英文各一条）。
SEO 标题模板在后台「SEO 设置」中的「长尾榜单页」「榜单大全」两项可改。

### 广告管理（后台 → 广告管理）

- 10 个固定广告位：导航下方通栏、首页推荐位 1/2、排行榜 / AI / 中文博主 / 榜单页通栏、频道详情页顶部 / 侧栏 / 底部。目录在 `src/lib/adSlots.ts`。
- 每条广告可设：广告主、标题、副标题、按钮文字、跳转链接、电脑端图片、手机端图片（可选）、投放起止时间（结束可空）、展示语言、轮播权重、启用开关、备注。
- 上传图片时展示图片广告；不上传则展示文字广告。没有在投广告的广告位显示「招商中」占位，链接到 `/advertise`。
- 图片存数据库（`AdImage` 表，单张 ≤ 1.5MB，只接受 PNG/JPG/WebP/GIF）；一天前上传但未被使用的图片会自动清理。
- 统计：广告进入可视区域一半时由浏览器上报曝光；点击经 `/api/ad/click/{id}` 计数后跳转（同一 IP 30 秒内只计一次），链接带 `rel="sponsored nofollow"`。
- 在投广告在进程内存中缓存 60 秒，后台保存后立即刷新。

### 反爬与缓存

**反爬**（`src/lib/guard.ts`，在 middleware 里执行）
- 空 User-Agent、curl、python-requests、Scrapy、无头浏览器等抓取程序直接返回 403；Google、Bing、百度等搜索引擎正常访问。
- 按 IP 限流：页面 10 秒 60 次、5 分钟 600 次；接口 10 秒 100 次、5 分钟 1200 次；登录用户和搜索引擎 ×3。超限返回 429，窗口过去自动恢复。
- 封禁只针对明显的程序：被限流后仍不停手（达到额度 3 倍）30 分钟内 3 次，封 15 分钟；访问页脚隐藏的蜜罐链接封 30 分钟。封禁按「IP + User-Agent」，不影响同一 IP 下的其他人；登录用户不封禁。
- 取不到真实访客 IP（内网地址）时额度 ×20 且不封禁，避免代理配错时把所有人一起挡住；此时反爬基本失效，请按下面的部署要求配置。
- 列表滚动加载接口只接受本站页面发起的请求；导出需要登录并限流。
- **部署要求**：网站前面要有一层反向代理（Nginx / Caddy），并追加 `X-Forwarded-For`（Nginx：`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`）。代理层数用 `TRUSTED_PROXY_HOPS` 配置，Cloudflare 可用 `CLIENT_IP_HEADER=cf-connecting-ip`。没有代理直接对外时，IP 可被伪造，限流会失效。

**缓存**（`src/lib/cache.ts`）
- 公开页面的数据库查询结果缓存在内存里 10 分钟，同一查询并发时只查一次库。
- 后台任何修改（会写操作日志）立即清空缓存；每 30 秒检查一次数据版本（最新操作日志 + 最近采集完成时间），采集脚本在别的进程跑完也会自动刷新。
- 登录状态缓存 30 秒，退出登录、修改资料时立即失效。
- 访问统计和搜索记录先放内存，每 5 秒批量写库。
- 限流和缓存都在单个进程内存里；多实例部署需要换成 Redis 等共享存储。
