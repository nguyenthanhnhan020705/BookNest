"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/display";
import type { Point } from "./service";

const TICK = { fill: "var(--muted)", fontSize: 12 };
const number = new Intl.NumberFormat("vi-VN");

/** "2026-03-09" -> "09/03", "2026-03" -> "03/2026" */
const longLabel = (key: string) => key.split("-").reverse().join("/");
const shortLabel = (key: string) => (key.length > 7 ? key.slice(5).split("-").reverse().join("/") : `T${Number(key.slice(5))}`);

function DataTable({ points, keyLabel, valueLabel, format }: {
  points: Point[]; keyLabel: string; valueLabel: string; format: (key: string) => string;
}) {
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex min-h-9 items-center text-muted underline">Xem dạng bảng</summary>
      <div className="mt-2 max-h-64 overflow-y-auto">
        <table className="w-full tabular-nums">
          <thead>
            <tr className="border-b border-line text-left">
              <th scope="col" className="py-1.5 font-medium">{keyLabel}</th>
              <th scope="col" className="py-1.5 text-right font-medium">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.key} className="border-b border-line">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal [overflow-wrap:anywhere]">{format(p.key)}</th>
                <td className="py-1.5 text-right">{number.format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function TimeChart({ title, note, points, unit, empty }: {
  title: string; note: string; points: Point[]; unit: string;
  /** Shown instead of a chart when every value is zero. */
  empty: string;
}) {
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const daily = (points[0]?.key.length ?? 0) > 7;
  return (
    <Card>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-muted">{note}</p>
      {total === 0 ? (
        <p className="py-12 text-center text-muted">{empty}</p>
      ) : (
        <>
          <div className="mt-4 h-52" role="group" aria-label={`Biểu đồ cột: ${title}. Tổng ${number.format(total)} ${unit}.`}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 208 }}>
              <BarChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="key" tickFormatter={shortLabel} tick={TICK} tickLine={false} axisLine={{ stroke: "var(--line-strong)" }} minTickGap={12} />
                <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={40} tickFormatter={(v: number) => number.format(v)} />
                <Tooltip
                  cursor={{ fill: "var(--sunken)" }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as Point | undefined;
                    if (!active || !point) return null;
                    return (
                      <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg">
                        <p className="font-semibold tabular-nums">{number.format(point.value)} {unit}</p>
                        <p className="text-muted">{longLabel(point.key)}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <DataTable points={points} keyLabel={daily ? "Ngày" : "Tháng"} valueLabel={`Số ${unit}`} format={longLabel} />
        </>
      )}
    </Card>
  );
}

/** Every bar carries its own name and value, so no separate table is needed. */
export function GenreChart({ points }: { points: Point[] }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  return (
    <Card>
      <h3 className="text-lg font-semibold">Sách theo thể loại</h3>
      <p className="text-sm text-muted">Mọi sách trong thư viện, mỗi cuốn tính một lần</p>
      <ul className="mt-4 space-y-3">
        {points.map((p) => (
          <li key={p.key} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 [overflow-wrap:anywhere]">{p.key}</span>
              <span className="shrink-0 tabular-nums">{number.format(p.value)} cuốn</span>
            </div>
            <div aria-hidden className="mt-1 h-2 rounded-r bg-accent" style={{ width: `${(p.value / max) * 100}%` }} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
