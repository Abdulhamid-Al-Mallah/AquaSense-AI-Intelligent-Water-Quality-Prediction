import React from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDateTime } from '../../utils/exportRecords';

const formatDay = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const formatValue = (value) => Number(value.toFixed(4));

// One measurement over time, with its limits as dashed lines
export const ParameterChart = ({ label, unit, dataKey, samples, limit = {} }) => {
  const limits = [['Min', limit.min], ['Max', limit.max]].filter(([, value]) => value !== undefined);
  const points = samples.map((sample) => ({ time: new Date(sample.timestamp).getTime(), value: sample[dataKey] }));
  // The chart is narrow, so only the first and last dates are written
  const dateTicks = [...new Set([points[0]?.time, points.at(-1)?.time])];
  const limitText = limits.map(([name, value]) => `${name.toLowerCase()} ${value}`).join(', ') || 'no limit';

  return (
    <div className="inset">
      <h3 className="text-sm font-bold text-slate-900">
        {label} <span className="text-xs font-normal text-slate-500">{unit && `${unit}, `}{limitText}</span>
      </h3>
      <div className="h-36 mt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={formatDay}
              ticks={dateTicks}
              interval="preserveStartEnd"
              tick={{ fontSize: 10, fill: '#64748b' }}
              tickLine={false}
            />
            {/* pH never comes near 0, so its axis starts close to the measured values */}
            <YAxis width={52} domain={[dataKey === 'ph' ? 'auto' : 0, 'auto']} tickFormatter={formatValue} tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
            <Tooltip
              labelFormatter={formatDateTime}
              formatter={(value) => [`${formatValue(value)} ${unit}`, label]}
              contentStyle={{ borderRadius: '8px', fontSize: '12px', border: '1px solid #e2e8f0' }}
              itemStyle={{ color: '#334155' }}
            />
            {limits.map(([name, value]) => (
              <ReferenceLine key={name} y={value} stroke="#475569" strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain" />
            ))}
            <Line
              dataKey="value"
              stroke="#0284c7"
              strokeWidth={2}
              dot={points.length <= 20 ? { r: 3, fill: '#0284c7', strokeWidth: 0 } : false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
