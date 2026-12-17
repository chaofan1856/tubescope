// 由对应页面/组件的文案翻译而来
// 首页、首页榜单、页脚、广告位、数据分布、会员方案、404
const dict: Record<string, string> = {
  // 通用
  '暂无数据': 'No data yet',
  '数据积累中': 'Collecting data',
  '广告': 'Ad',
  '广告位招商中，按周售卖': 'Ad slot available · sold weekly',
  '收录频道': 'Channels indexed',
  '{n} 个': '{n} channels',
  '{n} 个频道': '{n} channels',
  '提交收录': 'Submit a channel',
  '认领频道': 'Claim channel',
  '广告投放': 'Advertising',
  '会员方案': 'Pricing plans',
  '分类': 'Categories',

  // 首页 hero
  '{week}数据已更新 · {date}': '{week} data updated · {date}',
  '{week}数据待首次采集': '{week} · awaiting first data collection',
  '全球 YouTube 博主': 'Global YouTube creator',
  '排名与增长，每周一更新': 'rankings & growth, updated every Monday',
  '按国家、分类、订阅层级查询订阅 5 万以上的频道，追踪每周订阅与播放变化。': 'Explore channels with 50K+ subscribers by country, category and subscriber tier, and track weekly changes in subscribers and views.',
  '热门': 'Trending',
  '游戏': 'Gaming',
  '儿歌': 'Kids songs',
  '科技测评': 'Tech reviews',
  '订阅总榜 · 前 3': 'Top subscribers · Top 3',
  '专题 · {name}': 'Topic · {name}',
  '专题 · {n}': 'Topic · {n}',
  '查看 AI 博主榜': 'View AI creator rankings',
  '查看中文博主榜': 'View Chinese-language rankings',

  // 首页统计
  '百万订阅频道': 'Channels with 1M+ subs',
  '订阅 ≥5 万': '≥50K subscribers',
  '订阅 ≥100 万': '≥1M subscribers',
  '覆盖国家/地区': 'Countries/regions',
  '另含"未知国家"': 'Plus "Unknown country"',
  '一级 / 二级': 'Top-level / sub',

  // 首页广告位
  '首页推荐位 {n}': 'Homepage featured slot {n}',
  '在这里推广你的频道': 'Promote your channel here',
  '首页推荐位 · 按周售卖': 'Homepage featured slot · sold weekly',

  // 首页榜单（HomeTabs）
  '本周榜单': "This week's rankings",
  '{week} · 与上周快照对比': '{week} · compared with last week',
  '订阅总榜': 'Top subscribers',
  '周增长榜': 'Weekly growth',
  '新晋百万': 'New 1M',
  '播放总榜': 'Top views',
  '还没有数据，请在后台录入或运行采集': 'No data yet — add channels in the admin or run data collection',
  '需要两周以上的快照，第二次周更后生成': 'Needs at least two weekly snapshots; available after the second weekly update',
  '列表最多展示前 1,000 条': 'Lists show up to the top 1,000',
  '查看完整排行榜': 'View full rankings',

  // 首页分类 / 国家
  '按分类探索': 'Explore by category',
  '数字为该分类收录频道数': 'Numbers show channels indexed in each category',
  '按国家/地区探索': 'Explore by country/region',
  '全部国家': 'All countries',

  // 首页流程
  '每周一采集': 'Collected every Monday',
  '用 YouTube Data API 拉取全部收录频道的订阅、播放、视频数，免费配额内完成': 'Subscribers, views and video counts for every indexed channel are pulled via the YouTube Data API, within the free quota',
  '计算增长': 'Growth calculated',
  '与上周快照对比，得出周增长、4 周增长和排名；新跨过 5 万的频道自动入库': "Compared with last week's snapshot to get weekly growth, 4-week growth and rank; channels newly crossing 50K are added automatically",
  '发布榜单': 'Rankings published',
  '按国家、分类、订阅层级生成榜单，列表最多展示前 1,000 条，会员可导出': 'Rankings by country, category and subscriber tier; lists show up to the top 1,000, and members can export',

  // 首页 CTA
  '你的频道还没被收录？': 'Is your channel not listed yet?',
  '订阅 5 万以上的频道提交后，下次周更自动收录；博主认领后可修改国家和分类。': 'Channels with 50K+ subscribers are listed automatically in the next weekly update after submission. Once claimed, creators can edit their country and category.',
  '认领我的频道': 'Claim my channel',

  // 搜索框
  '搜索频道': 'Search channels',
  '搜索频道名、@handle 或粘贴频道链接': 'Search by channel name, @handle, or paste a channel URL',

  // 页脚
  '收录订阅 5 万以上的 YouTube 频道，每周一更新排名与增长数据。': 'Tracking YouTube channels with 50K+ subscribers. Rankings and growth updated every Monday.',
  '产品': 'Product',
  '账户': 'Account',
  '登录 / 注册': 'Log in / Sign up',
  '合作': 'Partners',
  '数据来自 YouTube Data API 公开统计；订阅数为 3 位有效数字的公开值': 'Data from public YouTube Data API statistics; subscriber counts are public values rounded to 3 significant figures',

  // 404
  '页面不存在，或者这个频道已经下榜': 'Page not found, or this channel is no longer listed',
  '去排行榜': 'Go to rankings',

  // 数据分布
  '当前收录 {n} 个频道（订阅 ≥5 万）；点击任一行查看对应榜单': '{n} channels indexed (≥50K subscribers). Click any row to see its ranking.',
  '已识别国家': 'Country identified',
  '隐藏订阅数': 'Hidden subscriber count',
  '按订阅层级': 'By subscriber tier',
  '越往头部数量越少，呈长尾分布': 'Fewer channels toward the top — a long-tail distribution',
  '100万–1000万': '1M–10M',
  '1000万–1亿': '10M–100M',
  '1亿以上': '100M+',
  '按国家/地区（前 20）': 'By country/region (top 20)',
  '频道国家取自频道自填信息，约四分之一未填写，归入': "Country comes from each channel's own profile; about a quarter leave it blank and are grouped under ",
  '「未知国家」': '"Unknown country"',
  '按分类': 'By category',
  '一级分类，含其二级分类': 'Top-level categories, including their subcategories',

  // 会员方案
  '榜单永久免费浏览；会员解锁导出、完整历史和无广告。价格待定，开放前会邮件通知注册用户。': 'Rankings are free to browse, forever. Membership unlocks export, full history and an ad-free experience. Pricing TBD — registered users will be emailed before launch.',
  '免费': 'Free',
  '专业版': 'Pro',
  '团队版': 'Team',
  '价格待定': 'Price TBD',
  '推荐': 'Recommended',
  '浏览全部榜单': 'Browse all rankings',
  '适合运营与研究': 'For marketers and researchers',
  '适合机构与品牌方': 'For agencies and brands',
  '全部排行榜与筛选': 'All rankings and filters',
  '频道详情与 12 周走势': 'Channel details and 12-week trends',
  '收藏 20 个频道': 'Save up to 20 channels',
  '每周邮件周报': 'Weekly email report',
  '导出 CSV（每次最多 1,000 条）': 'CSV export (up to 1,000 rows each)',
  '完整历史走势': 'Full history',
  '收藏不限量、保存筛选条件': 'Unlimited saved channels and saved filters',
  '订阅增长提醒': 'Subscriber growth alerts',
  '无广告浏览': 'Ad-free browsing',
  '专业版全部功能': 'Everything in Pro',
  '多成员共享收藏': 'Shared saved channels for multiple members',
  'API 访问': 'API access',
  '数据定制与发票': 'Custom data and invoicing',
  '即将开放': 'Coming soon',
  '联系我们': 'Contact us',
  'TubeScope 团队版咨询': 'TubeScope Team plan inquiry',
  '共 6 个广告位，按周售卖，价格待定。榜单列表内不插入广告，排名不受广告影响。': '6 ad slots, sold weekly, pricing TBD. No ads are placed inside ranking lists, and ads never affect rankings.',
  '首页推荐位': 'Homepage featured slot',
  '首页首屏下方 2 个卡片位': '2 card slots below the homepage hero',
  '排行榜通栏': 'Rankings banner',
  '排行榜筛选区下方，1200×90': 'Below the rankings filters, 1200×90',
  '详情页侧栏': 'Channel page sidebar',
  '所有频道详情页右侧，300×250': 'Right side of every channel page, 300×250',
  'AI 专题赞助': 'AI topic sponsorship',
  'AI 博主榜顶部通栏': 'Banner atop the AI creator rankings',
  '周报邮件赞助': 'Weekly email sponsorship',
  '每周周报邮件底部': 'Bottom of the weekly report email',
  '按周': 'Weekly',
  '按期': 'Per issue',
  '中文博主专题赞助': 'Chinese-language topic sponsorship',
  '中文博主榜顶部通栏': 'Banner at the top of the Chinese-language ranking',
};
export default dict;
