import { useState, useEffect, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Music, Mic2, Activity, Play, Pause, Volume2, VolumeX, Download, Disc } from 'lucide-react';
import './App.css';

const STEMS = [
  { id: 'vocals', name: 'Vocals', icon: <Mic2 size={24} /> },
  { id: 'bass', name: 'Bass Guitar', icon: <Activity size={24} /> },
  { id: 'drums', name: 'Drums', icon: <Disc size={24} /> },
  { id: 'other', name: 'Other Instruments', icon: <Music size={24} /> }
];

const API_BASE = 'http://localhost:8000';

function App() {
  const [step, setStep] = useState(0); // 0: Upload, 1: Processing, 2: Player
  const [file, setFile] = useState(null);
  const [statusText, setStatusText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [stemUrls, setStemUrls] = useState(null);
  
  const audioRefs = useRef({});

  // Stem States: volume (0-1) and muted
  const [volumes, setVolumes] = useState(
    STEMS.reduce((acc, stem) => ({ ...acc, [stem.id]: 0.8 }), {})
  );
  const [mutes, setMutes] = useState(
    STEMS.reduce((acc, stem) => ({ ...acc, [stem.id]: false }), {})
  );

  const processAudioFile = async (selectedFile) => {
    setStep(1);
    setStatusText('Uploading to server...');
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      // Step 1: Upload
      const uploadRes = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
      });
      
      if (!uploadRes.ok) {
        throw new Error("Failed to upload the file to server. Make sure the FastAPI backend is running via `uvicorn main:app --port 8000`!");
      }
      
      setStatusText('Processing with Demucs AI (This may take a few minutes)...');
      
      // Step 2: Process
      const processRes = await fetch(`${API_BASE}/process/${selectedFile.name}`);
      const processData = await processRes.json();
      
      if (processData.error) {
        throw new Error(processData.error);
      }

      // Step 3: Success! Store the returned URLs
      setStemUrls(processData.stems);
      setStep(2);
      
      // Reset play state
      setIsPlaying(false);
      
    } catch (err) {
      console.error(err);
      setStatusText(`Connection Error: ${err.message}`);
      // Do NOT force back to step 0 immediately so the user can read the error!
    }
  };

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
      processAudioFile(acceptedFiles[0]);
    } else if (rejectedFiles.length > 0) {
      alert("This file format is not supported. Please upload an MPEG, MP3, WAV, or FLAC audio file.");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'audio/*': ['.mp3', '.wav', '.flac', '.mpeg', '.m4a'],
      'audio/mpeg': ['.mp3', '.mpeg'],
      'audio/wav': ['.wav'],
      'audio/flac': ['.flac']
    },
    maxFiles: 1
  });

  const togglePlay = () => {
    const playState = !isPlaying;
    setIsPlaying(playState);
    
    Object.values(audioRefs.current).forEach(audioEl => {
      if (!audioEl) return;
      if (playState) {
        audioEl.play().catch(e => console.error("Playback failed", e));
      } else {
        audioEl.pause();
      }
    });
  };
  
  const handleVolumeChange = (id, val) => {
    const newVol = parseFloat(val);
    setVolumes(prev => ({ ...prev, [id]: newVol }));
    if (audioRefs.current[id]) {
        audioRefs.current[id].volume = newVol;
    }
    
    if (newVol > 0 && mutes[id]) {
      setMutes(prev => ({ ...prev, [id]: false }));
      if (audioRefs.current[id]) audioRefs.current[id].muted = false;
    }
  };

  const toggleMute = (id) => {
    const newMute = !mutes[id];
    setMutes(prev => ({ ...prev, [id]: newMute }));
    if (audioRefs.current[id]) {
        audioRefs.current[id].muted = newMute;
    }
  };

  const downloadStem = (id) => {
    if (!stemUrls || !stemUrls[id]) return;
    window.open(`${API_BASE}${stemUrls[id]}`, '_blank');
  };

  return (
    <div className="app-container">
      {/* Hidden audio elements mapped to each stem */}
      {stemUrls && STEMS.map(stem => (
        <audio 
          key={`audio-${stem.id}`} 
          ref={el => audioRefs.current[stem.id] = el}
          src={`${API_BASE}${stemUrls[stem.id]}`}
          loop
        />
      ))}

      <div className="header glass-panel" style={{ padding: '2rem 4rem', marginBottom: '4rem' }}>
        <h1 className="heading-gradient">NeuralMixer</h1>
        <p>AI-Powered Music Source Separation System.</p>
      </div>

      {step === 0 && (
        <div className="animate-slide-up" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
          <div {...getRootProps()} className={`upload-box ${isDragActive ? 'active' : ''}`}>
            <input {...getInputProps()} />
            <UploadCloud className="upload-icon" />
            <div className="upload-text">
              {isDragActive ? "Drop the audio file here..." : "Drag & drop an audio file"}
            </div>
            <div className="upload-subtext">or click to browse (.mpeg, .mp3, .wav, .flac)</div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="processing-container animate-slide-up glass-panel" style={{ padding: '4rem', width: '100%', maxWidth: '600px' }}>
          <div className="waves-loader">
            <div className="wave-bar"></div>
            <div className="wave-bar"></div>
            <div className="wave-bar"></div>
            <div className="wave-bar"></div>
            <div className="wave-bar"></div>
          </div>
          <div className="progress-text">{statusText}</div>
          <p style={{ color: 'var(--text-secondary)' }}>Please do not close this window</p>
        </div>
      )}

      {step === 2 && (
        <div className="player-container animate-slide-up">
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <div style={{ textAlign: 'left', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{file?.name || 'Unknown Track'}</h2>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button className="btn-primary" onClick={() => { setStep(0); setStemUrls(null); setFile(null); }} style={{ background: 'rgba(255,255,255,0.1)', boxShadow: 'none' }}>
                  Start Over
                </button>
              </div>
            </div>

            <div className="stem-list">
              {STEMS.map(stem => (
                <div key={stem.id} className="stem-card glass-panel" style={{ borderRadius: '16px' }}>
                  <div className="stem-info">
                    <div className="stem-icon">{stem.icon}</div>
                    <div className="stem-name">{stem.name}</div>
                  </div>
                  
                  <div className="stem-controls">
                    <button className="icon-btn" onClick={() => toggleMute(stem.id)}>
                      {mutes[stem.id] || volumes[stem.id] === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                    </button>
                    <input 
                      type="range" 
                      className="vol-slider" 
                      min="0" 
                      max="1" 
                      step="0.01" 
                      value={mutes[stem.id] ? 0 : volumes[stem.id]}
                      onChange={(e) => handleVolumeChange(stem.id, e.target.value)}
                    />
                    <button className="icon-btn" title={`Download ${stem.name}`} onClick={() => downloadStem(stem.id)}>
                      <Download size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="global-controls">
              <button className="play-btn" onClick={togglePlay}>
                {isPlaying ? <Pause size={32} /> : <Play size={32} style={{ marginLeft: '4px' }} />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
