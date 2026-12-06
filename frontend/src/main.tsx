import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Activity, ArrowUpRight, ChartNoAxesCombined, ChevronRight, Database, FlaskConical, GraduationCap, LayoutDashboard,
  Leaf, Menu, Moon, ScrollText, Sparkles, Sun, X } from 'lucide-react'
import { apiBase, useApi, useStored } from './api'
import { Academy } from './Academy'
import { DataLab } from './DataLab'
import { Finder } from './Finder'
import { Impact } from './Impact'
import { Method } from './Method'
import { ML } from './ML'
import { Overview } from './Overview'
import { Results } from './Results'
import { initial, initialPrefs } from './settings'
import type { FinderRequest, Page, PromptDraft, PromptIntent, Recommendation } from './types'
import './styles.css'

const navigation = [
  { key: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { key: 'finder', label: 'Trouver mon IA', icon: Sparkles },
  { key: 'results', label: 'Recommandation', icon: Leaf },
  { key: 'impact', label: 'Impact environnemental', icon: Activity },
  { key: 'ml', label: 'Machine Learning Lab', icon: FlaskConical },
  { key: 'data', label: 'Data Lab', icon: Database },
  { key: 'academy', label: 'EcoMind Academy', icon: GraduationCap },
  { key: 'method', label: 'Méthodologie & conformité', icon: ScrollText },
] as const
const getPage = () => navigation.find(item => item.key === window.location.hash.slice(1))?.key || 'finder'

function App() {
  const [page, setPage] = useState<Page>(getPage)
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useStored<'light' | 'dark'>('ecomind-theme', 'light')
  const [request, setRequest] = useStored('ecomind-scenario', initial)
  const [prefs, setPrefs] = useStored('ecomind-academy', initialPrefs)
  const [draft, setDraft] = useState<PromptDraft>({ prompt: '', input_type: 'prompt' })
  const [completed, setCompleted] = useStored<{ request: FinderRequest; result: Recommendation; interpretation?: PromptIntent } | null>('ecomind-result', null)
  const health = useApi<{ status: string }>('/health')
  const reduceMotion = useReducedMotion()
  const current = navigation.find(item => item.key === page)!
  const lastRequest = completed?.request || initial
  const result = completed?.result || null
  const status = health.data?.status === 'ok' ? 'API connectée' : health.error ? 'API indisponible' :
    health.data ? 'Données incomplètes' : 'Connexion…'
  useEffect(() => {
    const navigate = () => { setPage(getPage()); setMenuOpen(false); window.scrollTo(0, 0) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', escape)
    return () => { window.removeEventListener('hashchange', navigate); window.removeEventListener('keydown', escape) }
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { document.title = `${current.label} | EcoMind AI` }, [current.label])

  const pages = {
    overview: <Overview />, finder: <Finder request={request} setRequest={setRequest} prefs={prefs} setPrefs={setPrefs} draft={draft} setDraft={setDraft}
      onResult={(input, output, interpretation) => { setCompleted({ request: input, result: output, interpretation }); window.location.hash = 'results' }} />,
    results: <Results result={result} request={lastRequest} interpretation={completed?.interpretation} />, impact: <Impact request={lastRequest} previous={result} />,
    ml: <ML />, data: <DataLab />, academy: <Academy result={result} scenario={lastRequest} prefs={prefs} setPrefs={setPrefs} />, method: <Method />,
  }
  return <>
    <a href="#main-content" className="skip" onClick={event => {
      event.preventDefault(); document.getElementById('main-content')?.focus()
    }}>Aller au contenu</a>
    {menuOpen && <button className="scrim" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`} id="main-navigation">
      <a className="brand" href="#overview" onClick={() => setMenuOpen(false)}><span className="brand-mark"><Leaf size={22} /></span>
        <span>EcoMind <b>AI</b><small>Intelligence durable</small></span></a>
      <button className="mobile-only close-menu icon-button" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu"><X size={20} /></button>
      <nav aria-label="Navigation principale">
        {[['ESPACE DE TRAVAIL', navigation.slice(0, 4)], ['DONNÉES & FORMATION', navigation.slice(4)]].map(([group, entries]) =>
          <div className="nav-group" key={String(group)}><p>{group as string}</p>{(entries as typeof navigation[number][]).map(item =>
            <a key={item.key} href={`#${item.key}`} className={page === item.key ? 'active' : ''}
              onClick={() => setMenuOpen(false)} aria-current={page === item.key ? 'page' : undefined}>
              <item.icon size={17} />{item.label}{page === item.key && <ChevronRight className="nav-arrow" size={15} />}</a>)}</div>)}
      </nav>
      <div className="sidebar-footer"><div className="event-mark"><ChartNoAxesCombined size={17} /></div><div>
        <strong>MindShift 3.0</strong><small>GDSC ENET’Com</small></div></div>
    </aside>
    <div className="shell">
      <header className="topbar"><div className="crumb">
        <button className="mobile-only icon-button" aria-label="Afficher le menu" aria-expanded={menuOpen}
          aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}><Menu size={21} /></button>
        <span>Espace de travail</span><ChevronRight size={14} /><strong>{current.label}</strong></div>
        <div className="top-actions"><a className="api-status" href={`${apiBase.replace(/\/api$/, '')}/docs`} target="_blank" rel="noreferrer">
          <i className={health.data?.status === 'ok' ? 'online' : ''} />{status}<ArrowUpRight size={13} /></a>
          <button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Activer le mode sombre' : 'Activer le mode clair'}>
            {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}</button></div>
      </header>
      <main id="main-content" tabIndex={-1} className="main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={page} className="page-content" initial={{ opacity: reduceMotion ? 1 : .5 }}
            animate={{ opacity: 1 }} exit={{ opacity: reduceMotion ? 1 : .5 }} transition={{ duration: reduceMotion ? 0 : .11 }}>
            {pages[page]}</motion.div>
        </AnimatePresence>
        <footer className="footer"><span>EcoMind AI</span><span>Smarter AI for a greener administration.</span></footer>
      </main>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
