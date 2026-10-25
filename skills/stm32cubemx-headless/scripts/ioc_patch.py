#!/usr/bin/env python3
"""Read, patch and canonicalise an STM32CubeMX ``.ioc`` file.

A .ioc is plain text: one ``key=value`` per line, optionally preceded by a
comment header.  CubeMX writes the keys sorted in ASCII order, and it re-writes
the file whenever the project is saved, so anything you hand-edit should keep
that order — otherwise the file stops looking like one CubeMX produced and
becomes harder to review against the GUI.

This script keeps the order canonical and the ``Mcu.IPnb`` / ``Mcu.PinsNb``
counters consistent, so a patched .ioc is still a valid, GUI-loadable project.

Usage
-----
    ioc_patch.py <file.ioc> --set KEY=VALUE [--set ...] [--unset KEY ...]
    ioc_patch.py <file.ioc> --patch <patchfile>
    ioc_patch.py <file.ioc> --canonical        # rewrite in canonical order only
    ioc_patch.py <file.ioc> --show KEY         # print one value
    ioc_patch.py <file.ioc> --list [PREFIX]    # list keys, optionally by prefix
    ioc_patch.py <file.ioc> --check            # report consistency, change nothing

``--patch`` reads one ``key=value`` per line; ``#`` starts a comment.  The
value may itself contain ``=`` or ``:`` — the first ``=`` is the separator.
"""

from __future__ import annotations

import argparse
import sys


def split_lines(text: str) -> tuple[list[str], list[tuple[str, str]]]:
    """Return (header comment lines, ordered (key, value) pairs)."""
    header: list[str] = []
    entries: list[tuple[str, str]] = []
    for raw in text.splitlines():
        if raw.lstrip().startswith("#"):
            if not entries:
                header.append(raw)
            continue
        if not raw.strip() or "=" not in raw:
            continue
        key, _, value = raw.partition("=")
        entries.append((key.strip(), value))
    return header, entries


def canonical(entries: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Sort by full key, ASCII order — this is what CubeMX emits."""
    return sorted(entries, key=lambda kv: kv[0])


def renumber_mcu(entries: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Keep Mcu.IPnb / Mcu.PinsNb in sync with the listed IPs and pins.

    The index keys (Mcu.IP0, Mcu.Pin3, ...) carry no meaning beyond identifying
    an entry, so only the two counters are rewritten.
    """
    ips = {k for k, _ in entries if k.startswith("Mcu.IP") and k[6:].isdigit()}
    pins = {k for k, _ in entries if k.startswith("Mcu.Pin") and k[7:].isdigit()}
    out = []
    for key, value in entries:
        if key == "Mcu.IPNb":
            value = str(len(ips))
        elif key == "Mcu.PinsNb":
            value = str(len(pins))
        out.append((key, value))
    return out


def write(path: str, header: list[str], entries: list[tuple[str, str]]) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        for line in header:
            fh.write(f"{line}\n")
        for key, value in entries:
            fh.write(f"{key}={value}\n")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ioc")
    ap.add_argument("--set", action="append", default=[], metavar="KEY=VALUE")
    ap.add_argument("--unset", action="append", default=[], metavar="KEY")
    ap.add_argument("--patch", metavar="FILE", help="file of key=value lines")
    ap.add_argument("--canonical", action="store_true", help="rewrite in canonical order only")
    ap.add_argument("--check", action="store_true", help="report consistency, change nothing")
    ap.add_argument("--show", metavar="KEY", help="print the value of KEY and exit")
    ap.add_argument("--list", metavar="PREFIX", nargs="?", const="", help="list keys (optionally by prefix)")
    args = ap.parse_args()

    with open(args.ioc, encoding="utf-8") as fh:
        header, entries = split_lines(fh.read())

    if args.show is not None:
        for key, value in entries:
            if key == args.show:
                print(value)
                return 0
        print(f"{args.show}: <not set>", file=sys.stderr)
        return 1

    if args.list is not None:
        for key, value in entries:
            if key.startswith(args.list):
                print(f"{key}={value}")
        return 0

    if args.check:
        problems = []
        if [k for k, _ in entries] != [k for k, _ in canonical(entries)]:
            problems.append("keys are not in ASCII order")
        ips = {k for k, _ in entries if k.startswith("Mcu.IP") and k[6:].isdigit()}
        pins = {k for k, _ in entries if k.startswith("Mcu.Pin") and k[7:].isdigit()}
        for key, want in (("Mcu.IPNb", len(ips)), ("Mcu.PinsNb", len(pins))):
            have = next((v for k, v in entries if k == key), None)
            if have is None:
                problems.append(f"{key} missing")
            elif have != str(want):
                problems.append(f"{key}={have} but {want} entries are listed")
        for problem in problems:
            print(f"PROBLEM: {problem}")
        if not problems:
            print("OK: canonical order, counters consistent")
        return 1 if problems else 0

    updates: dict[str, str] = {}
    removals: set[str] = set()

    for item in args.set:
        if "=" not in item:
            print(f"--set expects KEY=VALUE, got {item!r}", file=sys.stderr)
            return 2
        key, _, value = item.partition("=")
        updates[key.strip()] = value
    removals.update(args.unset)

    if args.patch:
        with open(args.patch, encoding="utf-8") as fh:
            for key, value in split_lines(fh.read())[1]:
                updates[key] = value

    if updates or removals:
        entries = [(k, v) for k, v in entries if k not in removals]
        for key, value in updates.items():
            entries = [(k, v) for k, v in entries if k != key]
            entries.append((key, value))
        entries = renumber_mcu(entries)

    entries = canonical(entries)
    write(args.ioc, header, entries)

    verb = "patched" if (updates or removals) else "canonicalised"
    print(f"{verb} {args.ioc}: {len(entries)} keys")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
