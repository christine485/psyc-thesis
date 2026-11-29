#!/usr/bin/env python3
"""Export public image-level counts from the reviewed thesis workbook."""

import argparse
import json
import re
from pathlib import Path

from openpyxl import load_workbook


FAMILIES = ("HAP", "ANG", "SAD", "FEA", "DIS", "ANX", "SUR", "CON", "AMU", "SER")
ROOT = Path(__file__).resolve().parents[1]
STIMULI = ROOT / "docs" / "stimuli"
OUTPUT = ROOT / "docs" / "exhibit" / "image-profiles.json"


def export_profiles(source: Path) -> list[dict]:
    expected = {path.name for path in STIMULI.glob("W*_D*_G*_R*.png")}
    workbook = load_workbook(source, read_only=True, data_only=True)
    images = {}
    try:
        rows = iter(workbook["Image_AllComplete"].values)
        headers = next(rows)
        filename_column = headers.index("stimulus")
        eligible_column = headers.index("n_eligible_chinese")
        count_columns = {family: headers.index(f"{family}_n") for family in FAMILIES}

        for row in rows:
            file = row[filename_column]
            if all(value is None for value in row):
                continue
            if not isinstance(file, str) or not re.fullmatch(r"W\d{2}_D\d{2}_G\d{2}_R\d{2}\.png", file):
                raise ValueError(f"Invalid stimulus filename: {file!r}")
            if file in images:
                raise ValueError(f"Repeated stimulus: {file}")

            eligible = row[eligible_column]
            if type(eligible) is not int or eligible < 0:
                raise ValueError(f"Invalid eligible response count for {file}")

            mentions = {}
            for family, column in count_columns.items():
                count = row[column]
                if type(count) is not int or not 0 <= count <= eligible:
                    raise ValueError(f"Invalid {family} mention count for {file}")
                mentions[family] = count

            images[file] = {"file": file, "eligible": eligible, "mentions": mentions}
    finally:
        workbook.close()

    if set(images) != expected:
        raise ValueError(
            f"Workbook does not match the stimulus collection "
            f"({len(expected - images.keys())} missing, {len(images.keys() - expected)} extra)"
        )
    return [images[file] for file in sorted(images)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    args = parser.parse_args()
    images = export_profiles(args.workbook)
    rows = [json.dumps(image, ensure_ascii=False) for image in images]
    data = '{\n  "version": 1,\n  "images": [\n    ' + ',\n    '.join(rows) + '\n  ]\n}\n'
    OUTPUT.write_text(data, encoding="utf-8")
    print(f"Exported aggregate counts for {len(images)} images to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
