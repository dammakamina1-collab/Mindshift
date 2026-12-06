import { ArrowUpRight, ClipboardCheck, Database, GitBranch, Leaf } from 'lucide-react'
import { useApi } from './api'
import { Card, number, PageTitle, State, Table } from './ui'
import type { MLEvidence, Resource, Summary } from './types'

export function Method() {
  const stats = useApi<Summary>('/dataset/summary')
  const ml = useApi<MLEvidence>('/ml/metrics')
  const resources = useApi<Resource[]>('/learning/resources')
  const checks = [['Dépôt GitHub accessible au jury', 'Publication à effectuer'], ['README avec reproduction', 'Préparé'],
    ['Dépendances et licence', 'Préparées'], ['Prototype fonctionnel', 'Démonstration locale'],
    ['Démo enregistrée', 'Enregistrement à effectuer'], ['Présentation remise', 'Dépôt à effectuer'],
    ['Qualité, performance et environnement', 'Couvert'], ['Jeu de données officiel', 'Utilisé']]
  return <>
    <PageTitle title="Méthodologie & conformité" description="Sources, hypothèses et éléments de présélection pour le jury MindShift 3.0." />
    <div className="two-grid">
      <Card title="Objectif du défi" action={<Leaf size={21} />}><p>Aider les administrations tunisiennes à choisir une variante de LLM
        adaptée aux tâches courantes en tenant compte de la rapidité, de la qualité minimale et de trois impacts environnementaux.</p>
        <p>Publics : municipalités, ministères, agences, universités publiques, administrations hospitalières et agents publics.</p></Card>
      <Card title="Architecture" action={<GitBranch size={21} />}><p>CSV officiel → nettoyage Pandas → rapports et régressions scikit-learn →
        API FastAPI → application React. Le moteur de décision utilise les observations comparables et le catalogue Academy est chargé indépendamment.</p>
        <p>L’inférence charge les modèles entraînés hors ligne. Les catégories Excel, PDF, Word et Simple Prompt déterminent les tâches.</p></Card>
    </div>
    <Card title="Données et variables" action={<Database size={21} />}>
      {stats.data ? <p>{number(stats.data.raw.rows, 0)} lignes, {stats.data.raw.columns} colonnes brutes et {stats.data.clean.columns} variables retenues
        entre le {stats.data.first_snapshot} et le {stats.data.last_snapshot}. Les longueurs 300, 1 000, 1 500 et 2 000 décrivent des tokens générés.</p>
        : <State error={stats.error} retry={stats.error ? stats.refresh : undefined} />}
      <p>L’identification préserve le nom de variante et l’instantané. Les projections, équivalences, cibles et paramètres de performance
        sont écartés des prédicteurs. Les benchmarks absents restent manquants.</p>
      <a className="text-link" href="#data">Voir le rapport de données <ArrowUpRight size={16} /></a>
    </Card>
    <div className="two-grid">
      <Card title="Évaluation de la régression">
        <p>Découpage des dates 70 / 15 / 15. Choix sur la MAE moyenne normalisée par les moyennes d’entraînement.
          Test final sur les dates les plus récentes. Comparaison avec DummyRegressor et la dernière observation d’entraînement.</p>
        {ml.data && <p>Prédicteur retenu : <strong>{ml.data.labels[ml.data.preferred]}</strong>.</p>}
        <a className="text-link" href="#ml">Voir les résultats <ArrowUpRight size={16} /></a></Card>
      <Card title="Référence de décision et succès">
        <p>Référence : meilleure qualité parmi les variantes qui passent les mêmes seuils, pour la même date et le même budget.
          Le front de Pareto minimise énergie, carbone et eau. Les poids départagent les variantes non dominées.</p>
        <p>Indicateurs : couverture des benchmarks, respect des contraintes, taux de faisabilité et économies signées par rapport à la référence.</p>
      </Card>
    </div>
    <Card title="Calculs et limites scientifiques">
      <p>Impact annuel = impact unitaire × effectifs × requêtes quotidiennes × jours travaillés ÷ 1 000.
        Économie relative = (référence − recommandation) ÷ référence, exprimée en pourcentage.</p>
      <p>Les empreintes du fichier sont modélisées. La pertinence des benchmarks varie selon les modèles et les dates.
        Le score est une mesure relative de capacité. La précision administrative, l’infrastructure tunisienne réelle et la généralisation aux variantes inédites restent à mesurer.</p>
    </Card>
    <Card title="Sources externes" subtitle="Métadonnées pédagogiques conservées dans le deuxième jeu de données">
      {resources.data ? <div className="source-links">{Object.entries(Object.fromEntries(resources.data.map(resource => [resource.publisher, resource.url])))
        .map(([publisher, url]) => <a key={publisher} target="_blank" rel="noreferrer" href={url}>{publisher} <ArrowUpRight size={14} /></a>)}</div>
        : <State error={resources.error} retry={resources.error ? resources.refresh : undefined} />}
    </Card>
    <Card title="Présélection" action={<ClipboardCheck size={21} />}><Table headers={['Critère officiel', 'État']}>
      {checks.map(([criterion, status]) => <tr key={criterion}><td>{criterion}</td><td>{status}</td></tr>)}
    </Table></Card>
  </>
}
