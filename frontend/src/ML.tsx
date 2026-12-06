import { useState } from 'react'
import type { FormEvent } from 'react'
import { Download, FlaskConical, Sparkles } from 'lucide-react'
import { api, downloadJson, useApi } from './api'
import { ModelPerformanceReport } from './ModelPerformanceReport'
import { tokenLabels } from './settings'
import { Bars, Card, MetricTabs, metrics, number, PageTitle, Points, Select, State, Table, units } from './ui'
import type { MLEvidence, MLPoint, MLRow, Metric, Model, Prediction, Tokens } from './types'

function Playground() {
  const catalog = useApi<Model[]>('/models')
  const [model, setModel] = useState('')
  const [length, setLength] = useState<Tokens>(300)
  const [forecast, setForecast] = useState<Prediction | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const choice = catalog.data?.find(item => item.model === model) || catalog.data?.[0]
  const tokens = choice?.tokens.includes(length) ? length : choice?.tokens[0]
  const evidence = useApi<MLEvidence>('/ml/metrics')
  async function predict(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!choice || !tokens) return
    setBusy(true)
    setError('')
    setForecast(null)
    try { setForecast(await api<Prediction>('/predict-impact', { model: choice.model, tokens })) }
    catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }
  return <Card title="Atelier de prédiction" subtitle="Comparer les prédicteurs pour un modèle et un budget présents dans le catalogue">
    {catalog.data ? <form onSubmit={predict}><div className="fields">
      <Select label="Variante du modèle" value={choice?.model || ''} onChange={value => { setModel(value); setForecast(null); setError('') }}>
        {catalog.data.map(item => <option key={item.model} value={item.model}>{item.model} · {item.provider}</option>)}</Select>
      <Select label="Tokens de sortie" value={tokens || ''} onChange={value => { setLength(Number(value) as Tokens); setForecast(null); setError('') }}>
        {choice?.tokens.map(n => <option key={n} value={n}>{tokenLabels[n]} · {n}</option>)}</Select></div>
      <button className="button primary" disabled={busy || !choice}><FlaskConical size={17} />
        {busy ? 'Prédiction en cours…' : 'Prédire l’empreinte'}</button></form>
      : <State error={catalog.error} retry={catalog.error ? catalog.refresh : undefined} />}
    {error && <State error={error} />}
    {forecast && <div className="detail-body"><p>{forecast.model} · {forecast.tokens} tokens · {forecast.snapshot}</p>
      <Table headers={['Source', ...metrics.map(metric => units[metric])]}>
        <tr><td><strong>Estimation du jeu officiel</strong></td>{metrics.map(metric => <td key={metric}>{number(forecast.dataset_estimate[metric], 4)}</td>)}</tr>
        {Object.entries(forecast.predictions).map(([key, row]) => <tr key={key}><td>{evidence.data?.labels[key] || key}
          {key === forecast.preferred ? ' · retenu' : ''}<small>Prédiction ML</small></td>
          {metrics.map(metric => <td key={metric}>{number(row[metric], 4)}</td>)}</tr>)}</Table></div>}
  </Card>
}

function residualHistogram(points: MLPoint[]) {
  const low = Math.min(...points.map(point => point.residual))
  const high = Math.max(...points.map(point => point.residual))
  if (!points.length) return []
  const width = (high - low || 1) / 12
  const buckets = Array.from({ length: 12 }, (_, i) => ({ name: number(low + i * width, 1), value: 0 }))
  for (const point of points) buckets[Math.min(11, Math.floor((point.residual - low) / width))].value++
  return buckets
}

