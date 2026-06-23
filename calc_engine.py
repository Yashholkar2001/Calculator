"""
Safe math expression evaluator.

This is the heart of the calculator — all arithmetic happens here, in Python.
It parses the expression into an AST and walks it manually, so ONLY the
operators / functions / constants we whitelist can run. There is no `eval()`
on user input, so it is safe to expose over HTTP.
"""
from __future__ import annotations
import ast
import math
import operator

MAX_EXPR_LEN = 1000      # reject absurdly long input
MAX_POW = 1e4            # guard against gigantic exponents (e.g. 9**9**9)


class CalcError(Exception):
    """Raised for any expression we refuse to or cannot evaluate."""


_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}

_CONSTS = {"pi": math.pi, "e": math.e, "tau": math.tau}


def _cbrt(x):
    return math.copysign(abs(x) ** (1.0 / 3.0), x)


def _factorial(x):
    if x < 0 or (isinstance(x, float) and not x.is_integer()):
        raise CalcError("factorial needs a non-negative whole number")
    return math.factorial(int(x))


_FUNCS = {
    "sin": math.sin, "cos": math.cos, "tan": math.tan,
    "asin": math.asin, "acos": math.acos, "atan": math.atan,
    "sinh": math.sinh, "cosh": math.cosh, "tanh": math.tanh,
    "sqrt": math.sqrt, "cbrt": _cbrt,
    "log": math.log10, "log10": math.log10, "log2": math.log2, "ln": math.log,
    "exp": math.exp, "abs": abs, "fabs": math.fabs,
    "floor": math.floor, "ceil": math.ceil, "round": round,
    "radians": math.radians, "degrees": math.degrees,
    "factorial": _factorial,
    "pow": pow, "hypot": math.hypot, "gcd": math.gcd,
}

# user-facing symbols -> python operators / names
_REPLACEMENTS = {
    "×": "*", "·": "*", "÷": "/", "−": "-", "—": "-",
    "π": "pi", "τ": "tau", "^": "**", ",": ".",
}


def _normalize(expr: str) -> str:
    for symbol, py in _REPLACEMENTS.items():
        expr = expr.replace(symbol, py)
    return expr.strip()


def _eval(node):
    if isinstance(node, ast.Expression):
        return _eval(node.body)

    # numeric literal
    if isinstance(node, ast.Constant):
        if isinstance(node.value, bool) or not isinstance(node.value, (int, float)):
            raise CalcError("only numbers are allowed")
        return node.value

    # binary operation
    if isinstance(node, ast.BinOp):
        op = _BIN_OPS.get(type(node.op))
        if op is None:
            raise CalcError("that operator is not allowed")
        left = _eval(node.left)
        right = _eval(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > MAX_POW:
            raise CalcError("exponent too large")
        return op(left, right)

    # unary +/-
    if isinstance(node, ast.UnaryOp):
        op = _UNARY_OPS.get(type(node.op))
        if op is None:
            raise CalcError("that operator is not allowed")
        return op(_eval(node.operand))

    # function call: sin(...), sqrt(...), etc.
    if isinstance(node, ast.Call):
        if node.keywords or not isinstance(node.func, ast.Name):
            raise CalcError("invalid function call")
        fn = _FUNCS.get(node.func.id)
        if fn is None:
            raise CalcError(f"unknown function '{getattr(node.func, 'id', '?')}'")
        return fn(*[_eval(a) for a in node.args])

    # named constant: pi, e, tau
    if isinstance(node, ast.Name):
        if node.id in _CONSTS:
            return _CONSTS[node.id]
        raise CalcError(f"unknown name '{node.id}'")

    raise CalcError("unsupported expression")


def evaluate(expr: str):
    """Evaluate a math expression string and return an int/float, or raise CalcError."""
    if not expr or not expr.strip():
        raise CalcError("empty expression")
    if len(expr) > MAX_EXPR_LEN:
        raise CalcError("expression too long")

    expr = _normalize(expr)

    try:
        tree = ast.parse(expr, mode="eval")
    except SyntaxError:
        raise CalcError("syntax error")

    try:
        result = _eval(tree)
    except CalcError:
        raise
    except ZeroDivisionError:
        raise CalcError("can't divide by zero")
    except (ValueError, OverflowError) as ex:
        raise CalcError(str(ex) or "math error")
    except Exception:
        raise CalcError("could not evaluate")

    if isinstance(result, complex):
        raise CalcError("result is not a real number")
    return result


def format_result(result) -> str:
    """Render a result the way a calculator screen would."""
    if isinstance(result, float):
        if math.isinf(result):
            return "∞" if result > 0 else "-∞"
        if math.isnan(result):
            raise CalcError("not a number")
        if result.is_integer() and abs(result) < 1e16:
            return str(int(result))
        return f"{result:.10g}"
    return str(result)
