.PHONY: setup test run up
setup:   ## create venv and install dependencies
	cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
test:    ## run backend tests
	cd backend && .venv/bin/pytest -q
run:     ## run backend locally on :8000
	cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000
up:      ## run everything with Docker on :3000
	docker compose up --build
