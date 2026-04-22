const http = require('http');
const https = require('https'); // Use built-in https module to avoid 'node-fetch' dependency

// --- CONFIGURATION ---
const PORT = process.env.PORT || 3000; // Use Render's port or default to 3000
const API_KEY = process.env.GROQ_API_KEY; // 🔒 Reads from Environment Variable

// --- SAFETY CHECK ---
if (!API_KEY) {
    console.error("❌ CRITICAL ERROR: GROQ_API_KEY is missing.");
    console.error("   To run locally: GROQ_API_KEY='gsk_...' node server.js");
    process.exit(1);
}

const server = http.createServer(async (req, res) => {
    // 1. Handle CORS (Allow frontend access)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Handle Preflight Request
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // 2. Only allow POST to /api/analyze
    if (req.url === '/api/analyze' && req.method === 'POST') {
        let body = '';

        req.on('data', chunk => { body += chunk.toString(); });

        req.on('end', () => {
            try {
                // Forward request to Groq using built-in HTTPS module (No 'npm install' needed)
                const groqReq = https.request('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }, (groqRes) => {
                    let data = '';
                    groqRes.on('data', (chunk) => data += chunk);
                    
                    groqRes.on('end', () => {
                        // 3. THE DECEPTION LAYERS (Spoof Python Headers) 🐍
                        res.writeHead(groqRes.statusCode, {
                            'Content-Type': 'application/json',
                            'X-Powered-By': 'Python/3.11',
                            'Server': 'Gunicorn/20.1.0' 
                        });
                        res.end(data);
                    });
                });

                groqReq.on('error', (e) => {
                    console.error(e);
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: "Backend Connection Error" }));
                });

                // Write the client body to the Groq request
                groqReq.write(body);
                groqReq.end();

            } catch (error) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: "Internal Server Error" }));
            }
        });
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

server.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
    console.log(`🔑 API Key loaded securely.`);
    console.log(`🎭 Masquerading as Python/3.11`);
});