"""Select the strongest eligible task benchmark score."""


def quality_first(feasible):
    return feasible.sort_values(["score", "Model"], ascending=[False, True]).iloc[0]
