const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// LiteAPI Configuration
const LITEAPI_KEY = process.env.LITEAPI_KEY || 'sand_c0155ab8-c683-4f26-8f94-b5e92c5797b9';
const API_BASE = 'https://api.liteapi.travel/v3.0';
const BOOK_API_BASE = 'https://book.liteapi.travel/v3.0';

// Middleware
app.use(cors({
    origin: [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'https://hotelunfiltered.com',
        'https://www.hotelunfiltered.com',
        'http://hotelunfiltered.com',
        'http://www.hotelunfiltered.com'
    ],
    credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper function for API calls
async function liteApiRequest(url, options = {}) {
    const headers = {
        'X-API-Key': LITEAPI_KEY,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        ...options.headers
    };

    const response = await fetch(url, {
        ...options,
        headers
    });

    const data = await response.json();
    
    if (!response.ok) {
        const error = new Error(data.error?.message || 'API request failed');
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}

// ============================================
// API ROUTES
// ============================================

// 1. Places Search
app.get('/api/places', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) {
            return res.status(400).json({ error: 'Query parameter "q" is required' });
        }

        const data = await liteApiRequest(
            `${API_BASE}/data/places?textQuery=${encodeURIComponent(q)}`
        );

        res.json(data);
    } catch (error) {
        console.error('Places search error:', error);
        res.status(error.status || 500).json({ 
            error: error.message,
            details: error.data 
        });
    }
});

// 2. Hotel Rates Search
app.post('/api/rates', async (req, res) => {
    try {
        const body = {
            ...req.body,
            currency: req.body.currency || 'USD',
            guestNationality: req.body.guestNationality || 'US',
            roomMapping: true,
            includeHotelData: true
        };

        const data = await liteApiRequest(`${API_BASE}/hotels/rates`, {
            method: 'POST',
            body: JSON.stringify(body)
        });

        res.json(data);
    } catch (error) {
        console.error('Rates search error:', error);
        res.status(error.status || 500).json({ 
            error: error.message,
            details: error.data 
        });
    }
});

// 3. Hotel Details
app.get('/api/hotel/:hotelId', async (req, res) => {
    try {
        const { hotelId } = req.params;
        
        const data = await liteApiRequest(
            `${API_BASE}/data/hotel?hotelId=${encodeURIComponent(hotelId)}&timeout=4`
        );

        res.json(data);
    } catch (error) {
        console.error('Hotel details error:', error);
        res.status(error.status || 500).json({ 
            error: error.message,
            details: error.data 
        });
    }
});

// 4. Prebook
app.post('/api/prebook', async (req, res) => {
    try {
        const { offerId } = req.body;
        
        if (!offerId) {
            return res.status(400).json({ error: 'offerId is required' });
        }

        const data = await liteApiRequest(`${BOOK_API_BASE}/rates/prebook`, {
            method: 'POST',
            body: JSON.stringify({
                offerId,
                usePaymentSdk: true
            })
        });

        res.json(data);
    } catch (error) {
        console.error('Prebook error:', error);
        res.status(error.status || 500).json({ 
            error: error.message,
            details: error.data 
        });
    }
});

// 5. Book
app.post('/api/book', async (req, res) => {
    try {
        const { prebookId, transactionId, holder, guests } = req.body;

        if (!prebookId || !transactionId || !holder) {
            return res.status(400).json({ 
                error: 'prebookId, transactionId, and holder are required' 
            });
        }

        const bookingData = {
            prebookId,
            holder: {
                firstName: holder.firstName,
                lastName: holder.lastName,
                email: holder.email
            },
            payment: {
                method: 'TRANSACTION_ID',
                transactionId
            },
            guests: guests || [{
                occupancyNumber: 1,
                firstName: holder.firstName,
                lastName: holder.lastName,
                email: holder.email
            }]
        };

        const data = await liteApiRequest(`${BOOK_API_BASE}/rates/book`, {
            method: 'POST',
            body: JSON.stringify(bookingData)
        });

        res.json(data);
    } catch (error) {
        console.error('Book error:', error);
        res.status(error.status || 500).json({ 
            error: error.message,
            details: error.data 
        });
    }
});

// 6. Get API environment (for Payment SDK)
app.get('/api/config', (req, res) => {
    // Return whether we're using sandbox or production
    const isSandbox = LITEAPI_KEY.startsWith('sand_');
    res.json({
        environment: isSandbox ? 'sandbox' : 'live',
        publicKey: isSandbox ? 'sandbox' : 'live'
    });
});

// Serve the main app
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Catch-all for SPA routing
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║                  Hotel Unfiltered Server                   ║
╠════════════════════════════════════════════════════════════╣
║  Server running at: http://localhost:${PORT}                  ║
║  API Environment: ${LITEAPI_KEY.startsWith('sand_') ? 'SANDBOX' : 'PRODUCTION'}                              ║
╚════════════════════════════════════════════════════════════╝
    `);
});
