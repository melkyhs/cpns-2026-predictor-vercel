"""Export precomputed ML predictions and catalogs from the local CPNS FastAPI app
into static JSON and CSV files for the Vercel frontend fork.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

SOURCE_REPO = Path(r"c:\Users\ADVAN\OneDrive\Dokumen\apps\CPNS")
FORK_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = FORK_DIR / "public" / "static-data"

if str(SOURCE_REPO) not in sys.path:
    sys.path.insert(0, str(SOURCE_REPO))

from fastapi.testclient import TestClient  # noqa: E402
from app.api import app  # noqa: E402


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    client = TestClient(app)
    scenarios = ("konservatif", "moderat", "agresif")

    total_bytes = 0
    file_count = 0

    for scenario in scenarios:
        json_endpoints = [
            (
                f"/api/bootstrap?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"bootstrap_{scenario}.json",
            ),
            (
                f"/api/bootstrap?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=false",
                f"bootstrap_{scenario}_nolive.json",
            ),
            (
                f"/api/predictions?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"predictions_{scenario}.json",
            ),
            (
                f"/api/smk/catalog?scenario={scenario}&target_skd=380&enable_behavioral=true&apply_bkn_live=true",
                f"smk_{scenario}.json",
            ),
            (
                f"/api/majors/psikologi/catalog?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"major_psikologi_{scenario}.json",
            ),
            (
                f"/api/majors/manajemen/catalog?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"major_manajemen_{scenario}.json",
            ),
        ]

        for url, filename in json_endpoints:
            resp = client.get(url)
            if resp.status_code != 200:
                raise RuntimeError(f"GET {url} failed with {resp.status_code}: {resp.text[:300]}")
            data = resp.json()
            out_path = OUT_DIR / filename
            raw_json = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            out_path.write_text(raw_json, encoding="utf-8")
            sz = out_path.stat().st_size
            total_bytes += sz
            file_count += 1
            print(f"[OK] {filename} ({sz / 1024:.1f} KB)")

        csv_endpoints = [
            (
                f"/api/export/csv?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"export_ilkom_{scenario}.csv",
            ),
            (
                f"/api/smk/export/csv?scenario={scenario}&target_skd=380&enable_behavioral=true&apply_bkn_live=true",
                f"export_smk_{scenario}.csv",
            ),
            (
                f"/api/majors/psikologi/export/csv?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"export_major_psikologi_{scenario}.csv",
            ),
            (
                f"/api/majors/manajemen/export/csv?scenario={scenario}&target_skd=400&enable_behavioral=true&apply_bkn_live=true",
                f"export_major_manajemen_{scenario}.csv",
            ),
        ]

        for url, filename in csv_endpoints:
            resp = client.get(url)
            if resp.status_code != 200:
                raise RuntimeError(f"GET {url} failed with {resp.status_code}: {resp.text[:300]}")
            out_path = OUT_DIR / filename
            out_path.write_bytes(resp.content)
            sz = out_path.stat().st_size
            total_bytes += sz
            file_count += 1
            print(f"[OK] {filename} ({sz / 1024:.1f} KB)")

    print(f"DONE: {file_count} files exported, total {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()