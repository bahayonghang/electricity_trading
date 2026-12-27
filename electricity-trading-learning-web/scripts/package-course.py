"""Create a reproducible source archive, or check the existing release byte-for-byte."""

import io
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

downloads = Path(__file__).resolve().parents[1] / "public" / "downloads"
folder = downloads / "industrial_trading_pipeline"
archive = folder.with_suffix(".zip")
items = [
    *folder.glob("*.py"),
    *(
        folder / x
        for x in (
            "README.md",
            "pyproject.toml",
            ".python-version",
            "examples.json",
            "forecast-example.json",
            "replay-example.json",
            "research-example.json",
        )
    ),
]
data = io.BytesIO()
with ZipFile(data, "w") as z:
    for file in sorted(items):
        name = f"{folder.name}/{file.name}"
        info = ZipInfo(name)
        info.create_system = 3
        info.external_attr = 0o644 << 16
        # All course sources are text. Match Git's LF content on CRLF checkouts too.
        content = file.read_bytes().replace(b"\r\n", b"\n")
        z.writestr(info, content, compress_type=ZIP_DEFLATED)
if "--check" in sys.argv:
    with ZipFile(archive) as z, ZipFile(data) as expected:
        assert z.namelist() == expected.namelist()
        for name in z.namelist():
            assert z.read(name) == expected.read(name), f"repackage {name}"
else:
    archive.write_bytes(data.getvalue())
print(len(items), "files in course ZIP")
