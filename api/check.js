// Vercel Serverless Function
const fetch = require('node-fetch');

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
            method: 'HEAD',
            signal: controller.signal,
            headers: { 'User-Agent': 'ModernURLChecker/1.0' }
        });

        clearTimeout(timeoutId);

        statusCode = response.status;
        if (response.ok) {
            status = 'Online';
        } else {
            status = 'Error';
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            status = 'Timeout';
            statusCode = 408;
        } else {
            status = 'Offline';
            statusCode = 0;
        }
    }

    const duration = Date.now() - startTime;
    return { url, status, statusCode, duration };
}

module.exports = async (req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
    );

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { urls } = req.body;

    if (!urls || !Array.isArray(urls)) {
        return res.status(400).json({ error: 'Invalid input. Expected an array of URLs.' });
    }

    // Process in chunks
    const results = [];
    const CHUNK_SIZE = 20;

    for (let i = 0; i < urls.length; i += CHUNK_SIZE) {
        const chunk = urls.slice(i, i + CHUNK_SIZE);
        const chunkResults = await Promise.all(chunk.map(checkUrl));
        results.push(...chunkResults);
    }

    res.status(200).json(results);
};
