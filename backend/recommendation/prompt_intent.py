"""Match a request to the documented task taxonomy, locally."""
import re
import unicodedata
from functools import lru_cache

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.recommendation.task_mapping import TASKS

# These are task descriptors for similarity retrieval, with zero labeled user prompts.
DESCRIPTORS = {
    "data_analysis": "analyse données analyser statistiques tendance évolution comparer indicateurs "
                     "agréger chiffres dépenses écarts moyenne répartition tableau analyze trends statistics",
    "formula": "formule formules calcul cellule cellules calculer excel somme somme si recherchev "
               "recherchex filtre fx vlookup formula spreadsheet conditional formatting",
    "summary": "résume résumer résumé synthèse synthétiser condensé synthétise points clés "
               "résumé exécutif summarize summary synthesis key points tl;dr",
    "letter": "lettre courrier courriel demande officielle lettre administrative réponse officielle "
              "invitation destinataire salutation letter email correspondence",
    "draft": "rédige rédiger rédigez prépare rédiger note rédaction brouillon circulaire "
             "compte rendu rapport projet texte discours drafting memo draft",
    "extraction": "extrais extraire extraction extrait champs références dates noms numéros "
                  "liste les identifiants relève relève les valeurs repérer extract fields",
    "question": "question répondre explique expliquer définition comprendre pourquoi comment "
                "quelle quel quand où combien que signifie question answer explain",
}
DEFAULT_TASKS = {"excel": "data_analysis", "pdf": "summary", "word": "draft", "prompt": "question"}
STOP_WORDS = ("au aux avec ce ces cet cette dans de des du elle en est et il je la le les leur leurs "
              "lui ma me mes moi mon ne nos notre ou par pas pour puis que qui sa se ses son sur ta te "
              "tes toi ton tu un une vos votre vous and for from in it my of on or our the to with your").split()
COMPLEX = re.compile(r"\b(detaille\w*|approfondi\w*|exhausti\w*|etape par etape|detailed|comprehensive)\b")
CONCISE = re.compile(r"\b(court\w*|bref|breve\w*|concis\w*|en une phrase|brief|concise)\b")


@lru_cache(maxsize=1)
def intent_index():
    vectorizer = TfidfVectorizer(strip_accents="unicode", ngram_range=(1, 2), stop_words=STOP_WORDS)
    return vectorizer, vectorizer.fit_transform(DESCRIPTORS.values())


def interpret(prompt, input_type):
    vectorizer, task_matrix = intent_index()
    similarity = cosine_similarity(vectorizer.transform([prompt]), task_matrix)[0]
    eligible = [(float(score), task) for task, score in zip(DESCRIPTORS, similarity)
                if input_type in TASKS[task][1]]
    score, task = max(eligible, key=lambda pair: pair[0])
    source = "text_similarity"
    if score == 0:
        task = DEFAULT_TASKS[input_type]
        source = "support_default"

    plain = unicodedata.normalize("NFKD", prompt.casefold()).encode("ascii", "ignore").decode("ascii")
    complexity = "standard"
    if COMPLEX.search(plain):
        complexity = "complex"
    elif CONCISE.search(plain):
        complexity = "simple"
    return {"task": task, "label": TASKS[task][0], "source": source, "complexity": complexity}
