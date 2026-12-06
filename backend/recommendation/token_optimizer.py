"""Budget heuristics and templates with no access to user documents."""
from backend.data.common import LENGTHS
from backend.recommendation.task_mapping import ORGANIZATIONS, TASKS


def output_tokens(request):
    if request.output_tokens is not None:
        return request.output_tokens, "Catégorie de sortie choisie manuellement."
    budgets = list(LENGTHS.values())
    default = budgets.index(TASKS[request.task][3])
    shift = {"simple": -1, "standard": 0, "complex": 1}[request.complexity]
    return budgets[max(0, min(len(budgets) - 1, default + shift))], "Budget automatique selon la tâche et sa complexité."


def optimized_prompt(request, tokens):
    label, _, _, _, output = TASKS[request.task]
    detail = {"simple": "concis", "standard": "structuré", "complex": "détaillé et hiérarchisé"}[request.complexity]
    return (f"Contexte : {ORGANIZATIONS[request.organization]} en Tunisie.\n"
            f"Tâche : {label}. À partir des seuls éléments non sensibles ci-dessous, produis {output}.\n"
            f"Rédige en français, dans un style {detail}, avec un maximum indicatif de {tokens} tokens générés.\n"
            "Indique les informations manquantes et les calculs ou faits à vérifier avant diffusion.\n\n"
            "[Insérer ici le contexte autorisé et anonymisé.]")
