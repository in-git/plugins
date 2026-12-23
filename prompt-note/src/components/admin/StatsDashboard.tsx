import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface StatsUser {
  id: string;
  username: string;
  online: boolean;
  lastSeenAt: number | null;
  favoriteCount: number;
  cardCount: number;
}

interface StatsData {
  days: number;
  online: number;
  totalUsers: number;
  newUsers: number;
  activeUsers: number;
  favorites: number;
  userCards: number;
  trend: {
    date: string;
    newUsers: number;
    activeUsers: number;
    favorites: number;
    userCards: number;
  }[];
  users: StatsUser[];
}

interface StatsDashboardProps {
  token: string;
}

const TREND_SERIES = [
  { key: 'newUsers', name: '新增用户', color: '#0071E3' },
  { key: 'activeUsers', name: '活跃用户', color: '#34C759' },
  { key: 'favorites', name: '新增收藏', color: '#FF9500' },
  { key: 'userCards', name: '新建卡片', color: '#AF52DE' },
] as const;

function formatLastSeen(ts: number | null, online: boolean): string {
  if (ts === null) return '从未登录';
  if (online) return '在线';
  const diff = Date.now() - ts;
  if (diff < 60 * 60 * 1000) return `${Math.max(1, Math.floor(diff / 60_000))} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  return new Date(ts).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function StatsDashboard({ token }: StatsDashboardProps) {
  const [days, setDays] = useState<7 | 30>(7);
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/stats?days=${days}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const detail = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(detail?.error || '统计加载失败');
      }
      setData((await res.json()) as StatsData);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '统计加载失败');
    } finally {
      setLoading(false);
    }
  }, [days, token]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const cards = data
    ? [
        { label: '在线用户', value: data.online, hint: '最近 2 分钟活跃', accent: '#34C759' },
        { label: '新增用户', value: data.newUsers, hint: `近 ${days} 天注册`, accent: '#0071E3' },
        { label: '活跃用户', value: data.activeUsers, hint: `近 ${days} 天有登录`, accent: '#5856D6' },
        { label: '新增收藏', value: data.favorites, hint: `近 ${days} 天`, accent: '#FF9500' },
        { label: '新建卡片', value: data.userCards, hint: `近 ${days} 天`, accent: '#AF52DE' },
      ]
    : [];

  return (
    <section className="space-y-6">
      {/* 页面标题 + 时间切换 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
            用户统计
          </h1>
          <p className="mt-1.5 text-[13px] text-[#86868B]">在线用户、注册与互动数据的整体概览</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-black/[0.04] p-0.5">
            {([7, 30] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setDays(value)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                  days === value
                    ? 'bg-white text-[#1D1D1F] shadow-xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                近 {value} 天
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="刷新统计"
            title="刷新统计"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#6E6E73] hover:bg-[#F5F5F7] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* 关键指标：白底卡片 + 顶部色条，强化层级 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.04)] p-4"
          >
            <div className="text-[12px] font-medium text-[#86868B]">{card.label}</div>
            <div
              className="mt-2 text-[32px] font-bold tabular-nums leading-none tracking-tight"
              style={{ color: card.accent }}
            >
              {loading && !data ? '—' : card.value}
            </div>
            <div className="mt-2 text-[11px] text-[#AEAEB2]">{card.hint}</div>
          </div>
        ))}
      </div>

      {/* 每日趋势：独立白底卡片 */}
      <div className="rounded-[20px] bg-white border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.03)] p-5">
        <div className="flex items-baseline justify-between gap-3 mb-4">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F]">每日趋势</h2>
          <span className="text-[11px] text-[#AEAEB2]">按天统计 · 近 {days} 天</span>
        </div>
        <div className="h-[260px]">
          {data && data.trend.some((p) => TREND_SERIES.some((s) => p[s.key] > 0)) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.trend} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAEAEF" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#86868B' }}
                  axisLine={false}
                  tickLine={false}
                  interval={days === 30 ? 4 : 0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#86868B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid rgba(0,0,0,0.06)',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {TREND_SERIES.map((s) => (
                  <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-[13px] text-[#AEAEB2]">
              暂无趋势数据
            </div>
          )}
        </div>
      </div>

      {/* 用户清单：标题直接落在页面，表格自身为白色容器 */}
      <div>
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F]">用户清单</h2>
          <span className="text-[11px] text-[#AEAEB2]">
            按最近在线时间排序 · 共 {data?.totalUsers ?? 0} 人
          </span>
        </div>
        <div className="overflow-x-auto rounded-[20px] bg-white border border-black/[0.05] shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-[#F5F5F7] text-[12px] text-[#86868B]">
                <th className="px-4 py-2.5 font-medium">用户</th>
                <th className="px-4 py-2.5 font-medium">状态</th>
                <th className="px-4 py-2.5 font-medium">最近在线</th>
                <th className="px-4 py-2.5 font-medium">收藏</th>
                <th className="px-4 py-2.5 font-medium">新建卡片</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map((user) => (
                <tr key={user.id} className="border-t border-black/[0.04]">
                  <td className="px-4 py-2.5 font-medium text-[#1D1D1F]">{user.username}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 ${user.online ? 'text-[#34C759]' : 'text-[#AEAEB2]'}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${user.online ? 'bg-[#34C759]' : 'bg-[#C7C7CC]'}`}
                      />
                      {user.online ? '在线' : '离线'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[#6E6E73] tabular-nums">
                    {formatLastSeen(user.lastSeenAt, user.online)}
                  </td>
                  <td className="px-4 py-2.5 text-[#6E6E73] tabular-nums">{user.favoriteCount}</td>
                  <td className="px-4 py-2.5 text-[#6E6E73] tabular-nums">{user.cardCount}</td>
                </tr>
              ))}
              {data?.users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[13px] text-[#AEAEB2]">
                    暂无用户
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
