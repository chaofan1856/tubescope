import type { ThemeConfig } from 'antd';

// Ant Design 主题：紧凑浅色风格，靛蓝主色
export const BRAND = '#4F46E5';
export const ACCENT = '#FF5A36';
export const INK = '#0E1222';

export const siteTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND,
    colorLink: BRAND,
    colorSuccess: '#12A150',
    colorError: '#E5484D',
    colorText: INK,
    borderRadius: 8,
    fontFamily: "Inter, 'Noto Sans SC', -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif",
    fontSize: 14,
    controlHeight: 34
  },
  components: {
    Table: { headerBg: '#FAFAFB', headerColor: '#6B7280', rowHoverBg: '#F7F7FE', cellPaddingBlock: 7, cellPaddingInline: 10, cellFontSize: 13 },
    Card: { borderRadiusLG: 14 },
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
