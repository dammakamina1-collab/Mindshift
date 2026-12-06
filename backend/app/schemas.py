"""Validated API contracts."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, JsonValue, StringConstraints, model_validator

from backend.recommendation.task_mapping import ORGANIZATIONS, TASKS

Tokens = Literal[300, 1000, 1500, 2000]
Target = Literal["energy", "carbon", "water"]
InputType = Literal["excel", "pdf", "word", "prompt"]
Complexity = Literal["simple", "standard", "complex"]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class RecommendationRequest(Request):
    organization: str = "municipality"
    input_type: InputType = "excel"
    task: str = "data_analysis"
    complexity: Complexity = "standard"
    min_quality: float = Field(50, ge=0, le=100)
    max_latency: float = Field(10, gt=0, le=600)
    min_throughput: float = Field(25, ge=0, le=1000)
    output_tokens: Tokens | None = None
    energy_priority: float = Field(1, ge=0, le=10)
    carbon_priority: float = Field(1, ge=0, le=10)
    water_priority: float = Field(1, ge=0, le=10)
    quality_weight: float = Field(.4, ge=0, le=1)
    performance_weight: float = Field(.2, ge=0, le=1)
    sustainability_weight: float = Field(.4, ge=0, le=1)
    employees: int = Field(50, ge=1, le=1000000)
    daily_requests: float = Field(10, gt=0, le=10000)
    working_days: int = Field(220, ge=1, le=366)

    @model_validator(mode="after")
    def paired_fields(self):
        if self.organization not in ORGANIZATIONS:
            raise ValueError("Organisation inconnue.")
        if self.task not in TASKS or self.input_type not in TASKS[self.task][1]:
            raise ValueError("La tâche doit correspondre au type d’entrée.")
        if not (self.quality_weight + self.performance_weight + self.sustainability_weight):
            raise ValueError("Choisissez au moins une priorité de stratégie pondérée.")
        return self

    @property
    def annual_requests(self):
        return self.employees * self.daily_requests * self.working_days


class SimulateRequest(RecommendationRequest):
    baseline_model: str | None = Field(None, max_length=150)
    recommended_model: str | None = Field(None, max_length=150)


class ImpactRequest(Request):
    model: str = Field(min_length=1, max_length=150)
    tokens: Tokens


class PromptRequest(Request):
    prompt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=4000)]
    input_type: InputType = "prompt"


class LearningRequest(Request):
    model: str = Field(min_length=1, max_length=150)
    task: str
    language: Literal["any", "fr", "en"] = "any"
    level: Literal["any", "beginner", "intermediate", "advanced"] = "any"
    budget: Literal["any", "free"] = "any"
    certificate: bool = False


class Impact(BaseModel):
    energy: float | None
    carbon: float | None
    water: float | None


class Prediction(BaseModel):
    model: str
    tokens: Tokens
    snapshot: str
    estimate_source: Literal["ml_prediction"]
    dataset_source: Literal["official_dataset"]
    dataset_estimate: Impact
    preferred: str
    predictions: dict[str, Impact]


class Candidate(BaseModel):
    model: str
    variant: str
    provider: str
    api_id: str
    host: str
    hardware: str
    snapshot: str
    tokens: Tokens
    quality: float
    benchmark_coverage: int
    benchmark_total: int
    benchmarks: dict[str, float | None]
    latency: float
    throughput: float
    impact: Impact
    uncertainty: Impact
    environmental_score: float
    pareto: bool
    estimate_source: Literal["official_dataset"]
    constraints_satisfied: bool


class Saving(BaseModel):
    baseline: float
    recommendation: float
    absolute_savings: float
    percent_savings: float | None
    unit: str


class OutputComparison(BaseModel):
    shorter_tokens: Tokens
    longer_tokens: Tokens
    snapshot: str
    annual: dict[Target, Saving]


class Cohort(BaseModel):
    snapshot: str
    observations: int
    ambiguous_rows_excluded: int
    quality_pass: int
    performance_pass: int
    impact_available: int
    feasible: int
    benchmark_reference_coverage: dict[str, int]
    benchmarks_used: list[str]


class Recommendation(BaseModel):
    status: Literal["ok", "no_feasible_model"]
    tokens: Tokens
    token_reason: str
    cohort: Cohort
    annual_requests: float
    explanation: str
    prompt: str
    recommendation: Candidate | None
    alternatives: list[Candidate]
    candidates: list[Candidate]
    strategies: dict[str, Candidate]
    annual: dict[Target, Saving] | None
    output_comparison: OutputComparison | None
    simulation_baseline: Candidate | None = None


class PromptIntent(BaseModel):
    task: str
    label: str
    source: Literal["text_similarity", "support_default"]
    complexity: Complexity


class PromptRecommendation(BaseModel):
    request: RecommendationRequest
    result: Recommendation
    interpretation: PromptIntent


class Preview(BaseModel):
    total: int
    columns: list[str]
    rows: list[dict[str, JsonValue]]


class Health(BaseModel):
    status: Literal["ok", "degraded"]
    missing: list[str]


class CatalogItem(BaseModel):
    model: str
    provider: str
    tokens: list[Tokens]


class TaskItem(BaseModel):
    id: str
    label: str
    inputs: list[str]
    benchmarks: list[str]


class Resource(BaseModel):
    id: str
    title: str
    publisher: str
    provider: str
    type: str
    language: str
    level: str
    price: str | None
    minutes: int | None
    credential: str | None
    url: str
    verified_on: str
    tasks: list[str]


class LearningStep(BaseModel):
    step: int
    reason: str
    resource: Resource


class LearningPath(BaseModel):
    model: str
    provider: str
    task: str
    steps: list[LearningStep]
