// 国家 → 大洲，榜单大全按地区筛选用。只列有可能出现的国家/地区代码，未列出的归到「其他」
const MAP: Record<string, string> = {
  asia: 'AF AM AZ BD BN BT CN GE HK ID IN JP KG KH KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN',
  mideast: 'AE BH CY EG IL IQ IR JO KW LB OM PS QA SA SY TR YE',
  europe: 'AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FO FR GB GI GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA XK',
  namerica: 'BB BM BS BZ CA CR CU DM DO GD GL GP GT HN HT JM KN KY LC MQ MX NI PA PR SV TC TT US VC VG VI',
  samerica: 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
  africa: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW',
  oceania: 'AS AU CK FJ FM GU KI MH MP NC NR NU NZ PF PG PW SB TO TV VU WS'
};
export const REGIONS: { key: string; label: string }[] = [
  { key: 'asia', label: '亚洲' },
  { key: 'mideast', label: '中东' },
  { key: 'europe', label: '欧洲' },
  { key: 'namerica', label: '北美洲' },
  { key: 'samerica', label: '南美洲' },
  { key: 'africa', label: '非洲' },
  { key: 'oceania', label: '大洋洲' }
];
const BY = new Map(Object.entries(MAP).flatMap(([k, v]) => v.split(' ').map((c) => [c, k] as const)));
export const regionOf = (code: string) => BY.get(code) || 'other';

/** 两位国家代码 → 国旗 emoji */
export const flagOf = (code: string | null | undefined) => (code && /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
