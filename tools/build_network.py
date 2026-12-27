"""Turns one day of the TEC timetable into public/data/network.bin, the moving map of the Interligne section.

    python3 tools/build_network.py                      today's timetable, downloaded from Belgian Mobility (about 90 MB)
    python3 tools/build_network.py --archive tec.zip    an archive already downloaded
    python3 tools/build_network.py --date 2027-01-12    another day

The page only needs to know where each vehicle should be at a given minute, seen from far away. So stops with the same
name become one point, and a trip is a pattern (its stops, and how the trip's duration is shared between them), a start
and a duration. The whole network for a day fits in a few hundred kilobytes.

network.bin is gzip. Once unpacked, little-endian: uint32 length of the header, the header (JSON, padded to 4 bytes),
then the arrays in the order of header["arrays"], each padded to 4 bytes.

Timetables: LETEC - Open Data via Belgian Mobility, CC BY 4.0.
"""

import argparse
import csv
from collections import defaultdict
from datetime import date, datetime
import gzip
import io
import json
import math
from pathlib import Path
import struct
import sys
from array import array
from tempfile import TemporaryDirectory
from urllib.request import Request, urlopen
from zipfile import ZipFile

URL = "https://opendata-discovery-gtfs-static.api.production.belgianmobility.io/api/gtfs/feed/tec/static"
OUTPUT = Path(__file__).resolve().parent.parent / "public" / "data" / "network.bin"
CITIES = {"Charleroi": (50.4108, 4.4446), "Liège": (50.6326, 5.5797), "Namur": (50.4674, 4.8720), "Mons": (50.4542, 3.9523),
          "Verviers": (50.5891, 5.8624), "Tournai": (50.6056, 3.3879), "Arlon": (49.6833, 5.8167), "Bastogne": (50.0004, 5.7152)}


def rows(archive: ZipFile, name: str):
    if name not in archive.namelist():
        return
    with archive.open(name) as raw:
        yield from csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline=""))


def minutes(value: str) -> float | None:
    if not value:
        return None
    hours, mins, secs = value.split(":")
    return int(hours) * 60 + int(mins) + int(secs) / 60


def services_on(archive: ZipFile, day: date) -> set[str]:
    key, weekday = day.strftime("%Y%m%d"), day.strftime("%A").lower()
    active = {r["service_id"] for r in rows(archive, "calendar.txt")
              if r.get(weekday) == "1" and r["start_date"] <= key <= r["end_date"]}
    for r in rows(archive, "calendar_dates.txt"):
        if r["date"] == key:
            (active.add if r["exception_type"] == "1" else active.discard)(r["service_id"])
    return active


