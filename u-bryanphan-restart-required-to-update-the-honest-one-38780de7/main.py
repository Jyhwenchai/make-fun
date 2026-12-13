"""Honest restart popup, one line.

Construction: bureaucratic opener ("Update ready") -> the popup confesses
its real plan in plain numbers (40 tabs closed, 39 reopened) -> twist:
the single missing tab is, of course, the one that had the answer.
The pain is not losing everything; it is almost getting everything back.
"""

import os
from pathlib import Path

LINE = (
    "Update ready. Click Restart and I'll close your 40 tabs, "
    "reopen 39, and leave you hunting for the one that had the answer."
)

assert len(LINE) <= 199, f"line too long: {len(LINE)} chars"
assert "\n" not in LINE

out_dir = Path(os.environ.get("MAKEFUN_OUTPUT_DIR", "/output"))
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "entry.txt").write_text(LINE, encoding="utf-8")
print(LINE)
