"""
Pylc — a calculator that computes in Python.

Flask serves a single beautiful page; the keypad posts expressions to
/api/calc, which evaluates them with the safe engine in calc_engine.py and
returns the formatted result. Ready to deploy (gunicorn / Docker / Render).
"""
from __future__ import annotations
import os
from flask import Flask, render_template, request, jsonify

from calc_engine import evaluate, format_result, CalcError

app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/calc")
def calc():
    data = request.get_json(silent=True) or {}
    expression = str(data.get("expression", ""))
    try:
        result = evaluate(expression)
        return jsonify({"ok": True, "expression": expression, "result": format_result(result)})
    except CalcError as err:
        return jsonify({"ok": False, "expression": expression, "error": str(err)})
    except Exception:
        return jsonify({"ok": False, "expression": expression, "error": "could not evaluate"})


@app.get("/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=bool(os.environ.get("FLASK_DEBUG")))
