import React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '../ui/Card';

const SERIES = [
  { key: 'Critical', color: '#f43f5e' },
  { key: 'Moderate', color: '#f59e0b' },
  { key: 'Safe', color: '#10b981' }
];

const formatPeriod = (period) => {
  const isMonth = period.length === 7;
  const date = new Date(`${isMonth ? `${period}-01` : period}T00:00:00`);
  return date.toLocaleDateString('en-GB', isMonth ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
};

const renderLegendText = (name) => <span className="text-slate-600">{name}</span>;

export const RiskTrendChart = ({ trend }) => (
  <Card title="Risk over time" description={`Number of samples per ${trend.unit}, by risk level`} className="lg:col-span-2">
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={trend.points} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="period" tickFormatter={formatPeriod} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
          <Tooltip
            labelFormatter={formatPeriod}
            cursor={{ fill: '#f1f5f9' }}
            contentStyle={{ borderRadius: '8px', fontSize: '12px', border: '1px solid #e2e8f0' }}
            itemStyle={{ color: '#334155' }}
          />
          <Legend iconType="square" formatter={renderLegendText} wrapperStyle={{ fontSize: '12px' }} />
          {/* The white stroke separates stacked segments */}
          {SERIES.map(({ key, color }) => (
            <Bar key={key} dataKey={key} stackId="risk" fill={color} stroke="#ffffff" strokeWidth={1} maxBarSize={24} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  </Card>
);
