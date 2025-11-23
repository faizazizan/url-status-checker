const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' })); // Increase limit for large CSVs
app.use(express.static(path.join(__dirname, 'public')));

// Helper function to check a single URL
async function checkUrl(url) {
    const startTime = Date.now();
    let status = 'Unknown';
    let statusCode = 0;
    
    try {
        // Ensure protocol exists
        let targetUrl = url.trim();
        if (!/^https?:\/\//i.test(targetUrl)) {
            targetUrl = 'https://' + targetUrl;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

        const response = await fetch(targetUrl, {
            method: 'HEAD', // Try HEAD first for speed
            signal: controller.signal,
            headers: { 'User-Agent': 'ModernURLChecker/1.0' }
        });
        
        clearTimeout(timeoutId);
        
        statusCode = response.status;
        if (response.ok) {
            status = 'Online';
        } else {
            status = 'Error'; // 4xx or 5xx
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            status = 'Timeout';
            statusCode = 408;
        } else {
            status = 'Offline'; // DNS error, network error, etc.
            statusCode = 0;
        }
    }

    const duration = Date.now() - startTime;
    return { url, status, statusCode, duration };
}

// API Endpoint
app.post('/api/check', async (req, res) => {
    const { urls } = req.body;

    if (!urls || !Array.isArray(urls)) {
        return res.status(400).json({ error: 'Invalid input. Expected an array of URLs.' });
    }

    // Process in chunks to avoid overwhelming the server/network
    const results = [];
    const CHUNK_SIZE = 20; // Process 20 URLs at a time

    for (let i = 0; i < urls.length; i += CHUNK_SIZE) {
        const chunk = urls.slice(i, i + CHUNK_SIZE);
        const chunkResults = await Promise.all(chunk.map(checkUrl));
        results.push(...chunkResults);
    }

    res.json(results);
});

// Serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