export function ML() {
  const [metric, setMetric] = useState<Metric>('energy')
  const [split, setSplit] = useState<'test' | 'validation'>('test')
  const [algorithm, setAlgorithm] = useState('')
  const evidence = useApi<MLEvidence>('/ml/metrics')
  const comparison = useApi<MLRow[]>('/ml/algorithms')
  const selected = algorithm || evidence.data?.preferred
  const points = useApi<MLPoint[]>(selected ? `/ml/predictions?target=${metric}&split=${split}&algorithm=${selected}` : null)
  const scores = comparison.data?.filter(row => row.target === metric && row.split === split)
  const meta = evidence.data
  return <>
    <PageTitle title="Machine Learning Lab" description="Comparez les erreurs réelles des régressions environnementales sur des dates distinctes."
      action={meta && <button className="button secondary" onClick={() => downloadJson('ecomind-ml.json', meta)}><Download size={16} /> Export JSON</button>} />
    {meta ? <Card className="highlight-card" title={meta.labels[meta.preferred]} subtitle="Prédicteur sélectionné sur la validation"
      action={<div className="icon-tile mint"><Sparkles size={20} /></div>}>
      <p>Erreur absolue normalisée moyenne de <strong>{number(meta.aggregates[meta.preferred].validation, 5)}</strong> en validation.
        Les trois erreurs sont divisées par la moyenne d’entraînement de leur cible avant agrégation.</p>
      <p>La dernière observation d’entraînement obtient <strong>{number(meta.aggregates.last_known.test, 5)}</strong> en test,
        contre <strong>{number(meta.aggregates[meta.preferred].test, 5)}</strong> pour le meilleur modèle appris.
        Les empreintes historiques se répètent souvent pour une même configuration.</p>
    </Card> : <State error={evidence.error} retry={evidence.error ? evidence.refresh : undefined} />}
    <Card title="Comparaison des algorithmes" subtitle={`Erreurs dans l’unité cible (${units[metric]}), sauf R² et MAE normalisée`}>
      <div className="toolbar"><MetricTabs value={metric} onChange={setMetric} />
        <Select label="Échantillon évalué" value={split} onChange={value => setSplit(value as typeof split)}>
          <option value="test">Test final</option><option value="validation">Validation</option></Select></div>
      {scores ? <Table headers={['Algorithme', 'MAE', 'RMSE', 'R²', 'MAE norm.', 'Entraîn. (s)', 'Inférence (ms/ligne)']}>
        {scores.map(row => <tr key={row.algorithm} className={row.algorithm === meta?.preferred ? 'preferred' : ''}>
          <td><strong>{row.label}</strong></td><td>{number(row.mae, 4)}</td><td>{number(row.rmse, 4)}</td><td>{number(row.r2, 4)}</td>
          <td>{number(row.normalized_mae, 4)}</td><td>{number(row.training_seconds, 3)}</td><td>{number(row.inference_ms_per_row, 5)}</td>
        </tr>)}</Table> : <State error={comparison.error} retry={comparison.error ? comparison.refresh : undefined} />}
    </Card>
    {scores && <Card title="Erreurs et références">
      <Bars data={scores.map(row => ({ name: row.label, mae: row.mae, rmse: row.rmse }))}
        keys={['mae', 'rmse']} labels={['MAE', 'RMSE']} unit={units[metric]} /></Card>}
    {meta && <Card title="Diagnostics de prédiction" subtitle="Échantillon d’évaluation reproductible"
      action={<Select label="Algorithme visualisé" value={selected || ''} onChange={setAlgorithm}>
        {Object.entries(meta.labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select>}>
      {points.data ? <div className="two-grid inset"><div><h3>Observé / prédit</h3><Points data={points.data} x="actual" y="predicted"
        xLabel={`Observé (${units[metric]})`} yLabel={`Prédit (${units[metric]})`} /></div>
        <div><h3>Résidus (observé − prédit)</h3><Bars data={residualHistogram(points.data)} /></div></div>
        : <State error={points.error} retry={points.error ? points.refresh : undefined} />}
    </Card>}
    <Playground />
    {meta && <div className="two-grid">
      <Card title="Découpage chronologique" subtitle={`Graine reproductible : ${meta.metadata.seed}`}>
        <Table headers={['Phase', 'Période', 'Dates', 'Lignes']}>
          {Object.entries(meta.metadata.splits).map(([phase, row]) => <tr key={phase}>
            <td>{{ train: 'Entraînement', validation: 'Validation', test: 'Test' }[phase]}</td><td>{row.start} → {row.end}</td>
            <td>{row.dates}</td><td>{number(row.rows, 0)}</td></tr>)}</Table>
        <p className="muted">Variables disponibles hors ligne : {meta.metadata.predictors.join(', ')}.</p>
      </Card>
      <Card title="Importance par permutation" subtitle="Hausse moyenne de l’erreur normalisée en validation">
        <Bars data={meta.importance.map(row => ({ name: row.feature, value: row.importance }))} />
        <p className="muted">Importance prédictive indicative. Les variables corrélées peuvent partager leur contribution.</p></Card>
    </div>}
    <ModelPerformanceReport />
  </>
}
