.PHONY: install dev test lint fmt build build-backend build-frontend docker-build up down logs clean backup-db

install:
	pip install -e ".[dev,auto]"
	cd frontend && npm ci

dev:
	uvicorn risk_dashboard.api.main:app --reload --app-dir src --host 0.0.0.0

OFFICE_PYTHON ?= python3.12
.PHONY: install-office dev-office

install-office:
	$(OFFICE_PYTHON) -m venv .venv-office
	.venv-office/bin/python -m pip install "fastapi>=0.109" "uvicorn>=0.27" integrations/trading-office/packages/tradingagents-*.whl
	.venv-office/bin/python -m pip install --force-reinstall --no-deps integrations/trading-office/packages/tradingagents-*.whl

dev-office:
	.venv-office/bin/python scripts/office/run_local.py

dev-frontend:
	cd frontend && npm run dev

test:
	.venv/bin/python scripts/qa/run_isolated_tests.py -- --tb=short

test-fast:
	.venv/bin/python scripts/qa/run_isolated_tests.py -j auto -- --tb=short -q

test-cov:
	python scripts/qa/run_isolated_tests.py -- --cov=risk_dashboard --cov-report=term-missing --cov-report=html

lint:
	ruff check src/ tests/
	cd frontend && npm run lint

fmt:
	ruff format src/ tests/
	ruff check --fix src/ tests/

build: build-backend build-frontend

build-backend:
	PYTHONPATH=src PYTHONPYCACHEPREFIX=.local-dev/pycache python3 -m compileall -q src/risk_dashboard

build-frontend:
	cd frontend && npm run build

docker-build:
	# Separate Bake sessions avoid non-ASCII shared-key errors in Unicode paths.
	docker compose build app
	docker compose build social-worker

up: docker-build
	docker compose up -d --no-build

down:
	docker compose down

logs:
	docker compose logs -f app

clean:
	find src tests scripts -type d -name __pycache__ -prune -exec rm -rf {} +
	rm -rf output frontend/output build htmlcov .coverage coverage test-results playwright-report
	rm -rf .local-dev/.pytest_cache .local-dev/.ruff_cache .local-dev/.pycache_tmp .local-dev/pycache

backup-db:
	./scripts/ops/backup_sqlite.sh data/db/northstar.db data/backups
