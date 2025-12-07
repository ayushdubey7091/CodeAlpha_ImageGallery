const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from the root directory
app.use(express.static(__dirname));
app.use('/img', express.static(path.join(__dirname, 'img')));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/font-awesome-4.5.0', express.static(path.join(__dirname, 'font-awesome-4.5.0')));

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: function (req, file, cb) {
        if (!file.originalname.match(/\.(jpg|jpeg|png|gif)$/)) {
            return cb(new Error('Only image files are allowed!'), false);
        }
        cb(null, true);
    }
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// MongoDB connection
mongoose.connect('mongodb://localhost:27017/art_gallery', {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => {
    console.log('Connected to MongoDB');
    // Initialize database after successful connection
    initializeDatabase();
    createInitialAdmin();
}).catch(err => {
    console.error('MongoDB connection error:', err);
});

// Art Schema
const artSchema = new mongoose.Schema({
    title: String,
    description: String,
    imageUrl: String,
    category: String,
    artist: String,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    createdAt: { type: Date, default: Date.now },
    submittedBy: {
        name: String,
        email: String
    }
});

const Art = mongoose.model('Art', artSchema);

// Sample data
const sampleArtworks = [
    {
        title: "Raja Ravi Varma's Creation",
        description: "A masterpiece by the father of modern Indian art",
        imageUrl: "img/tm-img-07.jpg",
        category: "Indian",
        artist: "Raja Ravi Varma"
    },
    {
        title: "Amrita's Self Portrait",
        description: "A striking self-portrait by the pioneering Indian artist",
        imageUrl: "img/tm-img-08.jpg",
        category: "Indian",
        artist: "Amrita Sher-Gil"
    },
    {
        title: "Tagore's Vision",
        description: "A poetic expression of art and literature",
        imageUrl: "img/tm-img-09.jpg",
        category: "Indian",
        artist: "Rabindranath Tagore"
    },
    {
        title: "Husain's Horses",
        description: "Dynamic horses in motion",
        imageUrl: "img/tm-img-10.jpg",
        category: "Indian",
        artist: "M.F. Husain"
    },
    {
        title: "Jamini Roy's Folk Art",
        description: "Traditional Indian folk art style",
        imageUrl: "img/tm-img-11.jpg",
        category: "Indian",
        artist: "Jamini Roy"
    },
    {
        title: "Nandalal's Nature",
        description: "Beautiful depiction of nature",
        imageUrl: "img/tm-img-12.jpg",
        category: "Indian",
        artist: "Nandalal Bose"
    },
    {
        title: "Mona Lisa",
        description: "The enigmatic smile of the Renaissance",
        imageUrl: "img/tm-img-01.jpg",
        category: "International",
        artist: "Leonardo da Vinci"
    },
    {
        title: "Starry Night",
        description: "A swirling night sky masterpiece",
        imageUrl: "img/tm-img-02.jpg",
        category: "International",
        artist: "Vincent van Gogh"
    },
    {
        title: "The Scream",
        description: "Expression of existential angst",
        imageUrl: "img/tm-img-03.jpg",
        category: "International",
        artist: "Edvard Munch"
    },
    {
        title: "The Persistence of Memory",
        description: "Surreal melting clocks",
        imageUrl: "img/tm-img-04.jpg",
        category: "International",
        artist: "Salvador Dali"
    },
    {
        title: "Girl with a Pearl Earring",
        description: "The Dutch Mona Lisa",
        imageUrl: "img/tm-img-05.jpg",
        category: "International",
        artist: "Johannes Vermeer"
    },
    {
        title: "The Creation of Adam",
        description: "Divine touch of creation",
        imageUrl: "img/tm-img-06.jpg",
        category: "International",
        artist: "Michelangelo"
    }
];

// Initialize database with sample data
async function initializeDatabase() {
    try {
        // Drop existing collection to start fresh
        await Art.deleteMany({});
        console.log('Cleared existing artworks');
        
        // Insert new sample data
        await Art.insertMany(sampleArtworks);
        console.log('Sample data inserted successfully');
        
        // Verify data was inserted
        const count = await Art.countDocuments();
        console.log(`Total artworks in database: ${count}`);
    } catch (error) {
        console.error('Error initializing database:', error);
    }
}

// API Routes
app.get('/api/artworks', async (req, res) => {
    try {
        const artworks = await Art.find();
        console.log('Fetched artworks:', artworks.length);
        res.json(artworks);
    } catch (error) {
        console.error('Error fetching artworks:', error);
        res.status(500).json({ message: error.message });
    }
});

app.get('/api/artworks/search', async (req, res) => {
    try {
        const searchTerm = req.query.q;
        const artworks = await Art.find({
            $or: [
                { title: { $regex: searchTerm, $options: 'i' } },
                { description: { $regex: searchTerm, $options: 'i' } },
                { artist: { $regex: searchTerm, $options: 'i' } }
            ]
        });
        res.json(artworks);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

app.post('/api/artworks', async (req, res) => {
    try {
        const artwork = new Art(req.body);
        const savedArtwork = await artwork.save();
        res.status(201).json(savedArtwork);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

app.get('/api/artworks/:id', async (req, res) => {
    try {
        const artwork = await Art.findById(req.params.id);
        if (!artwork) {
            return res.status(404).json({ message: 'Artwork not found' });
        }
        res.json(artwork);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

app.put('/api/artworks/:id', async (req, res) => {
    try {
        const artwork = await Art.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!artwork) {
            return res.status(404).json({ message: 'Artwork not found' });
        }
        res.json(artwork);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

app.delete('/api/artworks/:id', async (req, res) => {
    try {
        const artwork = await Art.findByIdAndDelete(req.params.id);
        if (!artwork) {
            return res.status(404).json({ message: 'Artwork not found' });
        }
        res.json({ message: 'Artwork deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// New endpoint for artwork submission
app.post('/api/submit-artwork', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image file provided' });
        }

        const artwork = new Art({
            title: req.body.title,
            description: req.body.description,
            imageUrl: `/uploads/${req.file.filename}`,
            category: req.body.category,
            artist: req.body.name, // Using submitter's name as artist
            submittedBy: {
                name: req.body.name,
                email: req.body.email
            }
        });

        await artwork.save();
        res.status(201).json({ message: 'Artwork submitted successfully', artwork });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin Schema
const adminSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true }
});

const Admin = mongoose.model('Admin', adminSchema);

// Middleware to verify JWT token
const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.admin = decoded;
        next();
    } catch (error) {
        res.status(403).json({ error: 'Invalid token' });
    }
};

// Admin login endpoint
app.post('/api/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const admin = await Admin.findOne({ username });

        if (!admin) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const validPassword = await bcrypt.compare(password, admin.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign({ id: admin._id }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all submissions (admin only)
app.get('/api/admin/submissions', authenticateToken, async (req, res) => {
    try {
        const submissions = await Art.find({ status: 'pending' });
        res.json(submissions);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Handle submission approval/rejection (admin only)
app.post('/api/admin/submissions/:id/:action', authenticateToken, async (req, res) => {
    try {
        const { id, action } = req.params;
        const artwork = await Art.findById(id);

        if (!artwork) {
            return res.status(404).json({ error: 'Artwork not found' });
        }

        if (action === 'approve') {
            artwork.status = 'approved';
            await artwork.save();
            res.json({ message: 'Artwork approved' });
        } else if (action === 'reject') {
            artwork.status = 'rejected';
            await artwork.save();
            res.json({ message: 'Artwork rejected' });
        } else {
            res.status(400).json({ error: 'Invalid action' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create initial admin account if none exists
async function createInitialAdmin() {
    try {
        const adminExists = await Admin.findOne();
        if (!adminExists) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await Admin.create({
                username: 'admin',
                password: hashedPassword
            });
            console.log('Initial admin account created');
        }
    } catch (error) {
        console.error('Error creating initial admin:', error);
    }
}

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
}); 