const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// In-memory storage for prototype
let users = [];
let gateStatus = 'OPEN';
let notifications = [];

console.log('🚂 Starting Smart Rail Server...');

// Serve the main webpage
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// User registration endpoint
app.post('/api/register', (req, res) => {
    const { phone, email } = req.body;
    console.log(`Registration attempt: ${phone}`);
    
    // Check if user already exists
    const existingUser = users.find(user => user.phone === phone);
    if (existingUser) {
        return res.json({ 
            success: true, 
            message: 'Already registered!' 
        });
    }
    
    // Add new user
    const newUser = {
        id: users.length + 1,
        phone: phone,
        email: email || '',
        registeredAt: new Date()
    };
    
    users.push(newUser);
    console.log('✅ New user registered: ${phone}');
    
    res.json({ 
        success: true, 
        message: 'Registration successful!',
        userId: newUser.id
    });
});

// Gate status update from ESP32
app.post('/api/gate-status', (req, res) => {
    const { status, location } = req.body;
    
    console.log(`🚪 Gate status update: ${status} at ${location || 'default'}`);
    gateStatus = status;
    
    // Send notifications to all registered users
    const message = status === 'CLOSED' 
        ? '🚨 ALERT: Train approaching! Gate is closing. Please wait.'
        : '✅ CLEAR: Train has passed! Gate is now open. You may cross.';
    
    sendNotificationToAllUsers(message, status);
    
    res.json({ 
        success: true, 
        message: 'Gate status updated',
        currentStatus: gateStatus
    });
});

// Get current gate status
app.get('/api/gate-status', (req, res) => {
    res.json({
        status: gateStatus,
        timestamp: new Date(),
        registeredUsers: users.length
    });
});

// Get notifications (for real-time updates)
app.get('/api/notifications', (req, res) => {
    res.json({
        notifications: notifications.slice(-10), // Last 10 notifications
        gateStatus: gateStatus
    });
});

// Send notification to all users
function sendNotificationToAllUsers(message, status) {
    const notification = {
        id: notifications.length + 1,
        message: message,
        status: status,
        timestamp: new Date(),
        sentTo: users.length
    };
    
    notifications.push(notification);
    
    // In real implementation, send SMS here
    users.forEach(user => {
        console.log('📱 SMS to ${user.phone}: ${message}');
    });
    
    // Keep only last 50 notifications
    if (notifications.length > 50) {
        notifications = notifications.slice(-50);
    }
}

// Manual trigger endpoints (for testing)
app.post('/api/simulate/train-approaching', (req, res) => {
    console.log('🚂 Manual trigger: Train approaching');
    gateStatus = 'CLOSED';
    sendNotificationToAllUsers(
        '🚨 ALERT: Train approaching! Gate is closing. Please wait.',
        'CLOSED'
    );
    res.json({ success: true, message: 'Train approaching simulated' });
});

app.post('/api/simulate/train-passed', (req, res) => {
    console.log('✅ Manual trigger: Train passed');
    gateStatus = 'OPEN';
    sendNotificationToAllUsers(
        '✅ CLEAR: Train has passed! Gate is now open. You may cross.',
        'OPEN'
    );
    res.json({ success: true, message: 'Train passed simulated' });
});

// Get registered users (admin endpoint)
app.get('/api/users', (req, res) => {
    res.json({
        totalUsers: users.length,
        users: users.map(user => ({
            id: user.id,
            phone: user.phone.substring(0, 6) + 'XXXX', // Privacy
            registeredAt: user.registeredAt
        }))
    });
});

app.listen(PORT, () => {
    console.log('🚂 Smart Rail Server running on http://localhost:${PORT}');
    console.log(`📱 Access webpage at: http://localhost:${PORT}`);
    console.log('🔧 API endpoints available:');
    console.log(`   POST /api/register - User registration`);
    console.log(`   POST /api/gate-status - Gate status from ESP32`);
    console.log(`   GET  /api/gate-status - Current gate status`);
    console.log(`   GET  /api/notifications - Recent notifications`);
    console.log(`📊 Current status: Gate is ${gateStatus}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('Server shutting down...');
    process.exit(0);
});