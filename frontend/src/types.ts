export type Metric = 'energy' | 'carbon' | 'water'
export type Tokens = 300 | 1000 | 1500 | 2000
export type InputType = 'excel' | 'pdf' | 'word' | 'prompt'
export type PromptDraft = { prompt: string; input_type: InputType }
export type PromptIntent = {
  task: string; label: string; source: 'text_similarity' | 'support_default'; complexity: FinderRequest['complexity']
}
export type PromptRecommendation = { request: FinderRequest; result: Recommendation; interpretation: PromptIntent }
export type Page = 'overview' | 'finder' | 'results' | 'ml' | 'data' | 'impact' | 'academy' | 'method'
export type Values = Record<Metric, number | null>
export type Count = { rows: number; columns: number; models: number; api_ids: number; providers: number; snapshots: number }
export type Summary = { raw: Count; clean: Count; first_snapshot: string; last_snapshot: string; output_tokens: Record<string, Tokens>; sha256: string }
export type Quality = Summary & {
  exact_duplicates_removed: number; conflicting_rows: number; conflicting_keys: number; shared_api_ids: number;
  entirely_empty: string[]; predictors: string[]; selected_features: string[]; excluded_features: string[];
  decisions: string[]; invalid_values_to_null: Record<string, { count: number; examples: string[] }>;
}
export type Feature = { feature: string; retained: boolean; role: string; rationale: string }
export type Preview = { total: number; columns: string[]; rows: Record<string, string | number | null>[] }
export type Point = { name: string; value: number }
export type ChartData = {
  providers: Point[]; models: Point[]; lengths: Point[]; coverage: Point[]; timeline: Point[];
  missing: { name: string; before: number; after: number }[];
  environment: Record<Metric, Point[]>;
  correlation: { columns: string[]; index: string[]; data: (number | null)[][] };
  points: ({ Model: string; quality: number; latency: number } & Record<Metric, number>)[];
}
export type FinderRequest = {
  organization: string; input_type: InputType; task: string; complexity: 'simple' | 'standard' | 'complex';
  min_quality: number; max_latency: number; min_throughput: number; output_tokens: Tokens | null;
  energy_priority: number; carbon_priority: number; water_priority: number; employees: number;
  daily_requests: number; working_days: number; quality_weight: number; performance_weight: number; sustainability_weight: number;
}
export type Task = { id: string; label: string; inputs: InputType[]; benchmarks: string[] }
export type Model = { model: string; provider: string; tokens: Tokens[] }
export type Candidate = {
  model: string; variant: string; provider: string; api_id: string; host: string; hardware: string; snapshot: string;
  tokens: Tokens; quality: number; benchmark_coverage: number; benchmark_total: number; benchmarks: Record<string, number | null>;
  latency: number; throughput: number; impact: Values; uncertainty: Values; environmental_score: number;
  pareto: boolean; estimate_source: 'official_dataset'; constraints_satisfied: boolean;
}
export type Saving = { baseline: number; recommendation: number; absolute_savings: number; percent_savings: number | null; unit: string }
export type Annual = Record<Metric, Saving>
export type Recommendation = {
  status: 'ok' | 'no_feasible_model'; tokens: Tokens; token_reason: string; annual_requests: number; explanation: string;
  cohort: { snapshot: string; observations: number; ambiguous_rows_excluded: number; feasible: number; quality_pass: number;
    performance_pass: number; impact_available: number; benchmarks_used: string[]; benchmark_reference_coverage: Record<string, number> };
  recommendation: Candidate | null; alternatives: Candidate[]; candidates: Candidate[]; prompt: string;
  strategies: Record<string, Candidate>; annual: Annual | null; simulation_baseline: Candidate | null;
  output_comparison: { shorter_tokens: Tokens; longer_tokens: Tokens; snapshot: string; annual: Annual } | null;
}
export type Scores = { mae: number; rmse: number; r2: number; normalized_mae: number }
export type MLRow = Scores & {
  algorithm: string; label: string; split: 'validation' | 'test'; target: Metric;
  training_seconds: number; inference_ms_per_row: number; rows: number;
}
export type MLEvidence = {
  preferred: string; labels: Record<string, string>; aggregates: Record<string, Record<'validation' | 'test', number>>;
  importance: { feature: string; importance: number; std: number }[];
  metadata: { seed: number; selection_metric: string; predictors: string[];
    splits: Record<string, { dates: number; start: string; end: string; rows: number }> };
}
export type MLPoint = { actual: number; predicted: number; residual: number; model: string; snapshot: string }
export type Prediction = { model: string; tokens: Tokens; snapshot: string; preferred: string;
  dataset_estimate: Values; predictions: Record<string, Values> }
export type Prefs = { language: 'any' | 'fr' | 'en'; level: 'any' | 'beginner' | 'intermediate' | 'advanced';
  budget: 'any' | 'free'; certificate: boolean }
export type Resource = { id: string; title: string; publisher: string; provider: string; type: string; language: string;
  level: string; price: string | null; minutes: number | null; credential: string | null; url: string; verified_on: string; tasks: string[] }
export type LearningPath = { model: string; provider: string; task: string; steps: { step: number; reason: string; resource: Resource }[] }
