# mkdocs-animated-mermaid

SHELL      := /bin/bash

VENV       := .venv
PY         := $(VENV)/bin/python
PIP        := $(VENV)/bin/pip
PYTEST     := $(VENV)/bin/pytest
MKDOCS     := $(VENV)/bin/mkdocs
CLIENT_DIR := client
ASSETS_DIR := src/mkdocs_animated_mermaid/assets

.DEFAULT_GOAL := help

.PHONY: help setup dev serve test build clean

help:
	@echo "Targets:"
	@echo "  setup   create .venv, install plugin (dev extras), install client deps, build client"
	@echo "  dev     run esbuild --watch and mkdocs serve together (Ctrl-C exits both)"
	@echo "  serve   alias for dev"
	@echo "  test    run pytest and client vitest"
	@echo "  build   build client bundle and mkdocs site (strict)"
	@echo "  clean   remove venv, node_modules, site, built assets, caches"

setup:
	@if [ ! -d "$(VENV)" ]; then \
		if command -v python3 >/dev/null 2>&1; then \
			python3 -m venv $(VENV); \
		elif command -v virtualenv >/dev/null 2>&1; then \
			virtualenv $(VENV); \
		else \
			echo "neither python3 -m venv nor virtualenv is available" >&2; exit 1; \
		fi; \
	fi
	$(PIP) install --upgrade pip
	$(PIP) install -e ".[dev]"
	cd $(CLIENT_DIR) && npm install
	cd $(CLIENT_DIR) && npm run build

dev serve:
	@if [ ! -x "$(MKDOCS)" ]; then \
		echo "$(MKDOCS) not found. Run 'make setup' first." >&2; exit 1; \
	fi
	@if [ ! -d "$(CLIENT_DIR)/node_modules" ]; then \
		echo "$(CLIENT_DIR)/node_modules not found. Run 'make setup' first." >&2; exit 1; \
	fi
	@set -m; \
	cleanup() { \
		trap - INT TERM EXIT; \
		[[ -n $$WATCH_PID ]] && kill -TERM -$$WATCH_PID 2>/dev/null; \
		[[ -n $$MKDOCS_PID ]] && kill -TERM -$$MKDOCS_PID 2>/dev/null; \
		wait 2>/dev/null; \
		exit 0; \
	}; \
	trap cleanup INT TERM EXIT; \
	( cd $(CLIENT_DIR) && exec npm run watch ) & WATCH_PID=$$!; \
	$(MKDOCS) serve -a 0.0.0.0:8000 --watch $(ASSETS_DIR) & MKDOCS_PID=$$!; \
	wait -n $$WATCH_PID $$MKDOCS_PID 2>/dev/null || true

test:
	$(PYTEST)
	cd $(CLIENT_DIR) && npm test

build:
	cd $(CLIENT_DIR) && npm run build
	$(MKDOCS) build --strict

clean:
	rm -rf $(VENV) $(CLIENT_DIR)/node_modules site $(CLIENT_DIR)/dist
	rm -rf $(ASSETS_DIR)/animated-mermaid.js $(ASSETS_DIR)/animated-mermaid.js.map
	rm -rf $(ASSETS_DIR)/animated-mermaid.css $(ASSETS_DIR)/animated-mermaid.css.map
	rm -rf .pytest_cache .ruff_cache .mypy_cache
	find . -type d -name __pycache__ -prune -exec rm -rf {} +
	find . -type d -name "*.egg-info" -prune -exec rm -rf {} +
