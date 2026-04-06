const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const processBtn = document.getElementById('process-btn');
const uploadCard = document.querySelector('.upload-card');
const statusCard = document.getElementById('processing-status');
const resultsCard = document.getElementById('results-card');
const progressBar = document.getElementById('progress-bar');
const statusMsg = document.getElementById('status-msg');
const downloadList = document.getElementById('download-list');

let selectedFile = null;

// drag and drop handlers
dropZone.onclick = () => fileInput.click();

dropZone.ondragover = (e) => {
    e.preventDefault();
    dropZone.classList.add('active');
};

dropZone.ondragleave = () => dropZone.classList.remove('active');

dropZone.ondrop = (e) => {
    e.preventDefault();
    dropZone.classList.remove('active');
    if (e.dataTransfer.files.length) {
        handleFile(e.dataTransfer.files[0]);
    }
};

fileInput.onchange = (e) => {
    if (e.target.files.length) {
        handleFile(e.target.files[0]);
    }
};

function handleFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (['mp3', 'wav'].includes(ext)) {
        selectedFile = file;
        dropZone.querySelector('p').textContent = `Selected: ${file.name}`;
        dropZone.querySelector('span').textContent = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
        processBtn.disabled = false;
        processBtn.classList.remove('disabled');
    } else {
        alert('Please upload MP3 or WAV files only.');
    }
}

// Processing Logic
processBtn.onclick = async () => {
    if (!selectedFile) return;

    const stems = document.querySelector('input[name="stems"]:checked').value;
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('stems', stems);

    // ui switch
    uploadCard.classList.add('hidden');
    statusCard.classList.remove('hidden');
    updateProgress(10, 'Uploading file...');

    try {
        // Step 1: Upload
        const uploadRes = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        const uploadData = await uploadRes.json();

        if (uploadData.error) throw new Error(uploadData.error);

        // Step 2: Start Processing
        updateProgress(30, 'AI is separating stems (this takes 1-3 minutes)...');
        
        const processRes = await fetch(`/process/${uploadData.filename}?stems=${stems}`);
        const processData = await processRes.json();

        if (processData.error) throw new Error(processData.error);

        // Step 3: Show results
        updateProgress(100, 'Finished!');
        setTimeout(() => showResults(processData.links), 500);

    } catch (err) {
        alert(`Error: ${err.message}`);
        location.reload();
    }
};

function updateProgress(percent, message) {
    progressBar.style.width = `${percent}%`;
    if (message) statusMsg.textContent = message;
}

function showResults(links) {
    statusCard.classList.add('hidden');
    resultsCard.classList.remove('hidden');
    
    downloadList.innerHTML = '';
    for (const [stem, url] of Object.entries(links)) {
        const a = document.createElement('a');
        a.href = url;
        a.className = 'download-link';
        a.innerHTML = `
            <span>${stem}</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        `;
        downloadList.appendChild(a);
    }
}
