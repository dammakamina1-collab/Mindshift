# EcoMind AI — final project report

MindShift 3.0 · GDSC ENET’Com · 6 December 2026

**Smarter AI for a greener administration.**

EcoMind AI helps Tunisian public administrations choose an LLM for a specific administrative task. It compares benchmark suitability, latency, generation throughput and three modeled environmental impacts under equivalent conditions. The original workspace contained the supplied brief and CSV. The application, analyses, evaluation artifacts and jury material were created locally from those starting files.

## Architecture and created files

```mermaid
flowchart LR
    A[Official environmental CSV] --> B[Pandas inspection, cleaning and EDA]
    B --> C[Cleaned observations and reports]
    C --> D[Offline scikit-learn regression]
    D --> E[Joblib artifacts and holdout results]
    C --> F[Benchmark constraints, scoring and Pareto]
    F --> G[Annual impact calculator]
    H[Curated Academy CSV] --> I[Learning path]
    C --> J[FastAPI]
    E --> J
    F --> J
    G --> J
    I --> J
    J --> K[React and TypeScript dashboard]
```

| Area | Files and evidence |
| --- | --- |
| Project setup | [AGENTS.md](../AGENTS.md), [README.md](../README.md), [requirements.txt](../requirements.txt), [LICENSE](../LICENSE), [.env.example](../.env.example), [.gitignore](../.gitignore), [roadmap](../docs/ROADMAP.md) |
| Data pipeline | `backend/data/common.py`, `inspect_dataset.py`, `clean_dataset.py`, `eda.py`, [cleaned CSV](../data/processed/cleaned_environmental_dataset.csv), [inspection](dataset_inspection.json), [quality report](data_quality_report.json), [cleaning summary](cleaning_summary.json), [missing values](missing_values.csv), [feature selection](feature_selection.csv), [conflicts](conflicting_observations.csv), [chart data](dataset_charts.json), `reports/figures/` |
| Machine learning | `backend/ml/preprocessing.py`, `train.py`, `evaluate.py`, `predict.py`, `model_registry.py`, six `artifacts/models/*.joblib` files including Dummy and the selected pipeline, [metrics](ml_metrics.json), [predictions](ml_predictions.csv), [comparison](model_comparison.csv), [training metadata](training_metadata.json) |
| Recommendation and impact | `backend/recommendation/task_mapping.py`, `token_optimizer.py`, `recommender.py`, `scoring.py`, `pareto.py`, `baseline.py`, `backend/impact/calculator.py` |
| Academy and API | [learning_resources.csv](../data/learning_resources.csv), `backend/learning/catalog.py`, `backend/app/main.py`, `schemas.py`, `config.py`, routers in `backend/app/api/`, `backend/app/audit.py` |
| Frontend | `frontend/src/` with Overview, Finder, Results, Machine Learning Lab, Data Lab, Impact, Academy and Methodology, plus app shell, styles, contracts, settings, charts and API client. [Package lock](../frontend/package-lock.json), [Vite config](../frontend/vite.config.ts) |
| Verification | [Pytest suite](../tests/test_project.py), [HTTP scenarios](audit_scenarios.json), [browser test](../frontend/tests/browser-audit.mjs), [browser evidence](browser/audit.json) |
| Jury | [Prescreening checklist](../docs/HACKATHON_COMPLIANCE.md), [source declarations](../docs/EXTERNAL_DATA_SOURCES.md), [methods](../docs/METHODOLOGY.md), [recording script](../docs/DEMO_SCRIPT.md), [presentation outline and cues](../docs/PRESENTATION_OUTLINE.md) |

## Data Science audit

| Fact | Verified result |
| --- | --- |
| Raw → cleaned | 59,926 rows × 109 columns → 59,926 rows × 33 columns |
| Coverage | 82 model names, 62 API IDs, 8 providers, 402 snapshot dates |
| Dates | 2025-09-10 through 2026-11-18 |
| Exact duplicates | 0 |
| Conflicting observation keys | 501 date × variant × budget keys, representing 1,020 rows across three DeepSeek labels |
| Shared API IDs | 11 IDs shared by multiple model names, with variant names preserved |
| Empty columns and invalid conversions | Chatbot Arena entirely empty. No nonmissing values rejected by the retained-field checks |
| Missing values | Intelligence Index missing in 15,931 rows, MMLU-Pro in 47,601, HumanEval in 54,285. Five rows have missing combined impact targets and uncertainty values |
| Outliers | Descriptive upper fences flagged 4,594 energy, 5,210 carbon and 4,937 water observations. All were preserved |
| Integrity | Raw CSV SHA-256 `096fd68573c5d6725ec8ec45defb02b12e23a0fca4437c936789e5c64a912eb8`. Repeating cleaning produced a byte-identical cleaned CSV |

