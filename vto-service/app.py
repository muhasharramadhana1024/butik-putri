import io
import os
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image

try:
    from fashn_vton import TryOnPipeline
except ImportError as exc:
    raise RuntimeError(
        "fashn_vton is not installed. Run setup.ps1 or install from https://github.com/fashn-AI/fashn-vton-1.5"
    ) from exc

WEIGHTS_DIR = os.environ.get("FASHN_WEIGHTS_DIR", "./weights")
pipeline: TryOnPipeline | None = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global pipeline
    if not os.path.isdir(WEIGHTS_DIR):
        raise RuntimeError(
            f"Weights directory '{WEIGHTS_DIR}' not found. Run scripts/download_weights.py first."
        )
    pipeline = TryOnPipeline(weights_dir=WEIGHTS_DIR)
    yield
    pipeline = None


app = FastAPI(title="BUTIK PUTRI — FASHN VTON v1.5 Service", lifespan=lifespan)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": "fashn-vton-1.5",
        "weights_dir": WEIGHTS_DIR,
        "ready": pipeline is not None,
    }


@app.post("/generate")
async def generate(
    person_image: UploadFile = File(...),
    garment_image: UploadFile = File(...),
    category: Literal["tops", "bottoms", "one-pieces"] = Form("tops"),
):
    if pipeline is None:
        raise HTTPException(status_code=503, detail="FASHN VTON pipeline is not initialized")

    try:
        person_bytes = await person_image.read()
        garment_bytes = await garment_image.read()

        person_pil = Image.open(io.BytesIO(person_bytes)).convert("RGB")
        garment_pil = Image.open(io.BytesIO(garment_bytes)).convert("RGB")

        output = pipeline(
            person_image=person_pil,
            garment_image=garment_pil,
            category=category,
        )

        # fashn_vton returns a result object with .images[0] or a PIL Image depending on version
        result_img = output.images[0] if hasattr(output, "images") else output

        buf = io.BytesIO()
        result_img.save(buf, format="PNG")
        buf.seek(0)
        return Response(content=buf.getvalue(), media_type="image/png")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failed: {exc}") from exc
