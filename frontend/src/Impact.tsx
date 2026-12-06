import { useState } from 'react'
import type { FormEvent } from 'react'
import { Calculator, Download } from 'lucide-react'
import { api, downloadJson } from './api'
import { CompareAnnual, OutputSavings } from './Results'
import { tokenLabels, tokenOptions } from './settings'
import { AnnualCards, Card, Input, number, PageTitle, Select, State } from './ui'
import type { FinderRequest, Recommendation, Tokens } from './types'

export function Impact({ request, previous }: { request: FinderRequest; previous: Recommendation | null }) {
  const [input, setInput] = useState(request)
  const [result, setResult] = useState(previous)
  const [baseline, setBaseline] = useState('')
  const [recommended, setRecommended] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const models = result && (input.output_tokens == null || input.output_tokens === result.tokens)
    ? [...new Set(result.candidates.map(row => row.model))].sort() : []
  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      setResult(await api<Recommendation>('/simulate-impact', { ...input, baseline_model: baseline || null,
        recommended_model: recommended || null }))
    } catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }
  return <>
    <PageTitle title="Impact environnemental" description="Projetez l’empreinte de vos requêtes et comparez deux variantes admissibles."
      action={result && <button className="button secondary" onClick={() => downloadJson('ecomind-impact.json', result)}><Download size={16} /> Export JSON</button>} />
    <Card title="Paramètres de simulation" subtitle={previous ? 'Les exigences du dernier scénario sont conservées.' : 'Simulation initiale : analyse municipale.'}>
      <form onSubmit={calculate}><div className="fields three">
        <Input label="Employés" value={input.employees} onChange={employees => setInput({ ...input, employees })} min={1} max={1000000} />
        <Input label="Demandes / employé / jour" value={input.daily_requests} onChange={daily_requests => setInput({ ...input, daily_requests })}
          min={.1} max={10000} step={.1} />
        <Input label="Jours travaillés / an" value={input.working_days} onChange={working_days => setInput({ ...input, working_days })} min={1} max={366} />
        <Select label="Budget de sortie" value={input.output_tokens ?? ''} onChange={value => {
          setInput({ ...input, output_tokens: value ? Number(value) as Tokens : null }); setBaseline(''); setRecommended('')
        }}><option value="">Automatique</option>{tokenOptions.map(n => <option key={n} value={n}>{tokenLabels[n]} · {n}</option>)}</Select>
        <Select label="Modèle de référence" value={baseline} onChange={setBaseline}>
          <option value="">Meilleure qualité admissible</option>{models.map(name => <option key={name}>{name}</option>)}</Select>
        <Select label="Variante comparée" value={recommended} onChange={setRecommended}>
          <option value="">Recommandation Pareto</option>{models.map(name => <option key={name}>{name}</option>)}</Select>
      </div><button className="button primary" disabled={busy}><Calculator size={17} /> {busy ? 'Calcul en cours…' : 'Simuler l’impact'}</button></form>
    </Card>
    {error && <State error={error} />}
    {result?.annual && result.recommendation ? <>
      <div className="section-title"><h2>{number(result.annual_requests, 0)} requêtes annuelles</h2><span>{result.tokens} tokens · {result.cohort.snapshot}</span></div>
      <AnnualCards annual={result.annual} /><CompareAnnual annual={result.annual}
        labels={[(result.simulation_baseline || result.strategies.quality_first).model, result.recommendation.model]} />
      <OutputSavings value={result.output_comparison} />
    </> : <State empty={result?.explanation || 'Lancez une simulation pour afficher une comparaison.'} />}
    <Card title="Unités et hypothèses"><p>Le volume annuel est le produit des effectifs, des requêtes quotidiennes par employé et des jours travaillés.
      L’empreinte annuelle multiplie chaque estimation unitaire par ce volume, puis convertit Wh en kWh, gCO₂e en kgCO₂e et mL en litres.
      Une économie négative indique une hausse. Les estimations supposent un volume et des conditions d’inférence constants.</p></Card>
  </>
}