def build(archive: ZipFile, day: date) -> tuple[bytes, dict]:
    services = services_on(archive, day)
    metro_routes = {r["route_id"] for r in rows(archive, "routes.txt") if r["route_type"] in {"0", "1"} or r["route_type"].startswith(("4", "9"))}
    metro = {}
    for r in rows(archive, "trips.txt"):
        if r["service_id"] in services:
            metro[r["trip_id"]] = r["route_id"] in metro_routes
    if not metro:
        raise SystemExit(f"No trip on {day}: the archive does not cover this day.")

    # Stops with the same name, a few streets apart at most, are one place.
    places: dict[tuple, list] = defaultdict(list)
    for r in rows(archive, "stops.txt"):
        lat, lon = float(r["stop_lat"]), float(r["stop_lon"])
        places[(r["stop_name"], round(lat * 60), round(lon * 40))].append((r["stop_id"], lat, lon))
    place_of, position = {}, []
    for group in places.values():
        for stop_id, _, _ in group:
            place_of[stop_id] = len(position)
        position.append((sum(g[1] for g in group) / len(group), sum(g[2] for g in group) / len(group)))

    calls: dict[str, list] = defaultdict(list)
    for r in rows(archive, "stop_times.txt"):
        if r["trip_id"] in metro:
            time = minutes(r["departure_time"] or r["arrival_time"])
            if time is not None:
                calls[r["trip_id"]].append((int(r["stop_sequence"]), place_of[r["stop_id"]], time))

    patterns: dict[tuple, int] = {}
    profiles: list[list[float]] = []
    counts: list[int] = []
    trips = []
    for trip_id, visited in calls.items():
        visited.sort()
        kept = [visited[0]]
        for call in visited[1:]:
            if call[1] != kept[-1][1]:
                kept.append(call)
        start, duration = kept[0][2], kept[-1][2] - kept[0][2]
        if len(kept) < 2 or duration <= 0:
            continue
        key = (metro[trip_id], *(call[1] for call in kept))
        index = patterns.setdefault(key, len(patterns))
        shares = [(call[2] - start) / duration for call in kept]
        if index == len(profiles):
            profiles.append(shares)
            counts.append(1)
        else:  # the average of the trips that follow this pattern
            profiles[index] = [a + b for a, b in zip(profiles[index], shares)]
            counts[index] += 1
        trips.append((round(start), index, max(1, round(duration))))

    # Only the places served that day, west to east: neighbours get close numbers, which gzip likes.
    used = sorted({p for key in patterns for p in key[1:]}, key=lambda p: position[p][1])
    renumbered = {p: i for i, p in enumerate(used)}
    lats, lons = [position[p][0] for p in used], [position[p][1] for p in used]
    south, north, west, east = min(lats), max(lats), min(lons), max(lons)
    squeeze = math.cos(math.radians((south + north) / 2))  # a degree of longitude is shorter than one of latitude
    width, height = (east - west) * squeeze, north - south
    scale = 65535 / max(width, height)
    project = lambda lat, lon: (round((lon - west) * squeeze * scale), round((north - lat) * scale))

    # Patterns sharing their first stops sit side by side.
    order = sorted(patterns.items(), key=lambda item: (item[0][0], [renumbered[p] for p in item[0][1:]]))
    new_index = {old: new for new, (_, old) in enumerate(order)}
    trips = sorted((start, new_index[index], duration) for start, index, duration in trips)

    xy = [project(position[p][0], position[p][1]) for p in used]
    arrays = {
        "x": array("H", (p[0] for p in xy)),
        "y": array("H", (p[1] for p in xy)),
        "length": array("B", (min(255, len(key) - 1) for key, _ in order)),
        "metro": array("B", (int(key[0]) for key, _ in order)),
        "stops": array("H", (renumbered[p] for key, _ in order for p in key[1:256])),
        "shares": array("B", (round(255 * s / counts[old]) for key, old in order for s in profiles[old][:255])),
        "start": array("H", (t[0] for t in trips)),
        "pattern": array("H", (t[1] for t in trips)),
        "duration": array("H", (t[2] for t in trips)),
    }
    header = {
        "day": day.isoformat(), "width": round(width * scale), "height": round(height * scale),
        "cities": {name: project(lat, lon) for name, (lat, lon) in CITIES.items() if south <= lat <= north and west <= lon <= east},
        "arrays": [[name, "u8" if a.typecode == "B" else "u16", len(a)] for name, a in arrays.items()],
    }
    pad = lambda data: data + b"\0" * (-len(data) % 4)
    if sys.byteorder == "big":
        for a in arrays.values():
            a.byteswap()
    head = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    body = struct.pack("<I", len(head)) + head + b"".join(pad(a.tobytes()) for a in arrays.values())
    summary = {"day": header["day"], "places": len(used), "patterns": len(order), "trips": len(trips), "metro trips": sum(arrays["metro"][t[1]] for t in trips)}
    return gzip.compress(body, 9, mtime=0), summary


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--date", type=lambda v: datetime.strptime(v, "%Y-%m-%d").date(), default=date.today())
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    with TemporaryDirectory() as folder:
        path = args.archive
        if path is None:
            path = Path(folder) / "tec.zip"
            with urlopen(Request(URL, headers={"User-Agent": "portfolio-network-map"}), timeout=120) as answer, open(path, "wb") as file:
                while block := answer.read(1 << 20):
                    file.write(block)
        with ZipFile(path) as archive:
            data, summary = build(archive, args.date)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(data)
    print(summary, f"{len(data) / 1000:.0f} kB")


if __name__ == "__main__":
    main()
