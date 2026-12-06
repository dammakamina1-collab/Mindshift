# EcoMind AI

Build a French-first decision-support tool for Tunisian public administrations. Excel, PDF, Word, and Simple Prompt are categories only. Never accept documents or call a paid AI API.

- Preserve the supplied challenge brief and raw dataset byte-for-byte. Query Length is generated output: 300, 1000, 1500, or 2000 tokens.
- Preserve model names and reasoning variants sharing API IDs. Keep missing benchmarks null. Investigate conflicts and outliers before exclusion.
- Train regressors offline. Split by unique snapshot date, fit preprocessing on training dates, select on validation dates, and reserve final test dates for evaluation. Use the reviewed predictor allowlist in `backend/data/common.py`.
- Compare recommendations using equivalent task, snapshot, output length, volume, and constraints. Keep failed constraints explicit and distinguish benchmark proxies, dataset estimates, and predictions.
- Keep Academy ranking independent of model ranking. Cite authentic sources and distinguish proposals from partnerships.
- Regenerate evidence and run Python tests, frontend lint, typecheck, and build before declaring changes verified. Never claim external publication, recording, or submission without evidence.
