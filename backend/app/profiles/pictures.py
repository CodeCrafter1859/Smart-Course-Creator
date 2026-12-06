import os
from io import BytesIO
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import HTTPException
from PIL import Image, ImageOps

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 12_000_000
FORMATS = {"image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP"}


def encode_picture(data: bytes, mime: str) -> bytes:
    try:
        with Image.open(BytesIO(data), formats=list(FORMATS.values())) as image:
            if image.format != FORMATS[mime]:
                raise HTTPException(415, "Image does not match its content type")
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(413, "Image dimensions exceed limit")
            if getattr(image, "is_animated", False):
                raise HTTPException(422, "Animated pictures are unsupported")
            image.verify()
        with Image.open(BytesIO(data), formats=[FORMATS[mime]]) as image:
            image.load()
            pixels = ImageOps.exif_transpose(image).convert("RGBA")
            pixels.thumbnail((1024, 1024))
            pixels.info.clear()
            output = BytesIO()
            pixels.save(output, "WEBP", quality=85)
            return output.getvalue()
    except Image.DecompressionBombError:
        raise HTTPException(413, "Image dimensions exceed limit") from None
    except (SyntaxError, ValueError, OSError, EOFError):
        raise HTTPException(422, "Invalid image") from None


class PictureStore:
    def __init__(self, root: Path):
        self.root = root.resolve()

    def directory(self, uid):
        if str(UUID(uid)) != uid:
            raise ValueError("Invalid account identifier")
        directory = self.root / uid
        if directory.resolve() != directory:
            raise OSError("Unexpected profile directory link")
        return directory

    def stage(self, uid, content):
        directory = self.directory(uid)
        directory.mkdir(parents=True, exist_ok=True)
        version = uuid4().hex
        with (directory / (version + ".pending")).open("xb") as file:
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        return version

    def reconcile(self, uid, version):
        """Call with the account locked. Only the committed version may be published."""
        directory = self.directory(uid)
        if not directory.exists():
            return None
        target = directory / "profile.webp"
        if target.is_symlink():
            raise OSError("Unexpected profile image link")
        if version:
            pending = directory / (UUID(version).hex + ".pending")
            if pending.is_symlink():
                raise OSError("Unexpected staged image link")
            if pending.exists():
                pending.replace(target)
        else:
            target.unlink(missing_ok=True)
        for stale in directory.glob("*.pending"):
            stale.unlink(missing_ok=True)
        if version and target.is_file():
            return target
        if not any(directory.iterdir()):
            directory.rmdir()
        return None
