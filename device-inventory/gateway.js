const express = require('express');
const axios = require('axios');
const https = require('https');
const dgram = require('dgram');

const app = express();
const PORT = 5000;
const GAS_URL = "https://script.google.com/macros/s/AKfycbxG2MVcqRMqL-KX7MASHYNeOS-Py0Snf5PQeHuvgu7arITkGGbVgSAg6y8IZNjib3I9/exec";

app.use(express.json({ limit: '10mb' }));

// HTTPS Agent for GAS
const httpsAgent = new https.Agent({
    minVersion: 'TLSv1.2',
    rejectUnauthorized: false
});

/**
 * WOL Trigger - Sends a Magic Packet via UDP Broadcast (Port 9)
 */
app.post('/wake', (req, res) => {
    const { mac } = req.body;
    if (!mac || !/^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/.test(mac)) {
        return res.status(400).json({ success: false, message: "Invalid MAC address format." });
    }

    try {
        const cleanMac = mac.replace(/[:-]/g, '');
        const macBuffer = Buffer.from(cleanMac, 'hex');
        const magicPacket = Buffer.alloc(6 + 16 * 6);
        
        // 6 bytes of 0xFF
        magicPacket.fill(0xff, 0, 6);
        // 16 iterations of MAC address
        for (let i = 0; i < 16; i++) {
            macBuffer.copy(magicPacket, 6 + i * 6);
        }

        const socket = dgram.createSocket('udp4');
        socket.bind(() => {
            socket.setBroadcast(true);
            socket.send(magicPacket, 0, magicPacket.length, 9, '255.255.255.255', (err) => {
                socket.close();
                if (err) throw err;
            });
        });

        console.log(`[WOL] Magic Packet sent to ${mac}`);
        res.json({ success: true, message: `Magic Packet sent to ${mac}` });
    } catch (err) {
        console.error(`[WOL ERROR] ${err.message}`);
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * Inventory Relay (Optional Heartbeat Proxy)
 */
app.post('/inventory', async (req, res) => {
    try {
        const gasResponse = await axios.post(GAS_URL, req.body, { httpsAgent });
        res.json(gasResponse.data);
    } catch (err) {
        res.status(502).json({ success: false, message: "GAS Relay Error: " + err.message });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`DTSL WOL Gateway active on port ${PORT}`);
    console.log(`Ready to trigger Wake-on-LAN for Lab Subnet.`);
});
