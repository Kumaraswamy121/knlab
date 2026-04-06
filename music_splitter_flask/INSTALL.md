# 🚀 AI Music Splitter Installation Guide

Follow these steps to get your AI Music Splitter running on your local machine.

## Prerequisites
- **Python 3.11+** (Standard Python install)
- **Internet Connection** (To download the AI models on first run)

## Step 1: Install Dependencies
Open your PowerShell/Terminal and run:
```bash
pip install flask demucs imageio-ffmpeg ffmpeg-python werkzeug
```

## Step 2: Run the Application
In your terminal, navigate to the `music_splitter_flask` folder and run:
```bash
python app.py
```

## Step 3: Access the Web App
Open your browser and go to:
[http://127.0.0.1:5000](http://127.0.0.1:5000)

---

### 🛠️ Troubleshooting
- **First Run Delay**: The first time you split a song, it will take longer (2-5 minutes) because the AI models are downloading from the internet.
- **Large Files**: For songs longer than 10 minutes, ensure your computer has at least 8GB of RAM.
- **FFmpeg**: This app automatically handles FFmpeg for you using the `imageio-ffmpeg` bridge. No manual path setup is needed!

---
Enjoy your high-quality stems! 🎵
