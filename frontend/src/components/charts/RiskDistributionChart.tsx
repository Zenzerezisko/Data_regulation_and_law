import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type RiskDistributionItem = { category: string; count: number };
export default function RiskDistributionChart({ data }: { data: RiskDistributionItem[] }) {
  return <div className="chart-wrap" role="img" aria-label="Bar chart showing assessment count by residual risk category"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}><CartesianGrid stroke="#23364b" vertical={false} /><XAxis dataKey="category" stroke="#a9b7c6" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} stroke="#a9b7c6" tickLine={false} axisLine={false} /><Tooltip contentStyle={{ background: '#12233a', border: '1px solid #2f455e', borderRadius: 4, color: '#efe9dc' }} /><Bar dataKey="count" fill="#c9a45c" radius={[2, 2, 0, 0]} maxBarSize={56} /></BarChart></ResponsiveContainer></div>;
}
