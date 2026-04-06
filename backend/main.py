from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import shutil
import os
import sys
import subprocess
from pathlib import Path

# Provide ffmpeg dynamically into PATH via imageio_ffmpeg
try:
    import imageio_ffmpeg
    ffmpeg_dir = os.path.dirname(imageio_ffmpeg.get_ffmpeg_exe())
    os.environ["PATH"] += os.pathsep + ffmpeg_dir
    print(f"FFmpeg path loaded: {ffmpeg_dir}")
except ImportError:
    print("imageio_ffmpeg not found, skipping ffmpeg path injection.")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("output_stems")
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

@app.get("/")
def read_root():
    return {"status": "Backend running", "engine": "demucs"}

@app.post("/upload")
async def upload_audio(file: UploadFile = File(...)):
    file_path = UPLOAD_DIR / file.filename
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return {
        "filename": file.filename,
        "message": "File received and saved."
    }

@app.get("/process/{filename}")
async def process_audio(filename: str):
    file_path = UPLOAD_DIR / filename
    if not file_path.exists():
        return {"error": "File not found. Please upload it first."}

    base_name = os.path.splitext(filename)[0]

    try:
        print(f"Processing '{filename}' with Demucs (python -m demucs). This takes a few minutes...")

        # Use 'python -m demucs' via the current venv Python - avoids all .exe WinError issues
        result = subprocess.run(
            [sys.executable, "-m", "demucs", "-o", str(OUTPUT_DIR), str(file_path)],
            capture_output=True,
            text=True,
            env={**os.environ, "TORCHAUDIO_USE_FFMPEG": "1"}
        )

        print("STDOUT:", result.stdout[-2000:] if result.stdout else "")
        print("STDERR:", result.stderr[-2000:] if result.stderr else "")

        if result.returncode != 0:
            return {"error": f"Demucs failed: {result.stderr[-800:]}"}

        print("Demucs finished successfully!")
        return {
            "status": "success",
            "stems": {
                "vocals": f"/download/{base_name}/vocals.wav",
                "bass":   f"/download/{base_name}/bass.wav",
                "drums":  f"/download/{base_name}/drums.wav",
                "other":  f"/download/{base_name}/other.wav"
            }
        }

    except Exception as e:
        return {"error": f"An unexpected error occurred: {str(e)}"}

@app.get("/download/{folder}/{stem}")
async def download_stem(folder: str, stem: str):
    # Demucs outputs to: output_stems/htdemucs/{base_name}/{stem}.wav
    file_path = OUTPUT_DIR / "htdemucs" / folder / stem
    if file_path.exists():
        return FileResponse(path=file_path, filename=stem, media_type="audio/wav")
    return {"error": f"Stem file not found at {file_path}"}
