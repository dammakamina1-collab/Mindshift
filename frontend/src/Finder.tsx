import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react'
import { api, useApi } from './api'
import { complexity, examples, initial, initialPrefs, inputs, organizations, tokenLabels, tokenOptions } from './settings'
import { Card, Input, PageTitle, Select, State, metricIcons, metricNames, metrics, number } from './ui'
import type { FinderRequest, InputType, Prefs, PromptDraft, PromptIntent, PromptRecommendation, Recommendation, Task, Tokens } from './types'

type AdvancedProps = {
  request: FinderRequest; setRequest: (value: FinderRequest) => void; prefs: Prefs; setPrefs: (value: Prefs) => void
  onResult: (request: FinderRequest, result: Recommendation, interpretation?: PromptIntent) => void
}

const quickExamples: Record<InputType, string> = {
  prompt: 'Explique-moi comment suivre les demandes des citoyens dans ma commune.',
  excel: 'Analyse les dépenses par service dans mon tableau et indique les écarts importants.',
  pdf: 'Résume le rapport en cinq points et indique les principales décisions.',
  word: 'Rédige une lettre administrative pour confirmer la réception d’une demande.',
}

const defaultTasks: Record<InputType, string> = { excel: 'data_analysis', pdf: 'summary', word: 'draft', prompt: 'question' }

