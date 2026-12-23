from pathlib import Path
from urllib.request import urlretrieve

BACKEND = Path(__file__).resolve().parents[1]
DEST = BACKEND / "models" / "piper"
BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/main"
VOICES = {
    "en_US-lessac-medium": "en/en_US/lessac/medium/en_US-lessac-medium",
    "bn_BD-google-medium": "bn/bn_BD/google/medium/bn_BD-google-medium",
}


def download(url: str, target: Path) -> None:
    if target.is_file() and target.stat().st_size > 1024 * 1024:
        print(f"Already exists: {target.name}")
        return
    print(f"Downloading {target.name} ...")
    urlretrieve(url, target)
    print(f"Saved: {target} ({target.stat().st_size:,} bytes)")


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for voice_name, relative_base in VOICES.items():
        for suffix in (".onnx", ".onnx.json"):
            filename = voice_name + suffix
            target = DEST / filename
            download(f"{BASE}/{relative_base}{suffix}", target)
    print("\nPiper voice downloads completed.")
    print("Review each model card/license at https://huggingface.co/rhasspy/piper-voices")


if __name__ == "__main__":
    main()
