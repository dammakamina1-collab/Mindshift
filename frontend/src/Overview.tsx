import { ArrowDownRight, ArrowRight, Boxes, BrainCircuit, Building2, Database, Layers3, Leaf, ScanLine, Sparkles } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useApi } from './api'
import { Bars, Card, PageTitle, State, number, palette } from './ui'
import type { ChartData, MLEvidence, Summary } from './types'

export function ProviderChart({ data }: { data: ChartData['providers'] }) {
  const total = data.reduce((sum, row) => sum + row.value, 0)
  return <div className="provider-chart">
    <div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart>
      <Pie data={data} nameKey="name" dataKey="value" innerRadius="70%" outerRadius="91%" paddingAngle={2} stroke="none">
        {data.map((row, i) => <Cell key={row.name} fill={palette[i % palette.length]} />)}
      </Pie><Tooltip formatter={value => number(Number(value), 0)} /></PieChart></ResponsiveContainer>
      <div className="donut-label"><strong>{data.length}</strong><span>fournisseurs</span></div>
    </div>
    <div className="provider-legend">{data.map((row, i) => <div key={row.name}>
      <span className="legend-dot" style={{ background: palette[i % palette.length] }} />{row.name}
      <strong>{number(row.value * 100 / total, 1)} %</strong>
    </div>)}</div>
  </div>
}

export function Overview() {
  const summary = useApi<Summary>('/dataset/summary')
  const ml = useApi<MLEvidence>('/ml/metrics')
  const s = summary.data
  const e = ml.data
  const kpis = s ? [
    { label: 'Modèles IA', value: number(s.clean.models, 0), note: `${s.clean.api_ids} identifiants d’API`, icon: Boxes, theme: 'mint' },
    { label: 'Fournisseurs', value: number(s.clean.providers, 0), note: 'Catalogue officiel', icon: Building2, theme: 'blue' },
    { label: 'Lignes d’origine', value: number(s.raw.rows, 0), note: `${s.raw.columns} colonnes brutes`, icon: Database, theme: 'purple' },
    { label: 'Lignes nettoyées', value: number(s.clean.rows, 0), note: `${s.clean.snapshots} instantanés`, icon: Layers3, theme: 'mint' },
    { label: 'Variables retenues', value: number(s.clean.columns, 0), note: `${s.raw.columns - s.clean.columns} colonnes écartées`, icon: ScanLine, theme: 'blue' },
    { label: 'Algorithmes entraînés', value: e ? number(Object.keys(e.labels).filter(key => key !== 'last_known').length) : '—',
      note: e ? e.labels[e.preferred] : 'Évaluation en cours de chargement', icon: BrainCircuit, theme: 'purple' },
  ] : []
  return <>
    <PageTitle title="Vue d’ensemble" description="Aide à la décision pour les administrations publiques tunisiennes." />
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-caption"><Leaf size={14} /> AI & DURABILITÉ</div>
        <h2>Choisir une IA.<br /><span>Réduire son empreinte.</span></h2>
        <p>Comparez qualité, rapidité et impact environnemental pour chaque tâche administrative.</p>
        <a className="button hero-button" href="#finder"><Sparkles size={17} /> Trouver mon IA optimale <ArrowRight size={17} /></a>
      </div>
      <div className="orbit-scene" aria-hidden="true"><div className="orbital orbital-a" /><div className="orbital orbital-b" />
        <div className="orbital orbital-c" /><div className="orbital orbital-d" /><i className="orbit-dot dot-one" />
        <i className="orbit-dot dot-two" /><i className="orbit-dot dot-three" /><i className="orbit-dot dot-four" />
        <div className="orbit-core"><Leaf size={56} strokeWidth={1.25} /></div>
      </div>
    </section>
    <div className="section-title"><h2>Le jeu de données en chiffres</h2>{s && <span>{s.first_snapshot} → {s.last_snapshot}</span>}</div>
    {s ? <div className="kpi-grid">{kpis.map(({ label, value, note, icon: Icon, theme }) => <Card key={label} className="kpi">
      <div className={`icon-tile ${theme}`}><Icon size={18} /></div><p>{label}</p><strong>{value}</strong><small>{note}</small>
    </Card>)}</div> : <State error={summary.error} retry={summary.error ? summary.refresh : undefined} />}
    <div className="section-title"><h2>Explorer les observations</h2><a className="text-link" href="#data">Data Lab <ArrowRight size={15} /></a></div>
    <Card title="Comparer les prédicteurs" subtitle="Erreur normalisée moyenne en validation, plus bas est préférable"
      action={<a className="text-link" href="#ml">Machine Learning Lab <ArrowDownRight size={16} /></a>}>
      {e ? <Bars data={Object.entries(e.aggregates).map(([key, row]) => ({ name: e.labels[key], value: row.validation }))} />
        : <State error={ml.error} retry={ml.error ? ml.refresh : undefined} />}
    </Card>
  </>
}
