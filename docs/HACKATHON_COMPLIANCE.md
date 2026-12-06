# Conformité MindShift 3.0

Référence : cahier des charges officiel, sections 2 à 6 et annexe A. Les critères ci-dessous décrivent le cadre du concours. La demande de développement autorise les opérations locales dans l’espace de travail. Les étapes de publication et de remise sont à effectuer par l’équipe.

## Contrôle de présélection, section 5

| N° | Critère officiel | État | Évidence |
| ---: | --- | --- | --- |
| 1 | Dépôt GitHub accessible au jury | À publier et à vérifier | Arborescence locale, [README](../README.md), [.gitignore](../.gitignore) |
| 2 | README avec exécution ou reproduction | Vérifié localement | [README](../README.md) |
| 3 | Dépendances et licence | Vérifié localement | [requirements.txt](../requirements.txt), [package-lock.json](../frontend/package-lock.json), [LICENSE](../LICENSE) |
| 4 | Prototype fonctionnel | Vérifié localement | [Scénarios HTTP](../reports/audit_scenarios.json), [audit navigateur](../reports/browser/audit.json) |
| 5 | Démonstration enregistrée | À enregistrer | [Script minuté](DEMO_SCRIPT.md) |
| 6 | Support de présentation remis | Remise à effectuer | [Trame et notes du jury](PRESENTATION_OUTLINE.md) |
| 7 | Solution dans le cadre | Vérifié localement | Qualité, latence, débit et trois impacts dans [la méthodologie](METHODOLOGY.md) |
| 8 | Jeu de données fourni exploité | Vérifié localement | [Inspection et empreinte SHA-256](../reports/dataset_inspection.json) |

## Mission scientifique et livrables, sections 2, 4 et 6

- [x] Problème et public définis. Choix de modèle pour les tâches des administrations tunisiennes.
- [x] Référence justifiée. L’option de meilleure qualité admissible est évaluée sur les mêmes paramètres et la même date.
- [x] Indicateurs mesurables. Respect des seuils, économies signées par unité, MAE, RMSE, R² et MAE normalisée.
- [x] Recette locale. La reproduction inclut inspecter, nettoyer, entraîner, lancer les deux services et vérifier les résultats.
- [x] Déclaration des sources et provenance des fiches tierces. [Sources externes](EXTERNAL_DATA_SOURCES.md)
- [x] Préparation du pitch. La trame couvre problème, publics, architecture, résultats, démo et limites.
- [ ] Communication externe. Vérifier le lien GitHub depuis un compte jury, enregistrer la démo, puis remettre la présentation et les liens selon le processus officiel.

Le barème officiel comporte 35 points pour idée, innovation et utilité, 40 pour exécution technique et architecture et 25 pour le pitch, le support et la présence. La note relève du jury.
