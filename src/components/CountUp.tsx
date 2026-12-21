/**
 * 数字展示（按语言格式化）。原来是滚动入场动画；紧凑风格下直接显示最终数值，
 * 避免后台标签页、低端设备停在中间值。保留组件名以免改动各页面调用处。
 */
export default function CountUp({ value, locale = 'zh-CN', suffix = '' }: { value: number; locale?: string; duration?: number; suffix?: string }) {
  return (
    <span className="num">
      {value.toLocaleString(locale)}
      {suffix}
    </span>
  );
}
