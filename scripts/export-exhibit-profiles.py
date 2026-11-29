#!/usr/bin/env python3
"""Build the public gallery catalog from the reviewed thesis workbook."""

import argparse
import json
import re
from fractions import Fraction
from pathlib import Path

from openpyxl import load_workbook
from PIL import Image


FAMILIES = ("HAP", "ANG", "SAD", "FEA", "DIS", "ANX", "SUR", "CON", "AMU", "SER")
MENTION_ONLY = {"CON", "AMU"}
ROOT = Path(__file__).resolve().parents[1]
STIMULI = ROOT / "docs" / "stimuli"
OUTPUT = ROOT / "exhibit" / "src" / "collection.json"
FRAMES = ROOT / "exhibit" / "public" / "frames"
ROUNDS = (
    ("ANX", ("W15_D20_G16_R02.png", "W55_D00_G32_R03.png", "W35_D00_G08_R09.png")),
    ("ANG", ("W35_D20_G16_R09.png", "W35_D40_G32_R08.png", "W35_D40_G08_R06.png")),
    ("SER", ("W55_D40_G16_R05.png", "W15_D20_G16_R06.png", "W35_D20_G32_R03.png")),
)


def load_profiles(source: Path) -> dict:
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
    return images


def make_collection(images: dict) -> dict:
    def mention_rate(file, family):
        row = images[file]
        return Fraction(row["mentions"][family], row["eligible"] or 1)

    assignments = {family: [] for family in FAMILIES}
    for file, row in sorted(images.items()):
        mentions = row["mentions"]
        best = max(mentions.values())
        for family, count in mentions.items():
            if count > 0 and (count == best or family in MENTION_ONLY):
                assignments[family].append(file)

    rooms = {}
    for family in FAMILIES:
        files = assignments[family]
        cover = max(files, key=lambda file: (mention_rate(file, family), images[file]["eligible"]), default=None)
        prints = [cover, *(file for file in files if file != cover)] if cover else []
        rooms[family] = {"cover": cover, "prints": prints, "mentionOnly": family in MENTION_ONLY}

    rounds = []
    for family, files in ROUNDS:
        if any(not images[file]["eligible"] for file in files):
            raise ValueError(f"The {family} challenge requires eligible responses for all three prints")
        best = max(mention_rate(file, family) for file in files)
        answers = [file for file in files if mention_rate(file, family) == best]
        rounds.append({"family": family, "prints": files, "answers": answers})

    return {"rooms": rooms, "rounds": rounds}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    args = parser.parse_args()
    collection = make_collection(load_profiles(args.workbook))
    OUTPUT.write_text(json.dumps(collection, indent=2) + "\n", encoding="utf-8")
    FRAMES.mkdir(exist_ok=True)
    for file in {room["cover"] for room in collection["rooms"].values()} - {None}:
        with Image.open(STIMULI / file) as image:
            thumbnail = image.resize((512, 512), Image.Resampling.LANCZOS)
            thumbnail.save(FRAMES / Path(file).with_suffix(".webp"), quality=89, method=6)
    print(f"Exported gallery membership and challenge answers to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
