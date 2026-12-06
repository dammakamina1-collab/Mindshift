import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUpRight, BookOpen, GraduationCap, Handshake, PlayCircle, Search } from 'lucide-react'
import { api, useApi } from './api'
import { Preferences } from './Finder'
import { Card, number, PageTitle, Select, State } from './ui'
import type { FinderRequest, LearningPath, Model, Prefs, Recommendation, Resource, Task } from './types'

const formats: Record<string, string> = { course: 'Cours', video: 'Vidéo', documentation: 'Documentation',
  tutorial: 'Tutoriel', workshop: 'Atelier', certification: 'Certification' }
const levels: Record<string, string> = { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' }

function ResourceCard({ item }: { item: Resource }) {
  const Icon = item.type === 'video' ? PlayCircle : item.credential ? GraduationCap : BookOpen
  return <article className="resource-card">
    <div className="resource-top"><div className="icon-tile mint"><Icon size={19} /></div><span>{formats[item.type]}</span></div>
    <h3>{item.title}</h3><p>{item.publisher} · {item.language === 'fr' ? 'Français' : 'Anglais'} · {levels[item.level]}</p>
    <p>{item.price === 'free' ? 'Accès à la ressource gratuit' : item.price === 'regional' ? 'Tarif selon le pays' : 'Tarif non renseigné'}
      {item.minutes != null && ` · ${number(item.minutes, 0)} min`}</p>
    {item.credential && <p>Justificatif officiel : {item.credential}</p>}
    <a href={item.url} target="_blank" rel="noreferrer" className="text-link" aria-label={`Ouvrir ${item.title}`}>Consulter <ArrowUpRight size={15} /></a>
  </article>
}

export function Academy({ result, scenario, prefs, setPrefs }: {
  result: Recommendation | null; scenario: FinderRequest; prefs: Prefs; setPrefs: (prefs: Prefs) => void
}) {
  const resources = useApi<Resource[]>('/learning/resources')
  const models = useApi<Model[]>('/models')
  const tasks = useApi<Task[]>('/tasks')
  const [selection, setSelection] = useState(result?.recommendation?.model || '')
  const [task, setTask] = useState(scenario.task)
  const [path, setPath] = useState<LearningPath | null>(null)
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const chosen = selection || models.data?.[0]?.model || ''
  const filtered = resources.data?.filter(item => (!kind || item.type === kind) &&
    (!query || `${item.title} ${item.publisher} ${item.provider}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) &&
    (prefs.language === 'any' || item.language === prefs.language) && (prefs.level === 'any' || item.level === prefs.level) &&
    (prefs.budget === 'any' || item.price === 'free') && (!prefs.certificate || item.credential))
  async function personalize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { setPath(await api<LearningPath>('/learning/recommend', { ...prefs, model: chosen, task })) }
    catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }
  return <>
    <PageTitle title="EcoMind Academy" description="Apprenez à utiliser votre modèle dans un contexte administratif." />
    <Card className="highlight-card" title="Mon parcours personnalisé" subtitle="Ressources du fournisseur et compétences transférables">
      {models.data && tasks.data ? <form onSubmit={personalize}>
        <div className="fields"><Select label="Modèle" value={chosen} onChange={value => { setSelection(value); setPath(null) }}>
          {models.data.map(model => <option key={model.model}>{model.model}</option>)}</Select>
          <Select label="Tâche" value={task} onChange={value => { setTask(value); setPath(null) }}>
            {tasks.data.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</Select></div>
        <Preferences value={prefs} onChange={value => { setPrefs(value); setPath(null) }} />
        <button className="button primary" disabled={busy}><GraduationCap size={17} />{busy ? 'Recherche…' : 'Créer mon parcours'}</button>
      </form> : <State error={models.error || tasks.error} retry={models.error ? models.refresh : tasks.error ? tasks.refresh : undefined} />}
      {error && <State error={error} />}
      {path && <div className="detail-body"><h3>{path.model} · {path.provider}</h3>
        {path.steps.length ? <ol className="learning-path">{path.steps.map(step => <li key={step.resource.id}>
          <span>{step.step}</span><div><small>{step.reason}</small><ResourceCard item={step.resource} /></div></li>)}</ol>
          : <State empty="Aucune ressource ne correspond à ces préférences. Ajustez vos filtres pour élargir le parcours." />}</div>}
    </Card>
    <Card title="Bibliothèque" subtitle={filtered ? `${filtered.length} ressources · liens officiels vérifiés` : undefined}>
      <div className="toolbar"><label className="field"><span>Recherche</span><div className="search"><Search size={16} />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Titre ou organisme" /></div></label>
        <Select label="Format" value={kind} onChange={setKind}><option value="">Tous</option>{Object.entries(formats).map(([key, value]) =>
          <option key={key} value={key}>{value}</option>)}</Select></div>
      {filtered ? filtered.length ? <div className="resource-grid">{filtered.map(item => <ResourceCard item={item} key={item.id} />)}</div>
        : <State empty="Aucune ressource disponible pour ces filtres." />
        : <State error={resources.error} retry={resources.error ? resources.refresh : undefined} />}
    </Card>
    <Card title="Partenariats futurs" action={<Handshake size={21} />}>
      <p>Pistes à explorer : universités publiques, associations de formation numérique et organismes de formation de la fonction publique.
        Ces collaborations restent à proposer.</p>
    </Card>
  </>
}
