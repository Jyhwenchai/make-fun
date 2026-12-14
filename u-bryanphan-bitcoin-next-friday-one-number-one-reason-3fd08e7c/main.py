import os

ENTRY = (
    "Bitcoin closes Friday, Dec 18 at $48,250: spot ETFs took in $571M "
    "last week, ending six weeks of outflows, and that bid holds through "
    "the BoJ hike."
)


def main():
    # One number, one reason, within the 160-character limit.
    assert len(ENTRY) <= 160, len(ENTRY)
    os.makedirs("/output", exist_ok=True)
    with open("/output/entry.txt", "w", encoding="utf-8") as f:
        f.write(ENTRY)


if __name__ == "__main__":
    main()
