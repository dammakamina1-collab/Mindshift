import { useState } from 'react'
import { useApi } from './api'
import { Bars, Card, MetricTabs, metricNames, metrics, number, Select, State, Table, units } from './ui'
import type { Metric, Scores } from './types'

type Predictor = {
  algorithm: string; label: string; baseline: boolean; validation_nmae: number; test_nmae: number;
  training_seconds: number; inference_ms_per_row: number; test_targets: Record<Metric, Scores>;
}
type VariantResult = {
  model: string; provider: string;
  targets: Partial<Record<Metric, Omit<Scores, 'r2'> & { rows: number; r2: number | null }>>;
}
type PerformanceReport = {
  algorithms: Predictor[]; best_overall: string; best_learned: string; fastest_overall: string; fastest_learned: string;
  catalog_algorithm: string; catalog: VariantResult[]; validation_rows: number; test_rows: number;
}

function PredictorDiagnostics({ predictors }: { predictors: Predictor[] }) {
  return <Card title="Forces et limites des prédicteurs" subtitle="Mesures sur le test final, par cible">
    {predictors.map(predictor => {
      const targetRanks = metrics.map(target => ({
        target,
        rank: 1 + predictors.filter(other => other.test_targets[target].normalized_mae < predictor.test_targets[target].normalized_mae).length,
        score: predictor.test_targets[target],
      })).sort((a, b) => a.rank - b.rank)
      const bestRank = targetRanks[0].rank
      const worstRank = targetRanks[targetRanks.length - 1].rank
      const targetLabels = (rank: number) => targetRanks.filter(item => item.rank === rank)
        .map(({ target }) => metricNames[target].toLowerCase()).join(', ')
      const speedRank = 1 + predictors.filter(other => other.inference_ms_per_row < predictor.inference_ms_per_row).length
      return <details key={predictor.algorithm}>
        <summary>{predictor.label}</summary>
        <p className="detail-body">{bestRank === worstRank
          ? `Rang ${bestRank}/${predictors.length} sur chacune des trois cibles en MAE normalisée.`
          : `Meilleur classement en ${targetLabels(bestRank)} (${bestRank}/${predictors.length}).
            Classement le plus faible en ${targetLabels(worstRank)} (${worstRank}/${predictors.length}).`}
          {' '}Vitesse d’inférence au rang {speedRank}/{predictors.length}.</p>
        {predictor.algorithm === 'last_known' && <p>Cette référence réutilise une observation historique pour les configurations connues.</p>}
        {predictor.algorithm === 'dummy' && <p>Cette référence prédit la moyenne d’entraînement pour chaque cible.</p>}
        <div className="detail-body"><Table headers={['Cible', 'MAE', 'RMSE', 'R²', 'MAE norm.', 'Rang MAE norm.']}>
          {targetRanks.map(({ target, rank, score }) => <tr key={target}>
            <td>{metricNames[target]} ({units[target]})</td>
            <td>{number(score.mae, 4)}</td><td>{number(score.rmse, 4)}</td><td>{number(score.r2, 4)}</td>
            <td>{number(score.normalized_mae, 5)}</td><td>{rank}</td>
          </tr>)}
        </Table></div>
      </details>
    })}
  </Card>
}

function VariantDiagnostics({ targets }: { targets: VariantResult['targets'] }) {
  const results = metrics.flatMap(metric => targets[metric] ? [{ metric, error: targets[metric].normalized_mae }] : [])
    .sort((a, b) => a.error - b.error)
  const first = results[0]
  const last = results[results.length - 1]
  return <details>
    <summary>Profil d’erreur</summary>
    {first.error === last.error ? <p>MAE normalisée identique pour les cibles évaluées.</p> :
      <p>L’erreur normalisée du prédicteur est la plus faible en {metricNames[first.metric].toLowerCase()} ({number(first.error, 5)})
        {' '}et la plus élevée en {metricNames[last.metric].toLowerCase()} ({number(last.error, 5)}).</p>}
  </details>
}

