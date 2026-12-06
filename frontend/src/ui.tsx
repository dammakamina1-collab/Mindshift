import { useId } from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, Cloud, Droplets, Inbox, RefreshCw, Zap } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import type { Annual, Metric } from './types'

export const metricNames = { energy: 'Électricité', carbon: 'Carbone', water: 'Eau' } as const
export const units = { energy: 'Wh', carbon: 'gCO₂e', water: 'mL' } as const
export const metrics = ['energy', 'carbon', 'water'] as const
export const metricIcons = { energy: Zap, carbon: Cloud, water: Droplets }
export const palette = ['#0d9477', '#4386e8', '#14b8a6', '#8b6bc9', '#e19548', '#45a2b4', '#7689a2', '#527786']
export const number = (value: number | null | undefined, digits = 2) => value == null ? '—' :
  new Intl.NumberFormat('fr-TN', { maximumFractionDigits: digits }).format(value)

export function PageTitle({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="page-title"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
}

export function Card({ title, subtitle, action, children, className = '' }: {
  title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string
}) {
  return <section className={`card ${className}`}>{(title || action) && <div className="card-heading">
    <div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}</div>}{children}</section>
}

export function State({ error, retry, empty }: { error?: string; retry?: () => void; empty?: string }) {
  if (error || empty) return <div className={`state ${error ? 'has-error' : ''}`} role={error ? 'alert' : 'status'}>
    {error ? <AlertCircle size={21} /> : <Inbox size={21} />}<p>{error || empty}</p>
    {retry && <button className="button secondary" onClick={retry}><RefreshCw size={15} /> Réessayer</button>}</div>
  return <div className="skeleton" role="status" aria-label="Chargement des données"><div /><div /><div /></div>
}

export function MetricTabs({ value, onChange }: { value: Metric; onChange: (value: Metric) => void }) {
  return <div className="segmented" aria-label="Indicateur environnemental">{metrics.map(item => <button key={item}
    onClick={() => onChange(item)} aria-pressed={value === item}>{metricNames[item]}</button>)}</div>
}

export function Bars({ data, keys = ['value'], height = 236, unit, labels }: {
  data: Record<string, unknown>[]; keys?: string[]; height?: number; unit?: string; labels?: string[]
}) {
  if (!data.length) return <State empty="Aucune valeur pour cette sélection." />
  return <div role="group" aria-label="Graphique en barres" className="chart" style={{ height }}>
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 4, left: 0, bottom: 5 }}>
      <CartesianGrid stroke="var(--line)" strokeDasharray="4 4" vertical={false} />
      <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
      <YAxis width={42} tick={{ fontSize: 10, fill: 'var(--muted)' }} tickLine={false} axisLine={false} />
      <Tooltip contentStyle={tooltip} formatter={(value) => `${number(Number(value), 4)}${unit ? ` ${unit}` : ''}`} />
      {keys.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
      {keys.map((key, i) => <Bar key={key} dataKey={key} name={labels?.[i] || key}
        fill={palette[i]} radius={[5, 5, 0, 0]} maxBarSize={48} />)}
    </BarChart></ResponsiveContainer></div>
}

const tooltip = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--text)' }

export function Points({ data, x, y, xLabel, yLabel, label = 'Observations', extra = [] }: {
  data: object[]; x: string; y: string; xLabel: string; yLabel: string; label?: string; extra?: object[]
}) {
  if (!data.length && !extra.length) return <State empty="Aucune observation comparable." />
  return <div role="group" className="chart scatter" aria-label={`${xLabel} et ${yLabel}`}>
    <ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{ top: 8, right: 12, bottom: 15, left: 0 }}>
      <CartesianGrid stroke="var(--line)" strokeDasharray="4 4" />
      <XAxis dataKey={x} type="number" name={xLabel} label={{ value: xLabel, position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 11 }}
        tick={{ fontSize: 10, fill: 'var(--muted)' }} />
      <YAxis dataKey={y} type="number" name={yLabel} width={47} tick={{ fontSize: 10, fill: 'var(--muted)' }} />
      <ZAxis range={[25, 25]} /><Tooltip contentStyle={tooltip} formatter={(value) => number(Number(value), 4)} />
      <Scatter data={data} name={label} fill={palette[0]} fillOpacity={.65} />
      {extra.length > 0 && <Scatter data={extra} name="Front de Pareto" fill={palette[1]} />}
    </ScatterChart></ResponsiveContainer></div>
}

export function AnnualCards({ annual }: { annual: Annual }) {
  return <div className="metric-grid">{metrics.map(metric => {
    const Icon = metricIcons[metric]
    const row = annual[metric]
    return <Card key={metric} className={`impact-metric ${metric}`}><div className="icon-tile"><Icon size={19} /></div>
      <p>{metricNames[metric]} par an</p><strong>{number(row.recommendation, 3)} <small>{row.unit}</small></strong>
      <div className={row.absolute_savings < 0 ? 'increased' : 'reduced'}>{number(row.absolute_savings, 3)} {row.unit} économisés
        {row.percent_savings != null && ` · ${number(row.percent_savings, 1)} %`}</div></Card>
  })}</div>
}

export function Select({ label, children, value, onChange }: {
  label: string; children: ReactNode; value: string | number; onChange: (value: string) => void
}) {
  const id = useId()
  return <div className="field"><label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={event => onChange(event.target.value)}>{children}</select></div>
}

export function Input({ label, value, onChange, min, max, step = 1 }: {
  label: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number
}) {
  return <label className="field"><span>{label}</span><input type="number" value={Number.isNaN(value) ? '' : value}
    onChange={event => onChange(event.target.valueAsNumber)} min={min} max={max} step={step} required /></label>
}

export function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <div role="region" className="table-scroll" tabIndex={0} aria-label="Tableau déroulant"><table><thead><tr>
    {headers.map(header => <th key={header} scope="col">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