The three target means disagree in all 501 conflicting keys. The cleaned dataset retains them for reproducibility, the comparison engine removes unresolved within-cohort conflicts, and the test results reflect the retained observational population. The original challenge PDF was read independently and preserved. [Quality evidence](data_quality_report.json)

### Retained features

- Identification (10) — SnapshotDate, Model, API ID, Company, Size, Hardware, Host, ContextWindow, length, Query Length.
- Quality (12) — Intelligence Index, IFBench, MMLU-Pro, AA-LCR, AA-OmniscienceAccuracy, AA-OmniscienceNon-HallucinationRate, GDPval-AA, HumanEval, LiveCodeBench, SciCode, Math 500, GPQA Diamond.
- Performance (5) — First AnswerToken, MedianFirst Chunk, MedianTokens/s, P95First Chunk, P5Tokens/s.
- Environmental targets and uncertainty (6) — per-query combined mean and standard deviation for Wh, gCO₂e and total mL.

The predictor allowlist uses Model, Company, Size, Hardware, Host, ContextWindow and Query Length. All environmental values and target derivatives are excluded. The other 76 raw fields are excluded from the cleaned view, with a rationale for each including the 27 projections and environmental equivalents. Missing benchmark values remain null. Budgets are 300, 1,000, 1,500 and 2,000 generated output tokens. [Feature register](feature_selection.csv)

## Machine Learning audit

| Split | Unique dates | Complete rows | Period |
| --- | ---: | ---: | --- |
| Train | 281 | 50,239 | 2025-09-10 to 2026-07-20 |
| Validation | 60 | 3,120 | 2026-07-21 to 2026-09-18 |
| Test | 61 | 6,562 | 2026-09-19 to 2026-11-18 |

Preprocessing was fitted on training dates inside the pipeline. Each learned algorithm tried two settings and kept the lowest validation mean normalized MAE. Both baselines and all trained algorithms were scored on identical rows. Final scores were recomputed from the saved pipelines in Pytest.

| Algorithm or baseline | Validation mean nMAE | Test mean nMAE | Test MAE (Wh) | Test MAE (gCO₂e) | Test MAE (mL) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ridge Regression | 0.31035 | 0.26625 | 1.51516 | 0.53541 | 7.33995 |
| Random Forest | 0.16911 | 0.15741 | 0.92883 | 0.32255 | 4.10320 |
| Extra Trees | 0.16821 | 0.15512 | 0.91870 | 0.31543 | 4.05911 |
| **HistGradientBoosting** | **0.16540** | 0.15403 | 0.91038 | 0.31681 | 3.99242 |
| DummyRegressor | 0.84143 | 0.77822 | 4.36915 | 1.55794 | 21.82921 |
| Last known training observation | ≈0.00000 | **0.01291** | 0.06928 | 0.02713 | 0.36022 |

**Preferred learned model: HistGradientBoosting.** Its test RMSE for energy, carbon and water was 1.44365 Wh, 0.49510 gCO₂e and 6.78121 mL. Its corresponding test R² was 0.94341, 0.94444 and 0.94845. The chosen fit took 5.17 seconds and batch inference averaged about 0.035 ms per test row on the audit machine. Normalization divides each MAE by its training target mean. The validation and test values reflect later catalog observations, some with repeated estimates. The substantially lower last-known error supports using comparable observations for actual recommendations. [Full validation and test metrics, times and baselines](model_comparison.csv)

## Recommendation and impact audit

The default landing page now accepts a free-text request and the planned file type. TF-IDF maps the text to a supported task, then the existing decision engine applies automatic thresholds. The four additional live prompt-based tests returned o3 for the Excel analysis and Word letter, and GPT-4.1 for the PDF summary and plain question. The advanced form still supports manually specified thresholds. [Evidence for both flows](audit_scenarios.json)

All four scenarios ran against a live Uvicorn process. For each, the audit verified the hard constraints, exact comparison date and output budget, highest-quality eligible baseline, Pareto status, the annual formulas and a provider/task learning path. It also compared the ML playground’s matching dataset estimates with those reported by the recommendation endpoint.

| Scenario | Pareto choice | Quality-first baseline | Output | Quality / 100 | First token (s) | Throughput (tokens/s) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Municipal Excel analysis | o3 | Claude 4.5 Sonnet | 1,000 | 56.88 | 6.00 | 113 |
| Public-agency PDF summary | GPT-4.1 | o3 | 1,000 | 56.67 | 0.60 | 111 |
| Ministry Word letter | o3 | Claude 4.5 Sonnet | 300 | 68.69 | 8.98 | 109 |
| Public employee simple question | GPT-4.1 | Grok 3 Fast | 300 | 50.64 | 1.12 | 104 |

