// src/components/ExpensesPieChart.tsx
"use client";

interface PieSlice {
  label: string;
  value: number;
  color: string;
}

interface ExpensesPieChartProps {
  data: PieSlice[];
  currency?: string;
}

export function ExpensesPieChart({ data, currency }: ExpensesPieChartProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  if (total <= 0) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        No data to display
      </div>
    );
  }

  const radius = 32;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        viewBox="0 0 80 80"
        className="h-40 w-40"
        role="img"
        aria-label="Expenses by category"
      >
        <g transform="rotate(-90 40 40)">
          {data.map((slice, index) => {
            const fraction = slice.value / total;
            const dash = fraction * circumference;
            const dashOffset = offset;
            offset += dash;

            return (
              <circle
                key={index}
                cx="40"
                cy="40"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-dashOffset}
              />
            );
          })}
        </g>
        {/* inner hole */}
        <circle cx="40" cy="40" r="22" fill="#020617" opacity={0.9} />
        <text
          x="40"
          y="35"
          textAnchor="middle"
          className="fill-slate-200 text-[8px] font-medium"
        >
          {currency ?? ""}
        </text>
        <text
          x="40"
          y="47"
          textAnchor="middle"
          className="fill-slate-50 text-[11px] font-semibold"
        >
          {total.toFixed(2)}
        </text>
      </svg>

      <div className="flex flex-wrap justify-center gap-2 text-[11px]">
        {data.map((slice) => (
          <div key={slice.label} className="flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: slice.color }}
            />
            <span className="text-slate-400">{slice.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
