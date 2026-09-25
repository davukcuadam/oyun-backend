const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(cors());

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Bağlandı!"))
  .catch(err => console.log("Veritabanı Hatası:", err));

// Kullanıcı Şeması
const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  followers: [{ type: String }],
  following: [{ type: String }]
});
const User = mongoose.model('User', userSchema);

// Oyun Şeması
const gameSchema = new mongoose.Schema({
  title: String,
  author: String,
  coverImage: { type: String, default: '' },
  htmlContent: String,
  cssContent: String,
  jsContent: String,
  likes: [{ type: String }], // Beğenen kullanıcı adları
  createdAt: { type: Date, default: Date.now }
});
const Game = mongoose.model('Game', gameSchema);

// Kayıt API
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    const existing = await User.findOne({ username });
    if (existing) return res.status(400).json({ error: "Bu kullanıcı adı zaten alınmış!" });
    const newUser = new User({ username, password, followers: [], following: [] });
    await newUser.save();
    res.json({ message: "Kayıt başarılı!", user: { username: newUser.username } });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası." });
  }
});

// Giriş API
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = await User.findOne({ username, password });
  if (!user) return res.status(400).json({ error: "Kullanıcı adı veya şifre hatalı!" });
  res.json({ message: "Giriş başarılı!", user: { username: user.username, followers: user.followers, following: user.following } });
});

// Beğeni Toggle API
app.post('/api/like', async (req, res) => {
  const { gameId, username } = req.body;
  if (!username) return res.status(401).json({ error: "Giriş yapmalısın!" });
  
  const game = await Game.findById(gameId);
  if (!game) return res.status(404).json({ error: "Oyun bulunamadı" });

  const index = game.likes.indexOf(username);
  if (index === -1) {
    game.likes.push(username);
  } else {
    game.likes.splice(index, 1);
  }
  await game.save();
  res.json({ likesCount: game.likes.length, isLiked: game.likes.includes(username) });
});

// Takip Toggle API
app.post('/api/follow', async (req, res) => {
  const { targetUsername, currentUsername } = req.body;
  if (!currentUsername) return res.status(401).json({ error: "Giriş yapmalısın!" });
  
  const targetUser = await User.findOne({ username: targetUsername });
  const currentUser = await User.findOne({ username: currentUsername });

  if (!targetUser || !currentUser) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

  const isFollowing = currentUser.following.includes(targetUsername);
  if (isFollowing) {
    currentUser.following = currentUser.following.filter(u => u !== targetUsername);
    targetUser.followers = targetUser.followers.filter(u => u !== currentUsername);
  } else {
    currentUser.following.push(targetUsername);
    targetUser.followers.push(currentUsername);
  }

  await currentUser.save();
  await targetUser.save();
  res.json({ isFollowing: !isFollowing, followerCount: targetUser.followers.length });
});

// Oyun Yükleme API
app.post('/api/upload', async (req, res) => {
  const { title, author, coverImage, html, css, js } = req.body;
  if (!author) return res.status(401).json({ error: "Oyun yayınlamak için giriş yapmalısın!" });

  try {
    const newGame = new Game({ title, author, coverImage, htmlContent: html, cssContent: css, jsContent: js, likes: [] });
    await newGame.save();
    res.json({ message: "Oyun yayınlandı!" });
  } catch (err) {
    res.status(500).json({ error: "Oyun kaydedilemedi." });
  }
});

// Akış API
app.get('/api/feed', async (req, res) => {
  try {
    const games = await Game.find().sort({ createdAt: -1 });
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: "Akış alınamadı." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Sunucu ${PORT} portunda aktif.`));
