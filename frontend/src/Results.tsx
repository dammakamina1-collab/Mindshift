import { useState } from 'react'
import { ArrowRight, Check, Copy, Download, GraduationCap, Leaf, Sparkles } from 'lucide-react'
import { downloadJson } from './api'
import { complexity, inputs } from './settings'
import { AnnualCards, Bars, Card, MetricTabs, metricNames, metrics, number, PageTitle, Points, Select, State, Table, units } from './ui'
import type { Annual, Candidate, FinderRequest, Metric, PromptIntent, Recommendation } from './types'

export const strategyNames: Record<string, string> = { quality_first: 'Référence qualité', weighted: 'Score multicritère', pareto: 'Optimisation Pareto' }

export function CompareAnnual({ annual, labels }: { annual: Annual; labels?: string[] }) {
  const [metric, setMetric] = useState<Metric>('energy')
  const row = annual[metric]
  return <Card title="Comparaison annuelle" subtitle={`${metricNames[metric]} en ${row.unit}`} action={<MetricTabs value={metric} onChange={setMetric} />}>
    <Bars data={[{ name: labels?.[0] || 'Référence', value: row.baseline },
      { name: labels?.[1] || 'Recommandation', value: row.recommendation }]} unit={row.unit} height={220} />
  </Card>
}

export function OutputSavings({ value }: { value: Recommendation['output_comparison'] }) {
  return <Card title="Effet du budget de sortie" subtitle={value ? `Même variante et même date (${value.snapshot})` : undefined}>
    {value ? <Table headers={['Indicateur', `${value.longer_tokens} tokens`, `${value.shorter_tokens} tokens`, 'Économie']}>
      {metrics.map(metric => { const row = value.annual[metric]; return <tr key={metric}><td>{metricNames[metric]}</td>
        <td>{number(row.baseline, 3)} {row.unit}</td><td>{number(row.recommendation, 3)} {row.unit}</td>
        <td>{number(row.absolute_savings, 3)} {row.unit} · {number(row.percent_savings, 1)} %</td></tr> })}
    </Table> : <State empty="Aucun budget supérieur comparable pour cette variante à la même date." />}
  </Card>
}

function CandidateTable({ candidates }: { candidates: Candidate[] }) {
  const [order, setOrder] = useState<'quality' | 'environmental_score' | 'latency'>('environmental_score')
  const sorted = [...candidates].sort((a, b) => order === 'latency' ? a.latency - b.latency : b[order] - a[order])
  return <Card title="Variante et alternatives" subtitle="Jusqu’à trois alternatives admissibles"
    action={<Select label="Trier par" value={order} onChange={v => setOrder(v as typeof order)}>
      <option value="environmental_score">Score environnemental</option><option value="quality">Qualité</option><option value="latency">Latence</option>
    </Select>}>
    <Table headers={['Modèle', 'Qualité / 100', 'Latence', 'Débit', 'Wh', 'gCO₂e', 'mL', 'Front de Pareto']}>
      {sorted.map(row => <tr key={`${row.model}-${row.host}`}><td><strong>{row.model}</strong><small>{row.provider} · {row.host}</small></td>
        <td>{number(row.quality, 1)}</td><td>{number(row.latency)} s</td><td>{number(row.throughput)} t/s</td>
        {metrics.map(metric => <td key={metric}>{number(row.impact[metric], 4)}</td>)}<td>{row.pareto ? 'Oui' : 'Non'}</td></tr>)}
    </Table>
  </Card>
}

