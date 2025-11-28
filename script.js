document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const urlInput = document.getElementById('url-input');
    const checkBtn = document.getElementById('check-btn');
    const clearBtn = document.getElementById('clear-btn');
    const resultsSection = document.getElementById('results-section');
    const resultsGrid = document.getElementById('results-grid');
    const statsCount = document.getElementById('stats-count');
    const loader = document.querySelector('.loader');
    const btnText = document.querySelector('.btn-text');
    const dropZone = document.getElementById('drop-zone');
    const csvFileInput = document.getElementById('csv-file');
    const fileNameDisplay = document.getElementById('file-name');
    const exportBtn = document.getElementById('export-btn');

    // Filters
    const filterAll = document.getElementById('filter-all');
    const filterOnline = document.getElementById('filter-online');
    const filterOffline = document.getElementById('filter-offline');

    let allResults = [];

    // Tab Switching
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`${btn.dataset.tab}-content`).classList.add('active');
        });
    });

    // Drag & Drop
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        handleFile(file);
    });

    csvFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        handleFile(file);
    });

    function handleFile(file) {
        if (file && file.type === 'text/csv' || file.name.endsWith('.csv')) {
            fileNameDisplay.textContent = file.name;
            const reader = new FileReader();
            reader.onload = (e) => {
                const text = e.target.result;
                // Simple CSV parser: split by newlines, then commas
                // Assumes URLs are in the first column or just a list
                const urls = text.split(/\r?\n/)
                    .map(row => row.split(',')[0].trim())
                    .filter(url => url.length > 0);

                urlInput.value = urls.join('\n');
                // Switch to paste tab to show loaded URLs
                document.querySelector('[data-tab="paste"]').click();
            };
            reader.readAsText(file);
        } else {
            alert('Please upload a valid CSV file.');
        }
    }

    // Check URLs
    checkBtn.addEventListener('click', async () => {
        const rawInput = urlInput.value.trim();
        if (!rawInput) {
            alert('Please enter at least one URL.');
            return;
        }

        const urls = rawInput.split(/\r?\n/).map(u => u.trim()).filter(u => u.length > 0);

        // UI State: Loading
        setLoading(true);
        resultsSection.classList.remove('hidden');
        resultsGrid.innerHTML = '';
        allResults = [];
        updateStats(0, urls.length);

        try {
            const response = await fetch('/api/check', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls })
            });

            if (!response.ok) throw new Error('Server error');

            const results = await response.json();
            allResults = results;
            renderResults(results);
            updateStats(results.length, urls.length);
        } catch (error) {
            console.error('Error:', error);
            alert('An error occurred while checking URLs. Please try again.');
        } finally {
            setLoading(false);
        }
    });

    // Clear
    clearBtn.addEventListener('click', () => {
        urlInput.value = '';
        resultsSection.classList.add('hidden');
        resultsGrid.innerHTML = '';
        fileNameDisplay.textContent = '';
        csvFileInput.value = '';
        allResults = [];
    });

    // Export
    exportBtn.addEventListener('click', () => {
        if (allResults.length === 0) return;

        const csvContent = "data:text/csv;charset=utf-8,"
            + "URL,Status,StatusCode,Duration(ms)\n"
            + allResults.map(r => `${r.url},${r.status},${r.statusCode},${r.duration}`).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "url_status_results.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // Filtering
    function filterResults() {
        const showAll = filterAll.checked;
        const showOnline = filterOnline.checked;
        const showOffline = filterOffline.checked;

        const filtered = allResults.filter(r => {
            if (showAll) return true; // Logic needs refinement if "All" is a master toggle, but here it acts as "Reset" usually. 
            // Better logic:
            // If All is checked, show everything.
            // If All is unchecked, check specific categories.
            // Actually, let's make it additive.

            // Simplified for this UI:
            // If All is checked, ignore others? Or make them behave like tags?
            // Let's follow the checkboxes exactly.

            if (r.status === 'Online' && showOnline) return true;
            if (r.status !== 'Online' && showOffline) return true;
            return false;
        });

        // Re-implementing filter logic to be more intuitive for the checkboxes provided
        // If 'All' is checked, we show everything regardless of others? 
        // Typically 'All' unchecks others or others uncheck 'All'.
        // Let's keep it simple: If 'All' is checked, show all. If not, use others.

        let finalResults;
        if (filterAll.checked) {
            finalResults = allResults;
        } else {
            finalResults = allResults.filter(r => {
                if (r.status === 'Online' && filterOnline.checked) return true;
                if (r.status !== 'Online' && filterOffline.checked) return true;
                return false;
            });
        }

        renderResults(finalResults);
    }

    [filterAll, filterOnline, filterOffline].forEach(cb => {
        cb.addEventListener('change', (e) => {
            if (e.target === filterAll && filterAll.checked) {
                filterOnline.checked = true;
                filterOffline.checked = true;
            } else if (e.target !== filterAll && !e.target.checked) {
                filterAll.checked = false;
            } else if (filterOnline.checked && filterOffline.checked) {
                filterAll.checked = true;
            }
            filterResults();
        });
    });

    // Helpers
    function setLoading(isLoading) {
        checkBtn.disabled = isLoading;
        if (isLoading) {
            loader.classList.remove('hidden');
            btnText.textContent = 'Checking...';
        } else {
            loader.classList.add('hidden');
            btnText.textContent = 'Check Status';
        }
    }

    function updateStats(current, total) {
        statsCount.textContent = `(${current}/${total})`;
    }

    function renderResults(results) {
        resultsGrid.innerHTML = results.map(r => {
            let statusClass = 'error';
            if (r.status === 'Online') statusClass = 'online';
            else if (r.status === 'Offline' || r.status === 'Timeout') statusClass = 'offline';

            return `
                <div class="result-card ${statusClass}">
                    <a href="${r.url}" target="_blank" class="result-url" title="${r.url}">${r.url}</a>
                    <div class="result-meta">
                        <span class="status-badge">${r.statusCode || r.status}</span>
                        <span class="duration">${r.duration}ms</span>
                    </div>
                </div>
            `;
        }).join('');
    }
});
