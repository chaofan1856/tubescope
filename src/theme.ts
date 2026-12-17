import type { ThemeConfig } from 'antd';

// Ant Design 主题：品牌色群青蓝 + 珊瑚橙强调色
export const BRAND = '#2438E8';
export const ACCENT = '#FF5A36';
export const INK = '#0E1222';

export const siteTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND,
    colorLink: BRAND,
    colorSuccess: '#12A150',
    colorError: '#E5484D',
    colorText: INK,
    borderRadius: 10,
    fontFamily: "Inter, 'Noto Sans SC', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif",
    fontSize: 14,
    controlHeight: 40
  },
  components: {
    Table: { headerBg: '#FAFBFD', headerColor: '#5B6275', rowHoverBg: '#F5F7FF', cellPaddingBlock: 12 },
    Card: { borderRadiusLG: 18 },
    Button: { fontWeight: 600, primaryShadow: 'none' },
    Tag: { borderRadiusSM: 6 },
    Segmented: { itemSelectedColor: INK }
  }
};

export const adminTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND,
    colorLink: BRAND,
    borderRadius: 6,
    fontFamily: "Inter, 'Noto Sans SC', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
  },
  components: {
    Layout: { siderBg: '#001529', headerBg: '#ffffff' },
    Menu: { darkItemSelectedBg: BRAND }
  }
};
