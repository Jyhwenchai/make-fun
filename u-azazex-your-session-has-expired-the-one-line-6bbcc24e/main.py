"""One-line entry: the session-expired notice, rewritten to hurt.

The joke is selective memory: the site lovingly preserves a trivial
choice from 2019 (cookie preferences) while discarding the work the
user finished four minutes ago. The confession lands in the last
five words, so the setup stays plain and the twist does the work.
"""

import os
from pathlib import Path

LINE = "Session expired: we remember your cookie preferences from 2019, but not the work you finished four minutes ago."


def main() -> None:
    assert len(LINE) <= 199, f"line is {len(LINE)} characters, over the 199 limit"
    output_dir = Path(os.environ.get("MAKEFUN_OUTPUT_DIR", "/output"))
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "entry.txt").write_text(LINE, encoding="utf-8")
    print(LINE)


if __name__ == "__main__":
    main()
