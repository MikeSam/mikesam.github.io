#!/usr/bin/env python3
"""Print the CV HTML pages to A4 PDFs using an installed Chrome or Chromium.

    python3 scripts/build-cv-pdfs.py             # Both languages
    python3 scripts/build-cv-pdfs.py --lang ru   # Russian only

Requires Python 3 and Chrome/Chromium. No Python packages are needed.
Use --chrome PATH or CHROME_BIN to select a browser executable.
Content comes from cv.html and cv-ru.html; layout comes from css/cv.css.
"""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    "en": ("cv.html", "Mikhail-Samarin-CV.pdf"),
    "ru": ("cv-ru.html", "Mikhail-Samarin-CV-RU.pdf"),
}


def find_chrome(requested):
    candidates = [requested] if requested else [
        "google-chrome",
        "google-chrome-stable",
        "chromium",
        "chromium-browser",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ]
    for candidate in candidates:
        executable = shutil.which(str(Path(candidate).expanduser()))
        if executable:
            return executable
    raise RuntimeError("Chrome/Chromium not found. Set CHROME_BIN or pass --chrome PATH.")


def build(chrome, languages):
    # Stage the PDFs together so a browser failure leaves existing files intact.
    with tempfile.TemporaryDirectory(prefix="cv-pdfs-") as temporary:
        working = Path(temporary)
        for lang in languages:
            source, filename = PAGES[lang]
            destination = working / filename
            command = [
                chrome,
                "--headless",
                "--no-first-run",
                "--no-default-browser-check",
                "--disable-extensions",
                "--no-pdf-header-footer",
                f"--user-data-dir={working / 'chrome-profile'}",
                f"--print-to-pdf={destination}",
                (ROOT / source).as_uri(),
            ]
            result = subprocess.run(command, capture_output=True, text=True, timeout=60)
            if result.returncode or not destination.is_file():
                raise RuntimeError(f"Could not print {source}:\n{result.stderr.strip()}")
            if not destination.read_bytes().startswith(b"%PDF-"):
                raise RuntimeError(f"Chrome did not produce a valid PDF for {source}.")

        (ROOT / "docs").mkdir(exist_ok=True)
        for lang in languages:
            source, filename = PAGES[lang]
            shutil.copyfile(working / filename, ROOT / "docs" / filename)
            print(f"{source} -> docs/{filename}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--lang", choices=["en", "ru", "all"], default="all")
    parser.add_argument("--chrome", default=os.environ.get("CHROME_BIN"), help="Chrome/Chromium executable path")
    args = parser.parse_args()
    try:
        build(find_chrome(args.chrome), list(PAGES) if args.lang == "all" else [args.lang])
    except (RuntimeError, OSError, subprocess.TimeoutExpired) as error:
        parser.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
