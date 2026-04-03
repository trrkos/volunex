import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { SkillGraphResponse, SkillNode } from '../../api/contracts';
import { getApiClient } from '../../api';

const LEVEL_COLORS: Record<number, { fill: string; stroke: string; bg: string }> = {
  1: { fill: '#9ca3af', stroke: '#6b7280', bg: 'from-gray-100 to-gray-200' },
  2: { fill: '#60a5fa', stroke: '#3b82f6', bg: 'from-blue-100 to-blue-200' },
  3: { fill: '#34d399', stroke: '#10b981', bg: 'from-green-100 to-green-200' },
  4: { fill: '#fbbf24', stroke: '#f59e0b', bg: 'from-amber-100 to-amber-200' },
  5: { fill: '#a78bfa', stroke: '#8b5cf6', bg: 'from-purple-100 to-purple-200' },
};

const LEVEL_LABELS: Record<number, string> = {
  1: 'Начинающий',
  2: 'Развивающийся',
  3: 'Опытный',
  4: 'Эксперт',
  5: 'Мастер',
};

const LEVEL_STARS: Record<number, string> = {
  1: '⭐',
  2: '⭐⭐',
  3: '⭐⭐⭐',
  4: '⭐⭐⭐⭐',
  5: '⭐⭐⭐⭐⭐',
};

const XP_THRESHOLDS = [0, 100, 300, 700, 1500];

function getNodeRadius(xp: number, maxXp: number): number {
  const minR = 28;
  const maxR = 52;
  if (maxXp === 0) return minR;
  return minR + (xp / maxXp) * (maxR - minR);
}

function getProgressPercent(xp: number, level: number): number {
  if (level >= 5) return 100;
  const currentThreshold = XP_THRESHOLDS[level - 1];
  const nextThreshold = XP_THRESHOLDS[level];
  return Math.round(((xp - currentThreshold) / (nextThreshold - currentThreshold)) * 100);
}

interface NodePosition {
  x: number;
  y: number;
  node: SkillNode;
  radius: number;
}

function layoutNodes(nodes: SkillNode[], width: number, height: number): NodePosition[] {
  const cx = width / 2;
  const cy = height / 2;
  const maxXp = Math.max(...nodes.map((n) => n.xp), 1);
  const ringRadius = Math.min(width, height) / 2 - 70;

  return nodes.map((node, i) => {
    const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2;
    const r = getNodeRadius(node.xp, maxXp);
    return {
      x: cx + ringRadius * Math.cos(angle),
      y: cy + ringRadius * Math.sin(angle),
      node,
      radius: r,
    };
  });
}

const SkillNodeCircle: React.FC<{
  pos: NodePosition;
  index: number;
  onHover: (node: SkillNode | null, x: number, y: number) => void;
}> = ({ pos, index, onHover }) => {
  const colors = LEVEL_COLORS[pos.node.level] ?? LEVEL_COLORS[1];

  return (
    <motion.g
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 20,
        delay: 0.08 * index,
      }}
      style={{ transformOrigin: `${pos.x}px ${pos.y}px` }}
      onMouseEnter={(e) => {
        const svg = (e.target as SVGElement).closest('svg');
        const rect = svg?.getBoundingClientRect();
        onHover(pos.node, (rect?.left ?? 0) + pos.x, (rect?.top ?? 0) + pos.y - pos.radius - 10);
      }}
      onMouseLeave={() => onHover(null, 0, 0)}
    >
      <circle
        cx={pos.x}
        cy={pos.y}
        r={pos.radius + 4}
        fill="none"
        stroke={colors.stroke}
        strokeWidth={2}
        strokeDasharray={`${(2 * Math.PI * (pos.radius + 4) * getProgressPercent(pos.node.xp, pos.node.level)) / 100} ${2 * Math.PI * (pos.radius + 4)}`}
        strokeDashoffset={-(2 * Math.PI * (pos.radius + 4)) / 4}
        strokeLinecap="round"
        opacity={0.5}
      />
      <circle cx={pos.x} cy={pos.y} r={pos.radius} fill={colors.fill} opacity={0.15} />
      <circle
        cx={pos.x}
        cy={pos.y}
        r={pos.radius}
        fill="none"
        stroke={colors.fill}
        strokeWidth={2}
        opacity={0.4}
      />
      <text
        x={pos.x}
        y={pos.y - 4}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={pos.radius > 38 ? 22 : 18}
        className="select-none"
      >
        {pos.node.icon}
      </text>
      <text
        x={pos.x}
        y={pos.y + pos.radius + 16}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill="#44403c"
        className="select-none"
      >
        {pos.node.name}
      </text>
      <text
        x={pos.x}
        y={pos.y + pos.radius + 30}
        textAnchor="middle"
        fontSize={10}
        fill="#78716c"
        className="select-none"
      >
        Lv.{pos.node.level}
      </text>
    </motion.g>
  );
};