All four use 110,000 requests a year and the 2026-11-18 snapshot. Savings compare the recommendation with the quality-first baseline under each scenario's own fixed conditions.

| Scenario | Electricity savings | Carbon savings | Water savings |
| --- | ---: | ---: | ---: |
| Excel | 300.30 kWh (43.48%) | 74.47 kgCO₂e (35.94%) | 1,842.62 L (50.54%) |
| PDF | 169.21 kWh (43.34%) | 57.53 kgCO₂e (43.34%) | 781.38 L (43.34%) |
| Word | 123.55 kWh (30.41%) | 25.75 kgCO₂e (21.13%) | 838.74 L (39.11%) |
| Simple question | 95.08 kWh (51.77%) | 40.59 kgCO₂e (57.41%) | 212.09 L (34.15%) |

The Excel choice traded benchmark suitability, 56.88 vs. 97.44 for the baseline, for lower latency and lower estimated resource use while meeting the 50-point minimum. Reversing the models in the same simulator produced savings of −76.92% electricity, −56.10% carbon and −102.20% water, representing increases in all three. The ministry letter used a 20-second maximum for the illustrated feasible example at a quality minimum of 55 and a throughput minimum of 25. Setting the maximum to 8 seconds produced no feasible model. Complete strategy results and same-model shorter-output comparisons are in [the HTTP audit](audit_scenarios.json).

For the same o3 variant, model host and snapshot, 1,000 generated tokens versus 1,500 saved an estimated 31.65% for each target at the same request volume, or 180.80 kWh, 61.47 kgCO₂e and 834.93 L annually. This compares two dataset categories and assumes the shorter format can satisfy the task.

## Academy audit

The second dataset contains 16 verified public links, covering all eight model providers directly and through task-specific material. Its formats include six documentation entries, four courses, three tutorials, one video, one workshop and one certification exam. Six entries are in French and ten are in English. The listed skill badge and exam are supported by their publishers. Verified Academy access cost and duration are displayed where available. Study preferences are evaluated after the environmental decision. The Academy describes future partnership prospects as proposals. [Catalog](../data/learning_resources.csv) · [Sources](../docs/EXTERNAL_DATA_SOURCES.md)

## Technical verification

| Check | Outcome |
| --- | --- |
| Inspection, cleaning, EDA and offline training | Executed, with 23 EDA and ML figures generated |
| Pytest | 26 passed. Third-party deprecation warnings were reported |
| Live HTTP | Four advanced scenarios and four prompt-based scenarios, strict infeasibility checks, signed impact, Swagger, dataset and ML APIs. Local CORS preflight succeeded |
| Frontend | ESLint and TypeScript passed. Vite built the production bundle |
| Browser | 12 workflows passed in headless Edge against the production build. Tested all eight pages, both recommendation flows, 1,440- and 390-pixel layouts, theme persistence, charts and controls, live APIs, downloads, keyboard-operable regions, clipboard, loading, errors and recovery |
| Automated accessibility | Zero violations in 11 scanned views under the selected axe WCAG 2.0 and 2.1 A/AA rules. Screen-reader usability and a full manual WCAG review remain unevaluated |

Desktop light, dark and recommendation screenshots and mobile dashboard and Finder screenshots are saved in `reports/browser/`. The interactive browser host was unavailable, so the visual review used screenshots from the isolated headless browser test. [Browser results](browser/audit.json)

## Run the application

From the project root, use one terminal per service after installing and generating the artifacts.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
npm.cmd --prefix frontend run dev
```

Open [the dashboard](http://127.0.0.1:5173/) and [Swagger documentation](http://127.0.0.1:8000/docs). See the [README](../README.md) for environment setup, regeneration, validation and browser-test commands.

## Limitations and pending jury steps

- Benchmark suitability is a relative proxy. The prototype has no Tunisia-specific performance measurements, administrative ground-truth evaluations or held-out-LLM experiment. Several task benchmarks are absent at the most recent snapshot, and the latest 2,000-token cohort is from 7 July 2026.
- Annual savings are modeled projections assuming stable demand and the dataset’s infrastructure. Changing the model or reference can increase any reported impact. Dataset standard deviations describe the source estimates.
- The interface is French-first. Academy resources include French and English entries.
- The repository materials are prepared locally. The empty Git metadata created during the audit was moved to `tmp/ecoMind-empty-git` after root-level Git initialization blocked subsequent sandboxed commands. Initialize Git in the intended submission checkout, publish to GitHub and verify jury access, record the demo, transfer the presentation outline and visuals to the submission format, and complete submission through the organizers.
