import requests
import time

print("Uploading...")
with open('test_audio.wav', 'rb') as f:
    files = {'file': f}
    r = requests.post('http://localhost:8000/upload', files=files)
    print("Upload Response:", r.status_code, r.text)

print("Processing...")
r = requests.get('http://localhost:8000/process/test_audio.wav')
print("Process Response:", r.status_code, r.text)
