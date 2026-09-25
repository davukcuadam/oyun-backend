const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB Bağlantısı (Render'daki GIZLI MONGO_URI değişkenini okur)
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("MongoDB Veritabanına Başarıyla Bağlandı!"))
  .catch(err => console.log("Veritabanı Hatası:", err));

// Veritabanı Modeli
const gameSchema = new mongoose.Schema({
  title: String,
  author: String,
  htmlContent: String,
  cssContent: String,
  jsContent: String,
  reports: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true }
});
const Game = mongoose.model('Game', gameSchema);

// Güvenlik Filtresi (Zararlı JS komutlarını engeller)
function isCodeSafe(code) {
  if (!code) return true;
  const dangerousKeywords = ['fetch', 'XMLHttpRequest', 'window.location', 'document.cookie', 'localStorage', 'sessionStorage'];
  for (let word of dangerousKeywords) {
    if (code.includes(word)) return false;
  }
  return true;
}

// API Test Noktası
app.get('/', (req, res) => {
  res.send('Oyun Sunucusu Çalışıyor!');
});

// Oyun Yükleme API
app.post('/api/upload', async (req, res) => {
  const { title, author, html, css, js } = req.body;

  if (!isCodeSafe(js) || !isCodeSafe(html)) {
    return res.status(400).json({ error: "Güvenlik ihlali! Zararlı kod algılandı." });
  }

  try {
    const newGame = new Game({ title, author, htmlContent: html, cssContent: css, jsContent: js });
    await newGame.save();
    res.json({ message: "Oyun başarıyla yüklendi!" });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası." });
  }
});

// Oyunları Getirme API
app.get('/api/feed', async (req, res) => {
  try {
    const games = await Game.find({ isActive: true, reports: { $lt: 3 } }).sort({ _id: -1 }).limit(10);
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: "Oyunlar getirilemedi." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Sunucu ${PORT} portunda yayında.`));