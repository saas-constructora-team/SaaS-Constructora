Set up CI/CD pipelines for frontend and AI-enabled web applications based on modern CI stages (dependencies, build, lint, format, type-checking, tests, plus AI evaluation and prompt/schema checks). Use when the user asks to configure CI/CD, GitHub Actions, GitLab CI, or automated quality gates for frontend or AI/LLM-backed web apps.

Instructions
Frontend AI CI Pipeline
Summary
Design and generate CI/CD pipelines that combine classic frontend quality gates (dependency installation, build, linting, formatting, TypeScript checks, unit/integration tests) with AI engineering validation checks (prompt/schema integrity, regression benchmarks, and guardrails). Use this skill to produce actionable pipeline workflows, configuration files, and step-by-step verification guides.

When to Use
The user asks to create or adapt a CI/CD pipeline for a frontend project or web app with AI/LLM features.
The user wants automated checks for dependencies, build compilation, ESLint, Prettier, TypeScript (tsc), or test suites.
The user wants to add AI engineering quality gates (such as prompt contract tests, output schema validation, or evaluation suites) alongside standard frontend CI steps.
Steps
Map the Target Stack and Gates: Identify the frontend framework/bundler, package manager, test runner, and any AI/LLM integration points (prompts, structured outputs, agent tools, or evaluation datasets). Keep a single default pipeline structure and note optional extensions only where needed.
Enforce Core Frontend CI Stages: Order the pipeline so fast/static checks and dependency/build verification catch issues early:
Install dependencies deterministically (npm ci or lockfile-backed install).
Run linting (npm run lint) and formatting checks (npm run format or format check script) so style and lint issues are caught consistently.
Run TypeScript type checking (npx tsc --noEmit or npm run tsc) to catch type mismatches before runtime.
Run build (npm run build) to verify bundle compilation and asset resolution.
Run automated tests (npm test) to verify component and integration behavior.
Add AI Engineering CI Checks (When AI Features Exist): Integrate AI-specific verification without blocking fast static feedback unnecessarily:
Validate prompt templates, model configurations, and JSON/Zod schemas used by frontend or BFF clients.
Run deterministic mock/fixture tests for streaming UI states, tool/function call rendering, and fallback/error states.
Run offline evaluation or regression checks on golden datasets in CI or scheduled/release workflows when live LLM calls or latency thresholds apply.
Provide Concrete Config and Verification Steps: Output ready-to-use CI configuration (such as GitHub Actions YAML), explain why each stage matters, and give exact commands the developer can run locally before pushing. Mark any remote secret setup or deployment target steps that must be completed manually in the target platform.
Gotchas
Avoid running expensive live LLM calls on every minor typo or style commit if deterministic unit and schema tests can catch regressions first; reserve live model evals for pull requests targeting main or scheduled runs.
Do not hardcode API keys or provider credentials in workflow files; reference repository/environment secrets and handle missing keys gracefully in offline/CI runs.
Ensure non-interactive flags are used in CI commands (such as CI mode in test runners and --noEmit for type checks) so pipelines never hang waiting for prompts.