# Commands for working on Casefile locally. Run `make` or `make help` to list them.
# Everything runs in Docker, so the only thing you need installed is Docker.

COMPOSE = docker compose

# The service `make shell` opens: engine, web or db.
s ?= engine

.DEFAULT_GOAL := help
.PHONY: help dev down logs shell check eval reset

help: ## List every command
	@grep -E '^[a-z]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  make %-8s %s\n", $$1, $$2}'

dev: ## Start everything with live reload; then open http://admin.casefile.localhost
	@test -f .env || cp .env.example .env
	$(COMPOSE) up --build

down: ## Stop everything; the database keeps its data
	$(COMPOSE) down

logs: ## Follow the logs of every service
	$(COMPOSE) logs --follow

shell: ## Open a shell in a service: make shell s=engine | s=web | s=db (psql)
ifeq ($(s),db)
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'
else
	$(COMPOSE) exec $(s) sh
endif

check: ## Run every check: lint, format, types and tests
	$(COMPOSE) exec engine ruff check .
	$(COMPOSE) exec engine ruff format --check .
	$(COMPOSE) exec engine pyright
	$(COMPOSE) exec engine pytest
	$(COMPOSE) exec web npm run lint
	$(COMPOSE) exec web npm run format:check
	$(COMPOSE) exec web npm run typecheck
	$(COMPOSE) exec web npm test

eval: ## Run the AI evals on the real model; costs a few cents
	$(COMPOSE) exec engine python -m evals.builder.receive.run
	$(COMPOSE) exec engine python -m evals.builder.research.run
	$(COMPOSE) exec engine python -m evals.builder.extract_requirements.run
	$(COMPOSE) exec engine python -m evals.builder.reflect.run
	$(COMPOSE) exec engine python -m evals.builder.draft_rules.run
	$(COMPOSE) exec engine python -m evals.checker.confirm_document.run
	$(COMPOSE) exec engine python -m evals.checker.extract_facts.run

reset: ## Delete the database and its data, then start everything fresh
	$(COMPOSE) down --volumes
	$(COMPOSE) up --build --detach
