// 中文的「伪键」词条：以 @ 开头的键不是中文原文，需要在这里给出中文写法。
// 普通键（中文原文）不需要出现在这里。
const zh: Record<string, string> = {
  '@top.place': '{country}',
  '@top.topicCat': '{cat}类',
  '@top.topicLang': '{language}',
  '@rank.title': '{country}{category}YouTube 频道排行榜',
  '@channel.similar': '{country}{category}订阅数排名靠前的频道',
  '@summary.join': '',
  '@colon': '：'
};
export default zh;
