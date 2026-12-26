import { english } from '../i18n';
// Only ship readings used by showroom names, including special edition liveries.
const readings: Record<string, string> = {
  致: 'zhi', 罗: 'luo', 密: 'mi', 欧: 'ou', 假: 'jia',
  宫: 'gong', 旗: 'qi', 亚: 'ya', 甲: 'jia', 虫: 'chong',
  京: 'jing', 商: 'shang',
  美: 'mei', 嘉: 'jia', 欣: 'xin', 铁: 'tie', 众: 'zhong', 野: 'ye',
  安: 'an', 全: 'quan', 新: 'xin',
  锐: 'rui', 宽: 'kuan', 体: 'ti', 灯: 'deng', 层: 'ceng', 尾: 'wei',
  鸥: 'ou', 门: 'men', 柯: 'ke', 塞: 'sai', 帕: 'pa', 自: 'zi',
  阿: 'a', 奥: 'ao', 巴: 'ba', 白: 'bai', 版: 'ban', 薄: 'bo', 宝: 'bao', 保: 'bao',
  豹: 'bao', 暴: 'bao', 奔: 'ben', 本: 'ben', 笔: 'bi', 变: 'bian', 标: 'biao', 宾: 'bin',
  槟: 'bin', 冰: 'bing', 博: 'bo', 布: 'bu', 彩: 'cai', 产: 'chan', 长: 'chang', 巢: 'chao',
  车: 'che', 城: 'cheng', 橙: 'cheng', 驰: 'chi', 齿: 'chi', 赤: 'chi', 初: 'chu', 触: 'chu',
  簇: 'cu', 翠: 'cui', 达: 'da', 大: 'da', 带: 'dai', 道: 'dao', 得: 'de', 德: 'de', 地: 'di',
  迪: 'di', 底: 'di', 蒂: 'di', 典: 'dian', 电: 'dian', 靛: 'dian', 丁: 'ding', 斗: 'dou',
  顿: 'dun', 尔: 'er', 法: 'fa', 方: 'fang', 菲: 'fei', 翡: 'fei', 粉: 'fen', 丰: 'feng',
  蜂: 'feng', 佛: 'fo', 福: 'fu', 复: 'fu', 概: 'gai', 柑: 'gan', 橄: 'gan', 歌: 'ge',
  格: 'ge', 根: 'gen', 公: 'gong', 狗: 'gou', 古: 'gu', 毂: 'gu', 瓜: 'gua', 光: 'guang',
  瑰: 'gui', 海: 'hai', 号: 'hao', 荷: 'he', 黑: 'hei', 红: 'hong', 虎: 'hu', 花: 'hua',
  环: 'huan', 黄: 'huang', 灰: 'hui', 火: 'huo', 基: 'ji', 吉: 'ji', 极: 'ji', 技: 'ji',
  加: 'jia', 渐: 'jian', 箭: 'jian', 街: 'jie', 捷: 'jie', 金: 'jin', 经: 'jing', 竞: 'jing',
  橘: 'ju', 卡: 'ka', 凯: 'kai', 壳: 'ke', 克: 'ke', 恐: 'kong', 口: 'kou', 酷: 'ku',
  拉: 'la', 兰: 'lan', 蓝: 'lan', 榄: 'lan', 浪: 'lang', 雷: 'lei', 里: 'li', 理: 'li',
  力: 'li', 利: 'li', 烈: 'lie', 林: 'lin', 铃: 'ling', 菱: 'ling', 龙: 'long', 鲁: 'lu',
  路: 'lu', 绿: 'lv', 伦: 'lun', 轮: 'lun', 马: 'ma', 玛: 'ma', 迈: 'mai', 猫: 'mao',
  玫: 'mei', 梅: 'mei', 迷: 'mi', 米: 'mi', 摩: 'mo', 墨: 'mo', 姆: 'mu', 木: 'mu',
  牧: 'mu', 娜: 'na', 耐: 'nai', 尼: 'ni', 年: 'nian', 念: 'nian', 牛: 'niu', 诺: 'nuo',
  讴: 'ou', 牌: 'pai', 鹏: 'peng', 奇: 'qi', 汽: 'qi', 青: 'qing', 人: 'ren', 日: 'ri',
  萨: 'sa', 赛: 'sai', 三: 'san', 色: 'se', 森: 'sen', 莎: 'sha', 鲨: 'sha', 闪: 'shan',
  身: 'shen', 深: 'shen', 石: 'shi', 时: 'shi', 矢: 'shi', 士: 'shi', 兽: 'shou', 双: 'shuang',
  斯: 'si', 素: 'su', 速: 'su', 塔: 'ta', 碳: 'tan', 桃: 'tao', 特: 'te', 田: 'tian', 条: 'tiao',
  头: 'tou', 图: 'tu', 威: 'wei', 维: 'wei', 卫: 'wei', 文: 'wen', 纹: 'wen', 雾: 'wu',
  喜: 'xi', 夏: 'xia', 线: 'xian', 香: 'xiang', 想: 'xiang', 像: 'xiang', 小: 'xiao', 星: 'xing', 型: 'xing',
  熊: 'xiong', 雪: 'xue', 焰: 'yan', 一: 'yi', 翼: 'yi', 音: 'yin', 银: 'yin', 英: 'ying',
  樱: 'ying', 荧: 'ying', 原: 'yuan', 月: 'yue', 泽: 'ze', 战: 'zhan', 折: 'zhe', 周: 'zhou',
  昼: 'zhou', 紫: 'zi', 字: 'zi', 棕: 'zong',
};

function normalize(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/u\u0308/g, 'v').replace(/[\p{M}\p{P}]/gu, '');
}

export function showroomSearchKeys(name: string) {
  const label = normalize(name);
  const syllables = Array.from(label, char => readings[char] ?? char);
  const forms = [label, syllables.join(''), syllables.map(s => s[0]).join('')];
  const translated = normalize(english(name));
  if (translated !== label) forms.push(translated);
  return {
    compact: forms.map(form => form.replace(/\s/g, '')),
    words: forms.flatMap(form => form.split(/\s+/)),
  };
}

export function showroomFilter(query: string) {
  const terms = normalize(query).trim().split(/\s+/);
  // Short initials like AD (奥迪) should not match the end of NOMAD.
  const initials = terms.length === 1 && /^[a-z]{2}$/.test(terms[0]);
  return (keys: ReturnType<typeof showroomSearchKeys>) => initials
    ? keys.words.some(word => word.startsWith(terms[0]))
    : terms.every(term => keys.compact.some(key => key.includes(term)));
}
