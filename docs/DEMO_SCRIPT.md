# Script de démonstration enregistrable

**Durée cible : 4 min 30.** Afficher l’interface locale, utiliser l’exemple Analyse municipale, puis ouvrir les laboratoires à partir du menu. Les scénarios complets sont enregistrés dans [les réponses HTTP](../reports/audit_scenarios.json).

L’accueil permet une démonstration courte. Choisir **Excel**, saisir « Analyse les dépenses par service dans mon tableau et indique les écarts importants », puis cliquer sur **Recommander une IA**. Pour la séquence complète ci-dessous, ouvrir **Vue d’ensemble** puis **Réglages avancés** dans le formulaire.

| Temps | À l’écran | Voix |
| --- | --- | --- |
| 0:00–0:27 | Vue d’ensemble, 82 modèles et jeu officiel | « Une municipalité doit analyser un tableau. Choisir un modèle au hasard peut coûter du temps, de l’énergie et de l’eau. EcoMind aide à comparer les options sous les mêmes exigences. » |
| 0:27–0:55 | Trouver mon IA → Analyse municipale → Excel → Analyse de données | « Excel indique le type de travail. Aucune donnée administrative n’est envoyée. L’analyse standard propose mille tokens générés. » |
| 0:55–1:20 | Qualité 50/100, latence 10 s, débit 25 tokens/s, priorités égales | « Les trois seuils sont appliqués ensemble. Le score de qualité compare les benchmarks disponibles au même instantané. » |
| 1:20–1:45 | 50 employés, 10 demandes par jour, 220 jours → résultat | « À cette date, o3 offre une adéquation de 56,88, un délai de 6 secondes et un débit de 113 tokens par seconde. L’invite générée précise le format demandé et le budget de sortie. » |
| 1:45–2:25 | Stratégies, puis Impact environnemental | « La référence qualité est Claude 4.5 Sonnet. Sur 110 000 requêtes comparables, les économies estimées sont de 300 kWh, 74,5 kg de CO₂e et 1 843 litres d’eau. Le simulateur affiche aussi les hausses éventuelles. » |
| 2:25–3:02 | Machine Learning Lab → carbone → validation et test | « Cinq modèles ont été entraînés sur des dates antérieures. HistGradientBoosting est le meilleur appris en validation. Réutiliser l’empreinte connue est encore plus précis sur ce fichier répétitif, ce qui justifie la priorité aux observations officielles. » |
| 3:02–3:36 | Academy → Créer mon parcours → documentation OpenAI et tutoriel Excel | « Le parcours combine des ressources officielles du fournisseur et des compétences liées à la tâche. Les préférences de formation interviennent après le choix du modèle. » |
| 3:36–4:30 | Data Lab puis Méthodologie & conformité | « Les empreintes sont des estimations. Elles ne couvrent ni les tâches administratives mesurées ni la généralisation à un modèle inédit. Un pilote utiliserait des cas anonymisés, des évaluateurs métiers et des mesures d’inférence locales. » |

Séquence de secours : montrer le cas de lettre au ministère avec 8 secondes et une qualité minimale de 55. Le résultat explicite l’absence de modèle admissible. Revenir au scénario à 20 secondes pour démontrer l’effet d’une contrainte modifiée consciemment.

Avant l’enregistrement, relancer les deux services, vérifier le statut API, fermer les onglets personnels et utiliser uniquement les scénarios publics de démonstration.
