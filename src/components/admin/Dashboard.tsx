'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Card, Col, Empty, Row, Segmented, Statistic, Table, Tag } from 'antd';
import { fmtDate } from '@/lib/format';

type Daily = { date: string; pv: number; uv: number };

function TrafficChart({ data }: { data: Daily[] }) {
  if (!data.some((d) => d.pv)) return <Empty description="暂无访问数据，前台有访问后自动统计" />;
  const W = 900;
  const H = 220;
  const pad = { l: 40, r: 10, t: 10, b: 24 };
  const max = Math.max(1, ...data.map((d) => d.pv));
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const uvLine = data.map((d, i) => `${pad.l + bw * i + bw / 2},${y(d.uv)}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="每日访问量">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(max * t)} y2={y(max * t)} stroke="#f0f0f0" />
            <text x={pad.l - 6} y={y(max * t) + 4} fontSize="11" textAnchor="end" fill="#8c8c8c">{Math.round(max * t)}</text>
          </g>
        ))}
        {data.map((d, i) => (
          <g key={d.date}>
            <rect x={pad.l + bw * i + bw * 0.15} width={bw * 0.7} y={y(d.pv)} height={H - pad.b - y(d.pv)} fill="#2438E8" opacity="0.8" rx="2">
              <title>{`${d.date}  浏览 ${d.pv} · 访客 ${d.uv}`}</title>
            </rect>
            {(i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 8) === 0) && (
              <text x={pad.l + bw * i + bw / 2} y={H - 6} fontSize="11" textAnchor="middle" fill="#8c8c8c">{d.date.slice(5)}</text>
            )}
          </g>
        ))}
        <polyline points={uvLine} fill="none" stroke="#FF5A36" strokeWidth="2" />
      </svg>
      <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#8c8c8c' }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: '#2438E8', marginRight: 6 }} />浏览量 PV</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#FF5A36', marginRight: 6, verticalAlign: 'middle' }} />访客 UV</span>
      </div>
    </div>
  );
}

export default function Dashboard({ days, summary, daily, pages, refs, searches, counts, lastJob }: any) {
  const router = useRouter();
  const pvTotal = daily.reduce((s: number, d: Daily) => s + d.pv, 0);
  const uvAvg = Math.round(daily.reduce((s: number, d: Daily) => s + d.uv, 0) / daily.length);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {counts.pending > 0 && <Alert type="warning" showIcon message={<span>有 {counts.pending} 条收录/认领/纠错待审核，<Link href="/admin/submissions">去处理</Link></span>} />}
      {lastJob?.status === 'failed' && <Alert type="error" showIcon message={<span>最近一次采集失败：{lastJob.error}，<Link href="/admin/jobs">查看</Link></span>} />}
      {counts.emailFailed > 0 && <Alert type="error" showIcon message={<span>近 7 天有 {counts.emailFailed} 封邮件发送失败或被退回，<Link href="/admin/email">查看邮件日志</Link></span>} />}
      <Row gutter={[16, 16]}>
        {[
          ['今日浏览', summary.pv, `昨日 ${summary.pvYesterday}`],
          ['今日访客', summary.uv, `昨日 ${summary.uvYesterday}`],
          ['上榜频道', counts.active, `观察池 ${counts.watch}`],
          ['待补齐 ID', counts.noId, '下次采集按 handle 补齐'],
          ['注册用户', counts.users, `近 7 天新增 ${counts.newUsers}`],
          ['最近采集', lastJob ? fmtDate(lastJob.startedAt) : '—', lastJob ? <Tag color={lastJob.status === 'success' ? 'green' : lastJob.status === 'failed' ? 'red' : lastJob.status === 'partial' ? 'orange' : 'blue'}>{({ success: '成功', failed: '失败', partial: '部分完成', running: '运行中' } as Record<string, string>)[lastJob.status] || lastJob.status}</Tag> : '尚未运行']
        ].map(([t, v, h]: any) => (
          <Col key={t} xs={12} md={8} xl={4}>
            <Card size="small">
              <Statistic title={t} value={v} />
              <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 4 }}>{h}</div>
            </Card>
          </Col>
        ))}
      </Row>
      <Card
        title={`访问趋势 · 近 ${days} 天（浏览 ${pvTotal.toLocaleString()}，日均访客 ${uvAvg.toLocaleString()}）`}
        extra={<Segmented value={days} options={[{ value: 7, label: '7 天' }, { value: 30, label: '30 天' }, { value: 90, label: '90 天' }]} onChange={(v) => router.push(`/admin?days=${v}`)} />}
      >
        <TrafficChart data={daily} />
      </Card>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={10}>
          <Card title="热门页面" size="small">
            <Table size="small" rowKey="path" pagination={false} dataSource={pages} columns={[{ title: '路径', dataIndex: 'path', ellipsis: true, render: (p: string) => (p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') ? <a href={p} target="_blank" rel="noreferrer">{p}</a> : <span>{p}</span>) }, { title: '浏览', dataIndex: 'pv', width: 70, align: 'right' }, { title: '访客', dataIndex: 'uv', width: 70, align: 'right' }]} />
          </Card>
        </Col>
        <Col xs={24} md={12} xl={7}>
          <Card title="访问来源" size="small">
            <Table size="small" rowKey="source" pagination={false} dataSource={refs} columns={[{ title: '来源', dataIndex: 'source', ellipsis: true }, { title: '浏览', dataIndex: 'pv', width: 70, align: 'right' }]} />
          </Card>
        </Col>
        <Col xs={24} md={12} xl={7}>
          <Card title="站内搜索词" size="small">
            <Table size="small" rowKey="q" pagination={false} dataSource={searches} columns={[{ title: '关键词', dataIndex: 'q', ellipsis: true }, { title: '次数', dataIndex: 'n', width: 70, align: 'right' }]} />
          </Card>
        </Col>
      </Row>
      <div style={{ fontSize: 12, color: '#8c8c8c' }}>访问统计为站内自建统计：不记录 IP，已过滤常见爬虫，后台页面不计入。如需更完整的分析，可以在 SEO 设置中填写站长平台验证码并接入搜索引擎后台。</div>
    </div>
  );
}
