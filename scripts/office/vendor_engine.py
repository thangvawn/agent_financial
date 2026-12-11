"""Package the Python source of a local AgentTrading checkout, without its data or credentials."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from setuptools.build_meta import build_wheel

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    args = parser.parse_args()
    source = args.checkout.resolve()
    dest = Path(__file__).resolve().parents[2] / "integrations/trading-office"
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp)
        for name in ("pyproject.toml", "LICENSE", "README.md"):
            shutil.copyfile(source/name, stage/name)
        for package in ("tradingagents", "cli"):
            for path in (source/package).rglob("*"):
                if not path.is_file() or any(part.startswith(".") or part in ("static", "__pycache__") for part in path.relative_to(source).parts):
                    continue
                if path.suffix not in (".py", ".svg", ".json", ".gz"):
                    continue
                target = stage/path.relative_to(source)
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, target)
        # Adapt the upstream Office entry points to the host application's direct provider.
        office = stage / "tradingagents" / "office"
        shutil.copyfile(dest/"provider"/"direct.py", office/"direct.py")
        shutil.copyfile(dest/"provider"/"models.py", office/"models.py")
        (office/"gateway.py").unlink()
        subprocess.run(["git", "apply", str(dest/"provider"/"server.patch")], cwd=stage, check=True)
        vendors = stage / "tradingagents" / "dataflows" / "vendors"
        for name in ("google_news_rss.py", "reddit_oauth.py", "public_sentiment.py", "northstar_news.py", "f247.py"):
            shutil.copyfile(dest/"data_sources"/name, vendors/name)
        subprocess.run(["git", "apply", str(dest/"data_sources"/"engine.patch")], cwd=stage, check=True)
        subprocess.run(["git", "apply", str(dest/"data_sources"/"sentiment.patch")], cwd=stage, check=True)
        identity = dest.parents[1] / "src/risk_dashboard/modules/pro_lab/application/vn_news_identity.py"
        shutil.copyfile(identity, vendors / identity.name)
        subprocess.run(["git", "apply", str(dest/"data_sources"/"press.patch")], cwd=stage, check=True)
        for name in ("forum.patch", "stocktwits.patch"):
            subprocess.run(["git", "apply", str(dest/"data_sources"/name)], cwd=stage, check=True)
        os.chdir(stage)
        wheel = build_wheel(str(dest/"packages"))
        print(wheel, hashlib.sha256((dest/"packages"/wheel).read_bytes()).hexdigest())
    shutil.copyfile(source/"LICENSE", dest/"LICENSE")

if __name__ == "__main__":
    main()
