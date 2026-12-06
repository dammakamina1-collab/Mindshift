import { useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { apiBase, downloadJson, useApi } from './api'
import { ProviderChart } from './Overview'
import { Bars, Card, number, PageTitle, Select, State, Table } from './ui'
import type { ChartData, Feature, Preview, Quality } from './types'

function DatasetPreview() {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('SnapshotDate')
  const [ascending, setAscending] = useState(false)
  const [offset, setOffset] = useState(0)
  const preview = useApi<Preview>(`/dataset/preview?q=${encodeURIComponent(query)}&limit=10&offset=${offset}&sort=${encodeURIComponent(sort)}&ascending=${ascending}`)
  const p = preview.data
  const columns = p?.columns || []
  return <Card title="Aperçu des données nettoyées" subtitle="Chercher par modèle, fournisseur ou identifiant d’API."
    action={<a className="button secondary" href={`${apiBase}/dataset/download`}><Download size={16} /> CSV nettoyé</a>}>
    <div className="toolbar">
      <label className="field"><span>Recherche</span><div className="search"><Search size={17} /><input type="search" value={query}
        onChange={event => { setQuery(event.target.value); setOffset(0) }} placeholder="Ex. Claude" /></div></label>
      <Select label="Trier par" value={sort} onChange={value => { setSort(value); setOffset(0) }}>
        {(p?.columns || ['SnapshotDate', 'Model', 'Company', 'Query Length']).map(column => <option key={column}>{column}</option>)}</Select>
      <button className="button secondary" onClick={() => { setAscending(!ascending); setOffset(0) }}>{ascending ? 'Croissant ↑' : 'Décroissant ↓'}</button>
    </div>
    {p ? <>{p.rows.length ? <Table headers={columns}>{p.rows.map((entry, i) => <tr key={`${offset}-${i}`}>
      {columns.map(column => <td key={column}>{entry[column] ?? '—'}</td>)}</tr>)}</Table> :
      <State empty="Aucune ligne ne correspond à la recherche." />}
      <div className="pagination"><span>{p.total ? offset + 1 : 0}–{Math.min(offset + 10, p.total)} sur {number(p.total, 0)}</span>
        <button aria-label="Page précédente" className="button secondary compact" disabled={offset === 0} onClick={() => setOffset(offset - 10)}><ChevronLeft size={16} /></button>
        <button aria-label="Page suivante" className="button secondary compact" disabled={offset + 10 >= p.total} onClick={() => setOffset(offset + 10)}><ChevronRight size={16} /></button></div>
    </> : <State error={preview.error} retry={preview.error ? preview.refresh : undefined} />}
  </Card>
}

export function DataLab() {
  const quality = useApi<Quality>('/dataset/quality-report')
  const chart = useApi<ChartData>('/dataset/charts')
  const features = useApi<Feature[]>('/dataset/features')
  const [featureMode, setFeatureMode] = useState('retained')
  const q = quality.data, c = chart.data
  const visible = features.data?.filter(row => featureMode === 'all' || row.retained === (featureMode === 'retained'))
  return <>
    <PageTitle title="Data Lab" description="Explorez la source officielle, les choix de nettoyage et la couverture des mesures."
      action={q && <button className="button secondary" onClick={() => downloadJson('ecomind-qualite-donnees.json', q)}><Download size={16} /> Rapport JSON</button>} />
    {q ? <div className="two-grid">
      <Card title="Dimensions et intégrité"><Table headers={['Étape', 'Lignes', 'Colonnes']}>
        <tr><td>Source brute</td><td>{number(q.raw.rows, 0)}</td><td>{q.raw.columns}</td></tr>
        <tr><td>Jeu nettoyé</td><td>{number(q.clean.rows, 0)}</td><td>{q.clean.columns}</td></tr></Table>
        <p className="muted">{q.exact_duplicates_removed} doublon exact retiré · {number(q.conflicting_rows, 0)} lignes en conflit traitées dans la sélection
          · {q.shared_api_ids} identifiants partagés.</p></Card>
      <Card title="Décisions de nettoyage"><ul className="plain-list">
        <li>Valeurs de benchmark manquantes conservées. Les zéros explicites sont conservés.</li>
        <li>Fenêtres de contexte converties en tokens. Les dates et longueurs sont validées.</li>
        <li>Observations atypiques conservées. Colonnes vides : {q.entirely_empty.join(', ')}.</li>
      </ul></Card>
    </div> : <State error={quality.error} retry={quality.error ? quality.refresh : undefined} />}
    {c ? <div className="two-grid">
      <Card title="Données manquantes" subtitle="Pourcentage par benchmark, avant et après nettoyage">
        <Bars data={c.missing.slice(0, 12).map((row, i) => ({ ...row, name: `B${i + 1}` }))} keys={['before', 'after']}
          labels={['Avant', 'Après']} unit="%" />
        <details><summary>Correspondance des benchmarks</summary><ol className="plain-list">
          {c.missing.slice(0, 12).map(row => <li key={row.name}>{row.name} · {row.before} % / {row.after} %</li>)}</ol></details>
      </Card>
      <Card title="Couverture des benchmarks" subtitle="Pourcentage d’observations renseignées"><div className="coverage">
        {c.coverage.map(row => <div key={row.name}><span>{row.name}</span><strong>{number(row.value)} %</strong>
          <progress aria-label={row.name} max={100} value={row.value} /></div>)}</div></Card>
      <Card title="Fournisseurs"><ProviderChart data={c.providers} /></Card>
      <Card title="Chronologie du jeu de données" subtitle="Observations par mois"><Bars data={c.timeline} /></Card>
    </div> : <State error={chart.error} retry={chart.error ? chart.refresh : undefined} />}
    <DatasetPreview />
    <Card title="Sélection et justification" subtitle="Rôle de chaque variable d’origine"
      action={<Select label="Filtrer les variables" value={featureMode} onChange={setFeatureMode}>
        <option value="retained">Retenues</option><option value="excluded">Exclues</option><option value="all">Toutes</option></Select>}>
      {visible ? <Table headers={['Variable', 'Rôle', 'Justification']}>{visible.map(row =>
        <tr key={row.feature}><td><strong>{row.feature}</strong></td><td>{row.role}</td><td>{row.rationale}</td></tr>)}</Table>
        : <State error={features.error} retry={features.error ? features.refresh : undefined} />}
    </Card>
  </>
}
