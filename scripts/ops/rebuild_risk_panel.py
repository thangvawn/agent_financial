"""Stage a risk panel from a saved VNINDEX history and the existing macro ingest pipeline."""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path

import pandas as pd

from risk_dashboard.data.ingest import run_ingest_to_parquet
from risk_dashboard.data.macro_auto import AutoMacroSource
from risk_dashboard.data.market_connector import DataFrameMarketSource
from risk_dashboard.modules.data_hub.application.feed_timeframes import dedupe_daily_points


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", type=Path, required=True)
    parser.add_argument("--start", type=date.fromisoformat, required=True)
    parser.add_argument("--end", type=date.fromisoformat, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    raw = args.history.read_bytes()
    history = json.loads(raw)
    if "VNINDEX" not in args.history.name or history.get("source") in (None, "", "demo", "synthetic", "unknown"):
        parser.error("Expected a sourced VNINDEX cache.")
    points = dedupe_daily_points(history["points"], "1d")
    frame = pd.DataFrame(points)
    frame["time"] = pd.to_datetime(frame["date"], utc=True).dt.tz_localize(None).dt.normalize()
    frame = frame[["time", "close", "volume"]].dropna()
    if args.end < args.start or args.end > frame.time.max().date():
        parser.error("Requested dates exceed available VNINDEX history.")
    label = f"VNINDEX {history['source']} {args.history.name} sha256={hashlib.sha256(raw).hexdigest()}"
    artifact, manifest = run_ingest_to_parquet(
        DataFrameMarketSource(frame), AutoMacroSource(), args.start, args.end,
        args.output_dir, market_label=label,
        macro_label="Yahoo USDVND=X and World Bank annual CPI/lending/FDI proxies",
    )
    print(artifact, manifest)


if __name__ == "__main__":
    main()
