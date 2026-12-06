from collections import defaultdict
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import json
from math import trunc
import re
import unicodedata


BUCKET_COUNT = 96
DATA_URL = "https://download.geonames.org/export/dump/"
DESTINATION = Path(__file__).resolve().parents[1] / "docs/assets/cities"


def download(name):
    with urlopen(DATA_URL + name, timeout=25) as response:
        return response.read()


def normalize(name):
    return "".join(
        character
        for character in unicodedata.normalize("NFKD", name)
        if not unicodedata.category(character).startswith("M")
    ).lower().strip()


def city_bucket(name):
    return (ord(name[0]) * 31 + ord(name[1])) % BUCKET_COUNT


def coordinates(values):
    return [trunc(float(value) * 10_000) / 10_000 if value is not None else None for value in values]


def city_aliases(name, candidates):
    seen = {normalize(name)}
    aliases = []
    for candidate in candidates:
        key = normalize(candidate)
        if key in seen or not re.fullmatch("[a-z][a-z ]{2,39}", key):
            continue
        aliases.append(candidate)
        seen.add(key)
        if len(aliases) == 5:
            break
    return aliases


def read_cities(city_text, regions):
    ranked = []
    for line in city_text.splitlines():
        fields = line.split("\t")
        city_id, name, ascii_name, alternate_names = fields[:4]
        country, admin = fields[8], fields[10]
        if not name or not re.fullmatch("[A-Z]{2}", country):
            continue
        region = country + "." + admin
        if region not in regions:
            region = country
        aliases = city_aliases(name, [ascii_name, *alternate_names.split(",")])
        city = [int(city_id), name, region, *coordinates(fields[4:6])]
        if aliases:
            city.append(aliases)
        ranked.append((int(fields[14] or 0), city))

    return [city for _, city in sorted(ranked, key=lambda item: (-item[0], item[1][1]))]


def split_index(cities):
    buckets = defaultdict(list)
    for city in cities:
        aliases = city[5] if len(city) == 6 else []
        keys = set()
        for alias in [city[1], *aliases]:
            name = normalize(alias)
            names = [name, *re.split(r"[\s.'’\-]+", name)]
            keys.update(city_bucket(key) for key in names if len(key) >= 2)
        for bucket in keys:
            buckets[bucket].append(city)
    return buckets


def fetch_source():
    with ThreadPoolExecutor(max_workers=2) as pool:
        cities = pool.submit(download, "cities15000.zip")
        admin_regions = pool.submit(download, "admin1CodesASCII.txt")
        with ZipFile(BytesIO(cities.result())) as archive:
            text = archive.read("cities15000.txt").decode("utf-8")
        regions = {
            fields[0]: fields[1]
            for line in admin_regions.result().decode("utf-8").splitlines()
            if len(fields := line.split("\t")) >= 2
        }

    return regions, read_cities(text, regions)


def main():
    cli = ArgumentParser()
    cli.add_argument("--from-index", type=Path, help="Split an existing GeoNames city index without another download.")
    cli.add_argument("--coordinates", type=Path, help="JSON of GeoNames city IDs mapped to latitude and longitude.")
    args = cli.parse_args()
    if args.from_index:
        source = json.loads(args.from_index.read_text(encoding="utf-8"))
        regions = source["regions"]
        locations = json.loads(args.coordinates.read_text(encoding="utf-8")) if args.coordinates else {}
        source_cities = [
            [*row[:3], *coordinates(locations.get(str(row[0]), [None, None])), *row[3:]]
            for row in source["cities"]
        ]
    else:
        regions, source_cities = fetch_source()

    buckets = split_index(source_cities)
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for index in range(BUCKET_COUNT):
        cities = buckets[index]
        area_codes = sorted({city[2] for city in cities if city[2] in regions})
        result = {"regions": {code: regions[code] for code in area_codes}, "cities": cities}
        target = DESTINATION / f"{index:02d}.json"
        target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"Indexed {len(source_cities)} cities across {BUCKET_COUNT} search files.")


if __name__ == "__main__":
    main()
