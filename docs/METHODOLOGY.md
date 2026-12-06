# Méthodologie

## Sources et unité d’observation

Le cahier des charges MindShift 3.0, sections 2–3 et annexe A, définit une observation par date, variante et catégorie de sortie. Le fichier inspecté couvre le 10 septembre 2025 au 18 novembre 2026. L’étiquette `Query Length` désigne les tokens générés en sortie, avec les budgets court 300, moyen 1 000, long 1 500 et très long 2 000.

## Préparation

Les marqueurs vides et sentinelles deviennent des valeurs manquantes. Les pourcentages deviennent des points de pourcentage. Les indices conservent leurs échelles. Les dates sont lues en mois/jour/année et écrites en ISO. Les suffixes k et m de la fenêtre de contexte ont des facteurs décimaux de 1 000 et 1 000 000. Les doublons exacts sont évalués avant la transformation. Les conflits sont listés à part et aucune ligne atypique n’est supprimée sur la seule base de l’écart interquartile.

La sélection conserve 10 champs d’identification, 12 scores de qualité, 5 mesures de performance, 3 moyennes environnementales et 3 écarts-types du jeu de données. Les sept prédicteurs sont connus à la demande : nom de variante, fournisseur, taille catégorielle, matériel, hébergeur, fenêtre de contexte et budget de sortie. Les mesures de performance servent de critères de décision. Elles peuvent intervenir dans la construction des cibles environnementales, donc elles sont exclues des prédicteurs comme les équivalences, projections et autres estimations d’empreinte.

Les [rôles par colonne](../reports/feature_selection.csv) et les [valeurs manquantes](../reports/missing_values.csv) sont exportés.

## Régression environnementale

Les cibles sont les trois moyennes combinées de l’annexe A.5 en Wh, gCO₂e et mL d’eau totale. Les régressions utilisent les mêmes échantillons complets. Le prétraitement et les modèles sont ajustés sur 281 dates. La validation sur 60 dates sélectionne le plus petit `mean(MAE_cible / moyenne_train_cible)` pour deux réglages par algorithme appris, puis parmi les quatre régressions apprises. Ensuite le test sur 61 dates est évalué avec les modèles gelés. Aucun réglage n’utilise le test. La graine de l’expérience est 42. Les réglages et leurs scores sont conservés dans [le journal d’entraînement](../reports/training_metadata.json).

Dummy prédit la moyenne des cibles d’entraînement. La seconde référence réutilise la dernière valeur d’entraînement par variante, budget, hébergeur et matériel, avec moyenne au dernier instantané si plusieurs lignes existent, puis repli sur la moyenne de la cible si la clé est inconnue. Aucun repli n’a été requis en validation ou en test. La quasi-identité en validation indique une forte répétition des valeurs historiques. L’évaluation mesure le transfert temporel dans ce catalogue. Le transfert à un LLM inédit reste à tester.

Les prédictions négatives sont bornées à zéro en évaluation et en service. L’atelier expose des prédictions uniquement pour une combinaison de catalogue observée. Les temps sont par ajustement et par ligne en lot, sur la machine d’audit. Ils excluent le coût de l’interface et du réseau. Les importances par permutation se calculent en validation sur des champs d’entrée entiers. Elles dépendent de la population de validation et de la redondance des variables.

## Choix d’un modèle

Dans le parcours direct, scikit-learn associe la demande libre à des descriptions de tâches documentées via TF-IDF et similarité cosinus. L’ensemble des tâches candidates dépend du format sélectionné. Si le texte n’apporte aucun indice lexical reconnu, le moteur propose la tâche par défaut du support et le signale dans le résultat. Des indications explicites comme « détaillé » ou « concis » influencent le budget de sortie. La similarité sert au rapprochement de texte. Elle ne constitue pas une probabilité ni une mesure de précision sur des demandes utilisateurs annotées.

Le parcours direct utilise une qualité minimale de 50/100, un premier token en 10 secondes au maximum et un débit de 25 tokens par seconde au minimum. Les réglages avancés permettent de fixer des seuils différents. Le moteur de décision applique ces règles aux observations environnementales comparables.

Le moteur sélectionne la date commune la plus récente disponible pour le budget demandé. Il conserve les variantes nominales. Les lignes équivalentes sur les champs de recommandation sont regroupées. Une identité ambiguë sur ces champs est exclue de la comparaison. Les benchmarks mappés à la tâche doivent couvrir au moins 25 % et au moins deux observations de la population, avec une dispersion non nulle. Chaque benchmark retenu est normalisé min-max dans cette population. Les observations passent une couverture minimale de 60 % et de deux benchmarks quand il y en a au moins deux. La qualité est la moyenne des seuls scores renseignés. Un score de 60 sur 100 est relatif à la population et aux benchmarks de la tâche.

Les budgets de 300, 1 000 et 1 500 tokens utilisent le 18 novembre 2026 dans le fichier livré. Les observations à 2 000 tokens s’arrêtent au 7 juillet 2026. Chaque réponse affiche sa propre date.

Le seuil de qualité, le temps jusqu’au premier token et le débit médian sont imposés conjointement. L’absence d’une estimation environnementale écarte la ligne. La variante de référence maximise la qualité admissible. La stratégie pondérée agrège qualité, performance et durabilité avec les paramètres du scénario. L’optimisation Pareto élimine les candidats dominés sur les trois impacts, puis choisit le meilleur score environnemental pondéré parmi les autres. Les priorités environnementales nulles donnent des poids égaux. Les trois stratégies partagent la population, les contraintes, la date et le budget.

Le budget automatique utilise une base par tâche, puis descend ou monte d’un cran selon la complexité. L’utilisateur peut choisir un budget manuel. La comparaison distincte des budgets observe deux longueurs le même jour pour la même variante, avec le même matériel et hébergeur. L’invite est un modèle rédactionnel à copier.

## Impact, critères de succès et limites

- Sonde fonctionnelle : quatre parcours aboutissent à des choix et les seuils intenables donnent une réponse explicite.
- Contrainte : chaque variante admissible respecte les trois seuils et une observation officielle complète.
- Régression : rapporter MAE, RMSE, R² et MAE normalisée pour les trois unités, ainsi que les temps, sur les mêmes observations que Dummy et la référence historique.
- Impact : volume annuel = employés × requêtes par employé et par jour × jours travaillés. L’empreinte annuelle est l’estimation unitaire × volume ÷ 1 000. Le pourcentage d’économie est le rapport (référence − recommandation) / référence × 100 et est indéfini si la référence vaut zéro. Une valeur négative indique une hausse.
- Limites : estimations modélisées, matériel inféré, couverture inégale, dates échantillonnées, absence d’exécution de tâches réelles, d’évaluation humaine, de coût d’API et de validation avec des mesures tunisiennes locales. L’écart-type de la source décrit sa dispersion modélisée. Les économies supposent une charge et un comportement constants.

Les préférences Academy filtrent le catalogue pédagogique après le choix environnemental. Les ressources classées sont issues de leurs éditeurs officiels. Les coûts d’examen et d’accès aux produits cités varient selon le fournisseur et la région.
