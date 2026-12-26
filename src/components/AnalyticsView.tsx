import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Deck, Flashcard, ReviewLogEntry } from '../types/flashcard';
import {
  buildForgettingCurveData,
  buildWorkloadForecast,
  isCardDue,
  nextMemoryState,
} from '../lib/fsrs5';

interface AnalyticsViewProps {
  decks: Deck[];
  cards: Flashcard[];
  reviewLogs: ReviewLogEntry[];
  activeDeckId: string | null;
  desiredRetention: number;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  decks,
  cards,
  reviewLogs,
  activeDeckId,
  desiredRetention,
}) => {
  const [scope, setScope] = useState<'active' | 'all'>('all');

  const scopedCards = useMemo(() => {
    if (scope === 'active' && activeDeckId) {
      return cards.filter((c) => c.deckId === activeDeckId);
    }
    return cards;
  }, [cards, scope, activeDeckId]);

  const now = new Date();
  const dueCount = scopedCards.filter((c) => isCardDue(c, now)).length;
  const reviewedCards = scopedCards.filter((c) => c.stability > 0);
  const avgStability =
    reviewedCards.length > 0
      ? reviewedCards.reduce((sum, c) => sum + c.stability, 0) /
        reviewedCards.length
      : 3.17;
  const avgDifficulty =
    reviewedCards.length > 0
      ? reviewedCards.reduce((sum, c) => sum + c.difficulty, 0) /
        reviewedCards.length
      : 5.0;

  const afterGoodState = nextMemoryState(
    { stability: avgStability, difficulty: avgDifficulty },
    Math.max(1, Math.round(avgStability)),
    3,
  );

  const curveData = useMemo(
    () =>
      buildForgettingCurveData(
        avgStability,
        afterGoodState.stability,
        desiredRetention,
        30,
      ),
    [avgStability, afterGoodState.stability, desiredRetention],
  );

  const workloadData = useMemo(
    () => buildWorkloadForecast(scopedCards, 14, now),
    [scopedCards],
  );

  const masteryCounts = useMemo(() => {
    let fresh = 0;
    let learning = 0;
    let reviewing = 0;
    let mastered = 0;
    for (const c of scopedCards) {
      if (c.state === 'new') fresh += 1;
      else if (c.state === 'learning' || c.state === 'relearning') learning += 1;
      else if (c.stability >= 21) mastered += 1;
      else reviewing += 1;
    }
    return { fresh, learning, reviewing, mastered };
  }, [scopedCards]);

  const total = Math.max(scopedCards.length, 1);
  const activeDeck = decks.find((d) => d.id === activeDeckId);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-[#0F172A]">
            遗忘曲线与负荷看板
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            基于 FSRS-5 记忆衰减模型实时推演记忆保持率与未来 14 天复习量
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-md px-3 py-1 font-medium transition-colors ${
              scope === 'all'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            全部牌组
          </button>
          <button
            type="button"
            disabled={!activeDeck}
            onClick={() => setScope('active')}
            className={`rounded-md px-3 py-1 font-medium transition-colors disabled:opacity-40 ${
              scope === 'active'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {activeDeck ? activeDeck.name : '当前牌组'}
          </button>
        </div>
      </header>

      <div className="space-y-6 p-6">
        {/* Top KPI tiles */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#94A3B8]">总闪卡数量</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {scopedCards.length}
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              已掌握（稳定度 ≥ 21天）：{masteryCounts.mastered}
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#94A3B8]">今日到期复习</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {dueCount}
            </div>
            <div className="mt-1 text-[11px] text-[#16A34A]">
              目标保留率：{Math.round(desiredRetention * 100)}%
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#94A3B8]">平均记忆稳定度</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F172A]">
              {avgStability.toFixed(1)}{' '}
              <span className="text-xs font-normal text-[#475569]">天</span>
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              平均难度：{avgDifficulty.toFixed(2)} / 10
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="text-xs text-[#94A3B8]">累计复习记录</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#16A34A]">
              {reviewLogs.length}
            </div>
            <div className="mt-1 text-[11px] text-[#475569]">
              下次评为「良好」后稳定度约 {afterGoodState.stability.toFixed(1)} 天
            </div>
          </div>
        </div>

        {/* Charts grid */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Forgetting Curve */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  FSRS-5 记忆遗忘曲线（未来 30 天）
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  对比当前平均稳定度（{avgStability.toFixed(1)}天）与完成一次「良好」复习后的稳定度提升
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#475569]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#0F172A]" />
                  当前曲线
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                  复习后预测
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={curveData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    interval={4}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#0F172A',
                    }}
                    formatter={(value: number, name: string) => [
                      `${value}%`,
                      name === 'currentRetention' ? '当前回忆概率' : '复习后回忆概率',
                    ]}
                  />
                  <ReferenceLine
                    y={Math.round(desiredRetention * 100)}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="afterGoodRetention"
                    stroke="#16A34A"
                    strokeWidth={2}
                    fill="#16A34A"
                    fillOpacity={0.08}
                  />
                  <Area
                    type="monotone"
                    dataKey="currentRetention"
                    stroke="#0F172A"
                    strokeWidth={2}
                    fill="#0F172A"
                    fillOpacity={0.06}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Daily workload forecast */}
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                未来 14 天每日复习负荷
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                按每张卡片的 FSRS-5 计划到期时间统计，提前把握复习节奏
              </p>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workloadData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#0F172A',
                    }}
                    formatter={(value: number) => [`${value} 张`, '待复习卡片']}
                  />
                  <Bar
                    dataKey="dueCount"
                    fill="#0F172A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Mastery distribution */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              掌握进度分布
            </h2>
            <span className="text-xs text-[#94A3B8]">
              稳定度达到 21 天以上视为长期稳固掌握
            </span>
          </div>

          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
            <div
              style={{ width: `${(masteryCounts.mastered / total) * 100}%` }}
              className="bg-[#16A34A]"
              title={`已掌握：${masteryCounts.mastered}`}
            />
            <div
              style={{ width: `${(masteryCounts.reviewing / total) * 100}%` }}
              className="bg-[#0F172A]"
              title={`巩固中：${masteryCounts.reviewing}`}
            />
            <div
              style={{ width: `${(masteryCounts.learning / total) * 100}%` }}
              className="bg-[#475569]"
              title={`初学/重学：${masteryCounts.learning}`}
            />
            <div
              style={{ width: `${(masteryCounts.fresh / total) * 100}%` }}
              className="bg-[#CBD5E1]"
              title={`新卡片：${masteryCounts.fresh}`}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" />
              <span className="text-[#475569]">已掌握</span>
              <strong className="font-mono text-[#0F172A]">
                {masteryCounts.mastered}
              </strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0F172A]" />
              <span className="text-[#475569]">间隔巩固中</span>
              <strong className="font-mono text-[#0F172A]">
                {masteryCounts.reviewing}
              </strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#475569]" />
              <span className="text-[#475569]">初学 / 重学</span>
              <strong className="font-mono text-[#0F172A]">
                {masteryCounts.learning}
              </strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#CBD5E1]" />
              <span className="text-[#475569]">新卡片</span>
              <strong className="font-mono text-[#0F172A]">
                {masteryCounts.fresh}
              </strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