const SkillTooltip: React.FC<{
  node: SkillNode;
  x: number;
  y: number;
}> = ({ node, x, y }) => {
  const colors = LEVEL_COLORS[node.level] ?? LEVEL_COLORS[1];
  const progress = getProgressPercent(node.xp, node.level);

  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{ left: x, top: y, transform: 'translate(-50%, -100%)' }}
    >
      <div className={`bg-gradient-to-br ${colors.bg} border border-stone-200 rounded-2xl p-4 shadow-xl min-w-[200px]`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl">{node.icon}</span>
          <div>
            <p className="text-sm font-bold text-stone-800">{node.name}</p>
            <p className="text-xs text-stone-500">
              {LEVEL_LABELS[node.level]} {LEVEL_STARS[node.level]}
            </p>
          </div>
        </div>
        <div className="space-y-1.5 text-xs text-stone-600">
          <div className="flex justify-between">
            <span>XP</span>
            <span className="font-semibold text-stone-800">{node.xp}</span>
          </div>
          <div className="flex justify-between">
            <span>Проектов</span>
            <span className="font-semibold text-stone-800">{node.projectsDone}</span>
          </div>
          {node.level < 5 && (
            <div>
              <div className="flex justify-between mb-1">
                <span>До следующего уровня</span>
                <span className="font-semibold text-stone-800">{node.xpToNext} XP</span>
              </div>
              <div className="w-full h-2 bg-white/60 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: colors.stroke }}
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </div>
            </div>
          )}
          {node.level === 5 && (
            <p className="text-center font-semibold text-purple-700">Максимальный уровень!</p>
          )}
        </div>
      </div>
    </div>
  );
};

export function useSkillGraph(userId?: string) {
  const [data, setData] = useState<SkillGraphResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    const api = getApiClient();
    api
      .getSkillGraph(userId)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [userId]);

  return { data, loading };
}

export const SkillGraph: React.FC<{ data: SkillGraphResponse }> = ({ data }) => {
  const [tooltip, setTooltip] = useState<{ node: SkillNode; x: number; y: number } | null>(null);

  const width = 600;
  const height = 500;

  const positions = useMemo(
    () => layoutNodes(data.nodes, width, height),
    [data.nodes],
  );

  const posMap = useMemo(() => {
    const m = new Map<string, NodePosition>();
    for (const p of positions) m.set(p.node.id, p);
    return m;
  }, [positions]);

  const handleHover = (node: SkillNode | null, x: number, y: number) => {
    if (node) setTooltip({ node, x, y });
    else setTooltip(null);
  };

  if (!data.nodes.length) {
    return (
      <div className="bg-white rounded-[2rem] border border-stone-200 p-6">
        <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500 mb-4">
          Граф навыков
        </h3>
        <div className="flex flex-col items-center justify-center py-12 text-stone-400">
          <span className="text-4xl mb-3">🎯</span>
          <p className="text-sm">Пока нет навыков. Начните волонтёрить!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[2rem] border border-stone-200 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-bold uppercase tracking-widest text-stone-500">
          Граф навыков
        </h3>
        <div className="flex items-center gap-3 text-xs text-stone-500">
          <span>
            <span className="font-semibold text-stone-800">{data.totalSkills}</span>{' '}
            {data.totalSkills === 1 ? 'навык' : data.totalSkills < 5 ? 'навыка' : 'навыков'}
          </span>
          {data.dominantSkill && (
            <span className="bg-stone-100 px-2.5 py-1 rounded-full">
              Топ: <span className="font-semibold text-stone-700">{data.dominantSkill}</span>
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="mx-auto"
          style={{ maxWidth: '100%', height: 'auto' }}
        >
          {data.edges.map((edge, i) => {
            const from = posMap.get(edge.from);
            const to = posMap.get(edge.to);
            if (!from || !to) return null;
            return (
              <motion.line
                key={i}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#d6d3d1"
                strokeWidth={1 + edge.strength * 2}
                strokeDasharray={edge.strength < 0.3 ? '4 4' : undefined}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.4 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              />
            );
          })}

          {positions.map((pos, i) => (
            <SkillNodeCircle key={pos.node.id} pos={pos} index={i} onHover={handleHover} />
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap justify-center gap-3 mt-4">
        {Object.entries(LEVEL_COLORS).map(([level, colors]) => (
          <div key={level} className="flex items-center gap-1.5 text-xs text-stone-500">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: colors.fill, opacity: 0.6 }}
            />
            <span>Lv.{level}</span>
          </div>
        ))}
      </div>

      {tooltip && <SkillTooltip node={tooltip.node} x={tooltip.x} y={tooltip.y} />}
    </div>
  );
};