export function Results({ result, request, interpretation }: { result: Recommendation | null; request: FinderRequest; interpretation?: PromptIntent }) {
  const [copy, setCopy] = useState('')
  const [metric, setMetric] = useState<Metric>('energy')
  const action = result && <button className="button secondary" onClick={() => downloadJson('ecomind-recommandation.json', result)}>
    <Download size={17} /> Export JSON</button>
  if (!result) return <><PageTitle title="Recommandation" description="Consultez le résultat de votre dernier scénario." />
    <Card><State empty="Aucune analyse effectuée." /><a className="button primary" href="#finder">Configurer un scénario <ArrowRight size={16} /></a></Card></>
  const optimal = result.recommendation
  return <>
    <PageTitle title="Recommandation" description={result.token_reason} action={action} />
    {interpretation && <Card className="prompt-interpretation">
      <div className="section-title"><div>
        <h2>{interpretation.source === 'text_similarity' ? 'Tâche détectée' : 'Tâche proposée selon le support'} · {interpretation.label}</h2>
        <p className="muted">{inputs[request.input_type].name} · Complexité {complexity[interpretation.complexity].toLocaleLowerCase('fr')}</p>
      </div><a className="text-link" href="#finder">Modifier la demande</a></div>
      <details><summary>Seuils appliqués automatiquement</summary>
        <p>Qualité ≥ {request.min_quality}/100 · Premier token ≤ {request.max_latency} s · Débit ≥ {request.min_throughput} tokens/s.</p>
      </details>
    </Card>}
    {optimal ? <>
      <section className="result-hero">
        <div>
          <span className="hero-caption"><Sparkles size={14} /> RECOMMANDATION ECO MIND</span>
          <h2>{optimal.model}</h2><p>{optimal.provider} · {optimal.host} · {optimal.snapshot}</p>
        </div>
        <div className="result-check"><Check size={17} /> Contraintes satisfaites</div>
      </section>
      <div className="result-strip">
        {[['Adéquation qualité', `${number(optimal.quality, 1)} / 100`], ['Benchmarks couverts', `${optimal.benchmark_coverage} / ${optimal.benchmark_total}`],
          ['Premier token', `${number(optimal.latency)} s`], ['Génération', `${number(optimal.throughput)} t/s`],
          ['Tokens de sortie', number(result.tokens, 0)], ['Score environnemental', `${number(optimal.environmental_score, 1)} / 100`]]
          .map(([name, value]) => <div key={name}><span>{name}</span><strong>{value}</strong></div>)}
      </div>
      <Card title="Justification et empreinte par requête" subtitle={`Estimation du jeu officiel · ${optimal.api_id} · ${optimal.hardware}`}>
        <p>{result.explanation}</p><div className="mini-metrics">{metrics.map(item => <div key={item}><span>{metricNames[item]}</span>
          <strong>{number(optimal.impact[item], 4)} {units[item]}</strong>
          <small>Écart-type du jeu de données : {number(optimal.uncertainty[item], 4)} {units[item]}</small></div>)}</div>
        <details><summary>Benchmarks et couverture de référence</summary>
          <ul className="plain-list">{Object.entries(result.cohort.benchmark_reference_coverage).map(([key, count]) =>
            <li key={key}>{key} · {count}/{result.cohort.observations} disponibles
              {result.cohort.benchmarks_used.includes(key) ? ` · valeur modèle ${number(optimal.benchmarks[key])}` : ' · écarté'}</li>)}</ul>
        </details>
        <div className="button-row"><a className="button primary" href="#impact"><Leaf size={17} /> Comparer l’impact</a>
          <a className="button secondary" href="#academy"><GraduationCap size={17} /> Apprendre à utiliser cette IA</a></div>
      </Card>
      {result.annual && <><div className="section-title"><h2>Impact annuel estimé</h2><span>{number(result.annual_requests, 0)} requêtes</span></div>
        <AnnualCards annual={result.annual} /><CompareAnnual annual={result.annual} /></>}
      <CandidateTable candidates={[optimal, ...result.alternatives]} />
      <div className="two-grid">
        <Card title="Stratégies de recommandation" subtitle="Même population, mêmes contraintes">
          <div className="strategy-list">{Object.entries(result.strategies).map(([key, row]) =>
            <div key={key}><span>{strategyNames[key]}</span><strong>{row.model}</strong><small>{number(row.quality, 1)} / 100 · {number(row.impact.energy, 4)} Wh</small></div>)}</div>
        </Card>
        <Card title="Qualité et front de Pareto" subtitle="Les points bleus sont non dominés sur les trois impacts"
          action={<MetricTabs value={metric} onChange={setMetric} />}>
          <Points data={result.candidates.filter(row => !row.pareto).map(row => ({ name: row.model, x: row.quality, y: row.impact[metric] }))}
            extra={result.candidates.filter(row => row.pareto).map(row => ({ name: row.model, x: row.quality, y: row.impact[metric] }))}
            x="x" y="y" xLabel="Adéquation qualité / 100" yLabel={units[metric]} />
        </Card>
      </div>
    </> : <Card title="Aucun modèle admissible">
      <State empty={result.explanation} /><p>{result.cohort.observations} observations du {result.cohort.snapshot} pour {result.tokens} tokens.
        Qualité : {result.cohort.quality_pass} · Performance : {result.cohort.performance_pass} · Impact disponible : {result.cohort.impact_available}.</p>
      <a className="button primary" href="#finder">Revoir mes contraintes <ArrowRight size={16} /></a></Card>}
    <Card title="Invite optimisée" subtitle={`Objectif : ${result.tokens} tokens générés`}
      action={<button className="button secondary" onClick={async () => {
        try { await navigator.clipboard.writeText(result.prompt); setCopy('Copié') }
        catch { setCopy('Sélectionnez le texte pour le copier.') }
      }}><Copy size={16} /> Copier</button>}>
      <pre>{result.prompt}</pre>{copy && <p role="status">{copy}</p>}
    </Card>
  </>
}