export function ModelPerformanceReport() {
  const [estimator, setEstimator] = useState('')
  const [metric, setMetric] = useState<Metric>('energy')
  const report = useApi<PerformanceReport>('/ml/performance-report')
  const filtered = useApi<PerformanceReport>(estimator ? `/ml/performance-report?algorithm=${encodeURIComponent(estimator)}` : null)
  const data = filtered.data || report.data
  if (!data) return <Card title="OPTIMA"><State error={report.error} retry={report.error ? report.refresh : undefined} /></Card>

  const predictors = data.algorithms
  const best = predictors.find(row => row.algorithm === data.best_learned)!
  const overall = predictors.find(row => row.algorithm === data.best_overall)!
  const fastest = predictors.find(row => row.algorithm === data.fastest_learned)!
  const fastestOverall = predictors.find(row => row.algorithm === data.fastest_overall)!
  const catalog = estimator ? filtered.data?.catalog : data.catalog
  const catalogCount = catalog?.filter(row => row.targets[metric]).length
  return <>
    <Card title="OPTIMA" subtitle="Rapport de performance des prédicteurs environnementaux">
      <p>Le classement utilise la MAE normalisée moyenne croissante sur les trois cibles en validation.
        Le test final mesure la performance après sélection. Les prédicteurs partagent
        {' '}{number(data.validation_rows, 0)} observations de validation et {number(data.test_rows, 0)} observations de test.</p>
      <p>L’accuracy, la précision, le rappel, le score F1 et la matrice de confusion sont inapplicables ici.
        Les cibles sont des mesures continues d’énergie, de carbone et d’eau. Les benchmarks des LLM décrivent un autre type d’évaluation.</p>
      <div className="detail-body"><Table headers={['Rang', 'Prédicteur', 'MAE norm. validation', 'MAE norm. test', 'Entraîn. ou préparation (s)', 'Inférence test (ms/ligne)']}>
        {predictors.map((row, index) => <tr key={row.algorithm} className={row.algorithm === best.algorithm ? 'preferred' : ''}>
          <td>{index + 1}</td><td><strong>{row.label}</strong><small>{row.baseline ? 'Référence' : 'Régression apprise'}</small></td>
          <td>{number(row.validation_nmae, 5)}</td><td>{number(row.test_nmae, 5)}</td>
          <td>{number(row.training_seconds, 3)}</td><td>{number(row.inference_ms_per_row, 5)}</td>
        </tr>)}
      </Table></div>
    </Card>
    <div className="two-grid">
      <Card title="Erreur par prédicteur" subtitle="MAE normalisée moyenne sur les trois cibles">
        <Bars data={predictors.map(row => ({ name: row.label, validation: row.validation_nmae, test: row.test_nmae }))}
          keys={['validation', 'test']} labels={['Validation', 'Test final']} />
      </Card>
      <Card title="Vitesse d’inférence" subtitle="Temps moyen mesuré par ligne du test final">
        <Bars data={[...predictors].sort((a, b) => a.inference_ms_per_row - b.inference_ms_per_row)
          .map(row => ({ name: row.label, value: row.inference_ms_per_row }))} unit="ms/ligne" labels={['Inférence']} />
      </Card>
    </div>
    <PredictorDiagnostics predictors={predictors} />
    <Card title="Évaluation par variante du catalogue" subtitle={catalog && `${catalogCount} variantes mesurées en test sur ${catalog.length} dans le catalogue`}>
      <div className="toolbar">
        <Select label="Prédicteur par variante" value={estimator || data.catalog_algorithm} onChange={setEstimator}>
          {predictors.map(row => <option key={row.algorithm} value={row.algorithm}>{row.label}</option>)}
        </Select>
        <MetricTabs value={metric} onChange={setMetric} />
      </div>
      <p>Chaque ligne mesure les erreurs du prédicteur sélectionné sur les observations du LLM.
        Les temps ci-dessus sont mesurés pour le prédicteur sur l’ensemble du test. Les variantes du catalogue n’ont pas été entraînées ni chronométrées individuellement.</p>
      {catalog ? <div className="detail-body"><Table headers={['Modèle du catalogue', 'Observations test', `MAE (${units[metric]})`, `RMSE (${units[metric]})`, 'R²', 'MAE norm.', 'Diagnostic']}>
        {catalog.map(variant => {
          const score = variant.targets[metric]
          return <tr key={variant.model}>
            <td><strong>{variant.model}</strong><small>{variant.provider}</small></td>
            {score ? <>
              <td>{number(score.rows, 0)}</td><td>{number(score.mae, 4)}</td><td>{number(score.rmse, 4)}</td>
              <td>{number(score.r2, 4)}{score.r2 == null && <small>Cible constante ou observation unique</small>}</td>
              <td>{number(score.normalized_mae, 5)}</td><td><VariantDiagnostics targets={variant.targets} /></td>
            </> : <td colSpan={6}>Aucune observation exploitable dans le test final.</td>}
          </tr>
        })}
      </Table></div> : <State error={filtered.error} retry={filtered.error ? filtered.refresh : undefined} />}
    </Card>
    <Card title="Best Performing Model – Final Recommendation" subtitle="Sélection dynamique sur les résultats mesurés" className="highlight-card">
      <p><strong>Meilleure régression apprise · {best.label}</strong> avec une MAE normalisée moyenne de
        {' '}{number(best.validation_nmae, 5)} en validation et {number(best.test_nmae, 5)} en test.
        {' '}Elle met {number(best.training_seconds, 3)} s à s’entraîner et {number(best.inference_ms_per_row, 5)} ms par ligne en test.</p>
      <p><strong>Meilleur résultat toutes méthodes confondues · {overall.label}</strong> avec une MAE normalisée moyenne de
        {' '}{number(overall.validation_nmae, 5)} en validation et {number(overall.test_nmae, 5)} en test.</p>
      <p><strong>Inférence la plus rapide · {fastestOverall.label}</strong> à {number(fastestOverall.inference_ms_per_row, 5)} ms par ligne.
        {' '}Parmi les régressions apprises, {fastest.label} prend {number(fastest.inference_ms_per_row, 5)} ms par ligne,
        {' '}{number(fastest.training_seconds, 3)} s à s’entraîner et obtient {number(fastest.validation_nmae, 5)} de MAE normalisée en validation.
        Le choix dépend de la priorité donnée à l’erreur ou à la vitesse.</p>
    </Card>
  </>
}