export function Finder({ draft, setDraft, ...props }: AdvancedProps & {
  draft: PromptDraft; setDraft: (value: PromptDraft) => void
}) {
  const [advanced, setAdvanced] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const example = quickExamples[draft.input_type]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const prompt = draft.prompt.trim()
    if (prompt.length < 5) {
      setError('Décrivez votre demande en au moins cinq caractères.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const reply = await api<PromptRecommendation>('/recommend-prompt', { prompt, input_type: draft.input_type })
      props.onResult(reply.request, reply.result, reply.interpretation)
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (advanced) return <>
    <div><button type="button" className="button subtle" onClick={() => setAdvanced(false)}>
      <ArrowLeft size={16} /> Revenir à la demande simple
    </button></div>
    <AdvancedFinder {...props} />
  </>

  return <div className="quick-finder">
    <PageTitle title="Trouver mon IA optimale" description="Décrivez ce que vous voulez faire et indiquez le type de fichier prévu." />
    <Card className="quick-finder-card">
      <form onSubmit={submit}>
        <fieldset className="quick-finder-fields" disabled={busy}>
          <label className="field" htmlFor="quick-prompt">Votre demande</label>
          <textarea id="quick-prompt" placeholder={example} value={draft.prompt} maxLength={4000} minLength={5} required rows={5}
            onChange={event => setDraft({ ...draft, prompt: event.target.value })} />
          <button className="text-link example-link" type="button" onClick={() => setDraft({ ...draft, prompt: example })}>
            Utiliser un exemple
          </button>
          <fieldset><legend>Type de fichier prévu</legend>
            <div className="input-cards quick-input-cards">
              {Object.entries(inputs).map(([key, option]) =>
                <button key={key} type="button" aria-pressed={draft.input_type === key}
                  onClick={() => setDraft({ ...draft, input_type: key as InputType })}>
                  <option.icon size={19} />
                  <strong>{key === 'prompt' ? 'Aucun fichier' : option.name}</strong>
                </button>)}
            </div>
            <p className="muted help">Le type de fichier aide à identifier la tâche.</p>
          </fieldset>
        </fieldset>
        {error && <State error={error} />}
        <div className="form-actions quick-actions">
          <button type="button" className="button subtle" disabled={busy} onClick={() => setAdvanced(true)}>Réglages avancés</button>
          <button type="submit" className="button primary" disabled={busy}>
            <Sparkles size={17} /> {busy ? 'Analyse en cours…' : 'Recommander une IA'}
          </button>
        </div>
      </form>
    </Card>
  </div>
}

export function Preferences({ value, onChange }: { value: Prefs; onChange: (value: Prefs) => void }) {
  return <div className="fields">
    <Select label="Langue des ressources" value={value.language} onChange={language => onChange({ ...value, language: language as Prefs['language'] })}>
      <option value="any">Toutes</option><option value="fr">Français</option><option value="en">Anglais</option></Select>
    <Select label="Niveau" value={value.level} onChange={level => onChange({ ...value, level: level as Prefs['level'] })}>
      <option value="any">Tous</option><option value="beginner">Débutant</option><option value="intermediate">Intermédiaire</option>
      <option value="advanced">Avancé</option></Select>
    <Select label="Budget de formation" value={value.budget} onChange={budget => onChange({ ...value, budget: budget as Prefs['budget'] })}>
      <option value="any">Indifférent</option><option value="free">Accès gratuit vérifié</option></Select>
    <label className="check"><input type="checkbox" checked={value.certificate}
      onChange={event => onChange({ ...value, certificate: event.target.checked })} /> Certification ou badge</label>
  </div>
}

function AdvancedFinder({ request, setRequest, prefs, setPrefs, onResult }: AdvancedProps) {
  const tasks = useApi<Task[]>('/tasks')
  const [stage, setStage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const steps = ['Votre usage', 'Qualité et impact', 'Volume et formation']
  const patch = <K extends keyof FinderRequest>(key: K, value: FinderRequest[K]) => setRequest({ ...request, [key]: value })
  const available = tasks.data?.filter(task => task.inputs.includes(request.input_type)) || []
  const annual = request.employees * request.daily_requests * request.working_days
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (stage < 2) { setStage(stage + 1); return }
    setBusy(true)
    setError('')
    try { onResult(request, await api<Recommendation>('/recommend', request)) }
    catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }
  return <>
    <PageTitle title="Trouver mon IA optimale" description="Définissez une tâche et ses seuils pour trouver le meilleur compromis." />
    <div className="example-row"><span>Scénarios</span>{examples.map(example => <button type="button" key={example.label}
      className="button secondary compact" disabled={busy} onClick={() => { setRequest({ ...initial, ...example.fields }); setStage(0); setError('') }}>
      {example.label}</button>)}</div>
    {!tasks.data ? <State error={tasks.error} retry={tasks.error ? tasks.refresh : undefined} /> : <div className="form-layout">
      <Card title={steps[stage]} subtitle="Configuration du scénario administratif"
        action={<button className="button subtle compact" type="button" disabled={busy} onClick={() => {
          setStage(0); setRequest(initial); setPrefs(initialPrefs); setError('')
        }}><RotateCcw size={15} /> Réinitialiser</button>}>
        <ol className="steps">{steps.map((name, i) => <li key={name} className={stage === i ? 'current' : stage > i ? 'done' : ''}
          aria-current={stage === i ? 'step' : undefined}><span>{stage > i ? <Check size={14} /> : i + 1}</span>{name}</li>)}</ol>
        <form onSubmit={submit}>
          {stage === 0 && <div className="stack">
            <Select label="Organisation" value={request.organization} onChange={value => patch('organization', value)}>
              {Object.entries(organizations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select>
            <fieldset><legend>Type d’entrée</legend><div className="input-cards">{Object.entries(inputs).map(([key, option]) =>
              <button type="button" key={key} aria-pressed={request.input_type === key} onClick={() => {
                const next = key as InputType
                setRequest({ ...request, input_type: next, task: defaultTasks[next] })
              }}><option.icon size={21} /><strong>{option.name}</strong><small>{option.subtitle}</small></button>)}</div>
              <p className="muted help">Le type d’entrée sert à sélectionner une tâche. Aucun document à joindre.</p></fieldset>
            <div className="fields"><Select label="Tâche administrative" value={request.task} onChange={value => patch('task', value)}>
              {available.map(task => <option key={task.id} value={task.id}>{task.label}</option>)}</Select>
              <Select label="Complexité" value={request.complexity} onChange={value => patch('complexity', value as FinderRequest['complexity'])}>
                {Object.entries(complexity).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select></div>
          </div>}
          {stage === 1 && <div className="stack">
            <div className="fields"><Input label="Qualité minimale / 100" value={request.min_quality} onChange={v => patch('min_quality', v)} min={0} max={100} />
              <Input label="Délai maximal avant la réponse (s)" value={request.max_latency} onChange={v => patch('max_latency', v)} min={.001} max={600} step={.001} />
              <Input label="Débit minimal (tokens/s)" value={request.min_throughput} onChange={v => patch('min_throughput', v)} min={0} max={1000} />
              <Select label="Budget de tokens générés" value={request.output_tokens ?? ''} onChange={v => patch('output_tokens', v ? Number(v) as Tokens : null)}>
                <option value="">Automatique</option>{tokenOptions.map(n => <option key={n} value={n}>{tokenLabels[n]} · {n}</option>)}
              </Select></div>
            <fieldset><legend>Priorités environnementales</legend>{metrics.map(metric => {
              const key = `${metric}_priority` as const
              const Icon = metricIcons[metric]
              return <label key={metric} className="slider"><span><Icon size={17} /> {metricNames[metric]} <span className="range-value">{request[key]} / 10</span></span>
                <input type="range" min={0} max={10} value={request[key]} onChange={event => patch(key, event.target.valueAsNumber)} /></label>
            })}</fieldset>
            <details><summary>Priorités de la stratégie pondérée</summary><div className="fields detail-body">
              {([['quality_weight', 'Qualité'], ['performance_weight', 'Performance'], ['sustainability_weight', 'Durabilité']] as const)
                .map(([key, label]) => <Input key={key} label={label} value={request[key]} onChange={v => patch(key, v)} min={0} max={1} step={.05} />)}
            </div></details>
          </div>}
          {stage === 2 && <div className="stack"><div className="fields">
            <Input label="Nombre d’employés" value={request.employees} onChange={v => patch('employees', v)} min={1} max={1000000} />
            <Input label="Demandes / employé / jour" value={request.daily_requests} onChange={v => patch('daily_requests', v)} min={.1} max={10000} step={.1} />
            <Input label="Jours travaillés / an" value={request.working_days} onChange={v => patch('working_days', v)} min={1} max={366} />
          </div><div><h3>Préférences de formation</h3><Preferences value={prefs} onChange={setPrefs} /></div></div>}
          {error && <State error={error} />}
          <div className="form-actions">{stage > 0 && <button className="button secondary" type="button" disabled={busy}
            onClick={() => setStage(stage - 1)}><ArrowLeft size={16} /> Retour</button>}
            <button className="button primary" type="submit" disabled={busy}>{stage === 2 ? <Sparkles size={17} /> : null}
              {busy ? 'Calcul en cours…' : stage === 2 ? 'Trouver mon IA optimale' : 'Continuer'}<ArrowRight size={17} /></button></div>
        </form>
      </Card>
      <Card className="sticky-card" title="Récapitulatif" action={<SlidersHorizontal size={19} />}>
        <dl className="summary-list"><dt>Organisation</dt><dd>{organizations[request.organization as keyof typeof organizations]}</dd>
          <dt>Entrée</dt><dd>{inputs[request.input_type].name}</dd>
          <dt>Tâche</dt><dd>{available.find(task => task.id === request.task)?.label}</dd>
          <dt>Complexité</dt><dd>{complexity[request.complexity]}</dd>
          <dt>Qualité minimale</dt><dd>{number(request.min_quality)} / 100</dd>
          <dt>Latence maximale</dt><dd>{number(request.max_latency)} s</dd>
          <dt>Débit minimal</dt><dd>{number(request.min_throughput)} t/s</dd>
          <dt>Sortie</dt><dd>{request.output_tokens ?? 'Automatique'}</dd>
          <dt>Électricité / Carbone / Eau</dt><dd>{request.energy_priority} / {request.carbon_priority} / {request.water_priority}</dd>
          <dt>Demandes annuelles</dt><dd>{Number.isFinite(annual) ? number(annual, 0) : '—'}</dd>
        </dl>
      </Card>
    </div>}
  </>
}
