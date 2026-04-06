import os
import shutil
import subprocess
import sys
from pathlib import Path
from flask import Flask, render_template, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

# 1. Initialize Flask App
app = Flask(__name__)

# Resolve the venv python path (always use the stable venv, never system python)
BASE_DIR = Path(__file__).resolve().parent
VENV_PYTHON = str(BASE_DIR / "venv" / "Scripts" / "python.exe")

# 2. Configuration
UPLOAD_FOLDER = Path("uploads")
OUTPUT_FOLDER = Path("output")
ALLOWED_EXTENSIONS = {'mp3', 'wav'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER

# Create necessary folders
UPLOAD_FOLDER.mkdir(exist_ok=True)
OUTPUT_FOLDER.mkdir(exist_ok=True)

# 3. Effortless FFmpeg Setup (Beginner Friendly)
# The venv/Scripts folder contains ffmpeg.exe (copied from imageio_ffmpeg)
venv_scripts = str(BASE_DIR / "venv" / "Scripts")
os.environ["PATH"] = venv_scripts + os.pathsep + os.environ.get("PATH", "")

try:
    import imageio_ffmpeg
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ["PATH"]
    print(f"FFmpeg discovered at: {ffmpeg_exe}")
except ImportError:
    print("imageio-ffmpeg not found. Please run 'pip install imageio-ffmpeg'")

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# 4. Routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    stems = request.form.get('stems', '4') # Default to 4 stems
    
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        file_path = UPLOAD_FOLDER / filename
        file.save(file_path)
        
        return jsonify({
            "message": "File uploaded successfully. Starting separation...",
            "filename": filename,
            "stems": stems
        })
    
    return jsonify({"error": "Invalid file type. Only MP3 and WAV are allowed."}), 400

@app.route('/process/<filename>')
def process_file(filename):
    stems = request.args.get('stems', '4')
    file_path = UPLOAD_FOLDER / filename
    
    if not file_path.exists():
        return jsonify({"error": "File not found"}), 404

    try:
        # Demucs command: python -m demucs -n htdemucs -o out_dir input_file
        # We use sys.executable to ensure we use the same python environment
        # Use absolute path for reliability
        abs_file_path = file_path.absolute()
        abs_output_dir = OUTPUT_FOLDER.absolute()

        cmd = [
            VENV_PYTHON, "-m", "demucs", 
            "-n", "htdemucs",
            "-o", str(abs_output_dir), 
            str(abs_file_path)
        ]

        if stems == "2":
            cmd.insert(5, "--two-stems")
            cmd.insert(6, "vocals")
        
        print(f"Running command: {' '.join(cmd)}")
        
        # Pass the current environment (with FFmpeg PATH) to the subprocess
        env = os.environ.copy()
        process = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
        
        print(f"Demucs output: {process.stdout[-2000:] if process.stdout else '(empty)'}")
        
        if process.returncode != 0:
            error_msg = process.stdout or "(no output captured)"
            print(f"Demucs FAILED (code {process.returncode}): {error_msg}")
            return jsonify({"error": f"AI model failed: {error_msg[-500:]}"}), 500
            
        # Demucs creates a subfolder based on the model name (default: htdemucs)
        # And then a subfolder based on the filename (without extension)
        base_name = filename.rsplit('.', 1)[0]
        result_dir = OUTPUT_FOLDER / "htdemucs" / base_name
        
        if not result_dir.exists():
            return jsonify({"error": "Output folders were not created. Something went wrong."}), 500
            
        # List generated files
        files = os.listdir(result_dir)
        download_links = {f.split('.')[0]: f"/download/{base_name}/{f}" for f in files}
        
        return jsonify({
            "status": "success",
            "links": download_links
        })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/download/<folder>/<filename>')
def download_stem(folder, filename):
    directory = OUTPUT_FOLDER / "htdemucs" / folder
    return send_from_directory(directory, filename, as_attachment=True)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
