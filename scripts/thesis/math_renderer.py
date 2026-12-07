"""Render display LaTeX equations to crisp STIX PNGs and convert inline LaTeX to Unicode."""
from __future__ import annotations

import hashlib
import re
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

plt.rcParams["mathtext.fontset"] = "stix"
plt.rcParams["font.family"] = "STIXGeneral"

SUB_MAP = str.maketrans("0123456789ijkmnptvh", "₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙₚₜᵥₕ")
SUP_MAP = str.maketrans("0123456789dT+-()", "⁰¹²³⁴⁵⁶⁷⁸⁹ᵈᵀ⁺⁻⁽⁾")

TOKEN_REPL = [
    (r"\\mathbb\{R\}\^d", "ℝᵈ"),
    (r"\\mathbb\{R\}\^\{?3\\times 3\}?", "ℝ^(3×3)"),
    (r"\\mathbb\{R\}\^3", "ℝ³"),
    (r"\\mathbb\{P\}", "P"),
    (r"\\mathcal\{O\}", "O"),
    (r"\\mathcal\{F\}", "F"),
    (r"\\mathcal\{N\}", "N"),
    (r"\\hat\{\\boldsymbol\{\\Sigma\}\}_p", "Σ̂ₚ"),
    (r"\\boldsymbol\{\\Sigma\}_k", "Σₖ"),
    (r"\\boldsymbol\{\\mu\}_k", "μₖ"),
    (r"\\boldsymbol\{\\varepsilon\}_t", "εₜ"),
    (r"\\hat\{\\sigma\}_\{\\text\{exp\}\}", "σ̂_exp"),
    (r"\\hat\{\\sigma\}_\{t\+1\}\^2", "σ̂²ₜ₊₁"),
    (r"\\sigma_t\^2", "σ²ₜ"),
    (r"\\tilde\{s\}_i", "s̃ᵢ"),
    (r"\\phi_i", "φᵢ"),
    (r"\\phi_0", "φ₀"),
    (r"\\tau_h", "τₕ"),
    (r"\\alpha_1", "α₁"),
    (r"\\beta_1", "β₁"),
    (r"\\mu_\{k,1\}", "μₖ,₁"),
    (r"p_\{\\max\}", "p_max"),
    (r"\\text\{DecisionScore\}", "DecisionScore"),
    (r"\\text\{Top-5\}", "Top-5"),
    (r"\\text\{vol\}_\{10,t\}", "vol₁₀,ₜ"),
    (r"\\text\{([^}]*)\}", r"\1"),
    (r"\\mathbf\{([^}]*)\}", r"\1"),
    (r"\\sqrt\{([^}]+)\}", r"√(\1)"),
    (r"\\rightarrow|\\to", "→"),
    (r"\\leftarrow", "←"),
    (r"\\leftrightarrow", "↔"),
    (r"\\subseteq", "⊆"),
    (r"\\setminus", "∖"),
    (r"\\in\b", "∈"),
    (r"\\mid", "|"),
    (r"\\le\b|\\leq\b", "≤"),
    (r"\\ge\b|\\geq\b", "≥"),
    (r"\\pm", "±"),
    (r"\\times", "×"),
    (r"\\cdot", "·"),
    (r"\\ln\b", "ln"),
    (r"\\sum", "∑"),
    (r"\\sim", "~"),
    (r"\\alpha", "α"),
    (r"\\beta", "β"),
    (r"\\eta", "η"),
    (r"\\mu", "μ"),
    (r"\\omega", "ω"),
    (r"\\sigma", "σ"),
    (r"\\tau", "τ"),
    (r"\\phi", "φ"),
    (r"\\top", "ᵀ"),
    (r"\\dots", "…"),
    (r"\\_", "_"),
    (r"\\%", "%"),
    (r"\{,\}", ","),
    (r"\\,|\\;|\\left|\\right|\\Big|\\big", ""),
    (r"\\\{", "{"),
    (r"\\\}", "}"),
]


def _prep_mpl_tex(latex: str) -> str:
    s = latex.strip()
    s = re.sub(r"\\text\{([^}]*)\}", r"\\mathrm{\1}", s)
    s = re.sub(r"\\boldsymbol\{([^}]*)\}", r"\\mathbf{\1}", s)
    s = re.sub(r"\\ge\b", r"\\geq", s)
    s = re.sub(r"\\le\b", r"\\leq", s)
    s = s.replace(r"\Big[", r"\left[").replace(r"\Big]", r"\right]")
    s = s.replace(r"\{,\}", ",")
    return s


def render_display_equation(latex: str, out_dir: Path, eq_num: str | None = None) -> Path:
    """Render a display LaTeX formula into a crisp STIX PNG and return its path."""
    out_dir.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha1(f"{latex}|{eq_num or ''}".encode("utf-8")).hexdigest()[:12]
    out_path = out_dir / f"eq_{digest}.png"
    mpl_tex = _prep_mpl_tex(latex)

    fig = plt.figure(figsize=(8.6, 0.95), dpi=300)
    fig.patch.set_facecolor("white")
    ax = fig.add_axes([0, 0, 1, 1])
    ax.axis("off")
    ax.text(0.5, 0.5, f"${mpl_tex}$", ha="center", va="center", fontsize=13.5, color="#111827")
    if eq_num:
        ax.text(0.98, 0.5, f"({eq_num})", ha="right", va="center", fontsize=11.5, color="#374151")
    fig.savefig(out_path, dpi=300, facecolor="white", bbox_inches="tight", pad_inches=0.08)
    plt.close(fig)
    return out_path


def _convert_sub_sup(s: str) -> str:
    s = re.sub(r"_\{([^}]+)\}", lambda m: m.group(1).translate(SUB_MAP) if all(c in "0123456789ijkmnptvh" for c in m.group(1)) else f"_{m.group(1)}", s)
    s = re.sub(r"_([0-9ijkmnptvh])", lambda m: m.group(1).translate(SUB_MAP), s)
    s = re.sub(r"\^\{([^}]+)\}", lambda m: m.group(1).translate(SUP_MAP) if all(c in "0123456789dT+-()" for c in m.group(1)) else f"^{m.group(1)}", s)
    s = re.sub(r"\^([0-9dT])", lambda m: m.group(1).translate(SUP_MAP), s)
    return s


def inline_expr_to_unicode(expr: str) -> str:
    """Convert one inline LaTeX math expression (without $) into clean Unicode."""
    s = expr.strip()
    s = re.sub(r"\\frac\{([^}]+)\}\{([^}]+)\}", r"(\1) / (\2)", s)
    for pat, rep in TOKEN_REPL:
        s = re.sub(pat, rep, s)
    s = _convert_sub_sup(s)
    s = s.replace("\\", "")
    # Clean stray brace wrappers around plain args while preserving set braces if needed
    s = re.sub(r"(?<! )\{([^{}]+)\}(?! )", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def clean_inline_math(text: str) -> str:
    """Replace every inline $...$ expression in text with clean Unicode."""
    return re.sub(r"(?<!\$)\$(?!\$)([^\n$]+?)(?<!\$)\$(?!\$)", lambda m: inline_expr_to_unicode(m.group(1)), text)
