"""Adapted from AgentTrading AutoQuant. See NOTICE and LICENSE in this package."""
import itertools
import math
import random


def generate_candidates(specs, max_evals, seed=42):
    if not specs:
        return [{}]
    values = []
    for spec in specs:
        count = int(math.floor((spec.max_val - spec.min_val) / spec.step + 1e-9)) + 1
        seq = [spec.min_val + i * spec.step for i in range(count)]
        seq = [int(v) if spec.param_type == "int" else round(v, 10) for v in seq]
        values.append(list(dict.fromkeys(seq)))
    total = math.prod(map(len, values))
    keys = [s.name for s in specs]
    if total <= max_evals:
        return [dict(zip(keys, vals, strict=True)) for vals in itertools.product(*values)]
    # Sample flat product indices: finite budget even with duplicate defaults
    # or large grids, without materializing the Cartesian product.
    rng = random.Random(seed)
    indices = set()
    while len(indices) < max_evals:
        indices.add(rng.randrange(total))
    result = [{s.name: s.default_val for s in specs}]
    for index in sorted(indices):
        vals = []
        for choices in reversed(values):
            index, offset = divmod(index, len(choices))
            vals.append(choices[offset])
        sample = dict(zip(keys, reversed(vals), strict=True))
        if sample not in result:
            result.append(sample)
    return result[:max_evals]


def fold_boundaries(length, config):
    width = length // (config.validation_folds + 2)
    if width < config.min_validation_bars or 2 * width - config.validation_gap_bars < 30:
        raise ValueError("Insufficient development bars for the configured fit/validation windows")
    return [(2 * width + i * width - config.validation_gap_bars, 2 * width + i * width,
             length if i == config.validation_folds - 1 else (3 + i) * width)
            for i in range(config.validation_folds)]
