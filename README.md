# Pylc — Python Calculator

A beautiful, deploy-ready calculator. The UI is built with **Tailwind CSS**
(visual design) + **Bootstrap** (history offcanvas & toasts); every result is
computed on the server in **Python** via a safe, `eval`-free math engine.

![stack](https://img.shields.io/badge/Flask-3-black) ![py](https://img.shields.io/badge/Python-3.10%2B-blue) ![ui](https://img.shields.io/badge/UI-Tailwind%20%2B%20Bootstrap-7c5cfc)

## Features

- **Standard + Scientific** modes (sin/cos/tan, ln, log, √, powers, π, e, x!).
- **Live preview** — the result updates as you type, computed in Python.
- **Safe evaluation** — expressions are parsed to an AST and only whitelisted
  operators/functions run. No `eval()` on user input.
- **History** panel (Bootstrap offcanvas), saved in `localStorage`; click any
  entry to reuse it.
- **Light / Dark** themes, full **keyboard** support, mobile-responsive.
- Endpoints: `GET /` (app), `POST /api/calc` (compute), `GET /health`.

## Project layout

```
Calculator/
├─ app.py              # Flask app + routes
├─ calc_engine.py      # safe AST math evaluator (the Python computation)
├─ requirements.txt
├─ Procfile            # Heroku / Render: gunicorn app:app
├─ Dockerfile          # container deploy
├─ render.yaml         # one-click Render blueprint
├─ templates/index.html
└─ static/
   ├─ css/style.css
   └─ js/calculator.js
```

## Run locally

```bash
cd Calculator
python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open **http://localhost:5000**.

Production server (same as deploy):

```bash
gunicorn app:app --bind 0.0.0.0:5000
```

## Keyboard shortcuts

| Key | Action | Key | Action |
|---|---|---|---|
| `0-9 . ( )` | input | `Enter` / `=` | evaluate |
| `+ - * / ^` | operators | `Backspace` | delete |
| `%` | percent | `Esc` | clear |
| `H` | history | `T` | theme |

## Deploy

**Render** (free): push to GitHub → New Web Service → it reads `render.yaml`.
Or set Build `pip install -r requirements.txt`, Start `gunicorn app:app --bind 0.0.0.0:$PORT`.

**Heroku:** `git push heroku main` (uses the `Procfile`).

**Docker:**
```bash
docker build -t pylc .
docker run -p 8000:8000 pylc      # http://localhost:8000
```

## API

```bash
curl -X POST http://localhost:5000/api/calc \
  -H "Content-Type: application/json" \
  -d '{"expression": "sqrt(2)*sin(pi/4)+3^2"}'
# {"ok": true, "expression": "...", "result": "10"}
```
