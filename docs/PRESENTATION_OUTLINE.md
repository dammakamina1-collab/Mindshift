# Présentation au jury

## 1. EcoMind AI

**Smarter AI for a greener administration.**

MindShift 3.0 · GDSC ENET’Com · 6 décembre 2026.

À dire : « Nous aidons les agents publics à choisir une IA adaptée à leur tâche et à estimer les conséquences de ce choix. »

## 2. Un choix récurrent dans les administrations

Une municipalité doit examiner des indicateurs Excel, une agence synthétiser un rapport et un ministère préparer un courrier. La qualité et la rapidité attendues diffèrent. Une politique unique d’usage de l’IA ne reflète pas ces besoins.

Visuel : trois tâches, trois contraintes communes et trois impacts à comparer.

## 3. Du fichier officiel à une décision vérifiable

59 926 lignes officielles · 82 variantes nominales · 402 instantanés.

Visuel : CSV → nettoyage → rapports et cinq régressions → API FastAPI → React → recommandation documentée. Montrer les branchements séparés pour le catalogue Academy et les estimations environnementales.

## 4. Démonstration municipale

Analyse Excel · 50/100 de qualité minimale · 10 s maximum avant le premier token · 25 tokens/s minimum · 1 000 tokens de sortie. À 110 000 requêtes par an, **o3** est retenu contre **Claude 4.5 Sonnet** comme référence qualité.

| Indicateur | Économie estimée | Relative |
| --- | ---: | ---: |
| Électricité | 300,30 kWh/an | 43,48 % |
| Carbone | 74,47 kgCO₂e/an | 35,94 % |
| Eau totale | 1 842,62 L/an | 50,54 % |

Visuel : simulateur en direct. Citer l’instantané et préciser que les conditions et le budget sont identiques. [Capture des résultats](../reports/browser/desktop-results.png) · [Audit HTTP](../reports/audit_scenarios.json)

## 5. Mesurer la qualité du prédicteur

Découpage 281 / 60 / 61 dates. HistGradientBoosting, meilleure régression apprise en validation, obtient une MAE normalisée moyenne de **0,15403** en test. La dernière observation connue obtient **0,01291** et Dummy **0,77822**.

Visuel : trois barres avec la même échelle. Expliquer la stabilité des empreintes et le rôle complémentaire de l’atelier ML. [Métriques](../reports/ml_metrics.json)

## 6. Aider les équipes à appliquer la décision

Invite courte et structurée, comparaison de trois stratégies et parcours Academy d’après la variante et la tâche. Montrer la documentation OpenAI et la formation Excel issues du catalogue de 16 ressources.

Visuel : invite optimisée, bouton de copie, parcours Academy.

## 7. Ce qu’un pilote devrait vérifier

Des cas anonymisés et consentis permettraient de mesurer la qualité administrative des résultats, la latence de bout en bout et les consommations réelles sur l’infrastructure retenue. La démo repose sur des estimations de catalogue et des seuils déclarés.

Clore sur la possibilité de répliquer les scénarios, de modifier les contraintes et de constater les cas sans modèle admissible.
