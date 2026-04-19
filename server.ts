import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // Mock Database state
  let userPosts: Record<string, any[]> = {};
  let users: any[] = [];
  let userInsightsHistory: Record<string, any[]> = {};

  // Auth Routes
  app.post('/auth/signup', (req, res) => {
    const { email, password } = req.body;
    const user = { id: email, email, password }; // Using email as user ID for simplicity in mock
    users.push(user);
    res.json({ user: { id: user.id, email: user.email }, token: user.id });
  });

  app.post('/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = users.find(u => u.email === email && u.password === password);
    if (user) {
      res.json({ user: { id: user.id, email: user.email }, token: user.id });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });

  // Middle ware to get userId from token
  const getUserId = (req: any) => req.headers.authorization;

  // Posts Routes
  app.get('/posts', (req, res) => {
    const userId = getUserId(req);
    res.json(userPosts[userId] || []);
  });

  app.post('/posts', (req, res) => {
    const userId = getUserId(req);
    const { content, platform, type, likes, comments, shares, mediaUrl } = req.body;
    const newPost = {
      id: Date.now().toString(),
      content,
      platform,
      type: type || 'post',
      mediaUrl: mediaUrl || '',
      likes: Number(likes) || 0,
      comments: Number(comments) || 0,
      shares: Number(shares) || 0,
      created_at: new Date().toISOString()
    };
    if (!userPosts[userId]) userPosts[userId] = [];
    userPosts[userId].push(newPost);
    res.json(newPost);
  });

  // Analytics Route
  app.get('/analytics', (req, res) => {
    const userId = getUserId(req);
    const posts = userPosts[userId] || [];
    const totalPosts = posts.length;
    const totalEngagement = posts.reduce((acc, p) => acc + p.likes + p.comments + p.shares, 0);
    const avgEngagement = totalPosts > 0 ? totalEngagement / totalPosts : 0;
    
    let bestPost = null;
    if (posts.length > 0) {
      bestPost = [...posts].sort((a, b) => (b.likes + b.comments + b.shares) - (a.likes + a.comments + a.shares))[0];
    }

    res.json({
      totalPosts,
      avgEngagement: avgEngagement.toFixed(1),
      bestPost
    });
  });

  // Insights Route
  app.post('/insights', (req, res) => {
    const userId = getUserId(req);
    res.json({
      posts: userPosts[userId] || [],
      insightsHistory: userInsightsHistory[userId] || []
    });
  });

  app.post('/insights/save', (req, res) => {
    const userId = getUserId(req);
    const { insight } = req.body;
    if (!userInsightsHistory[userId]) userInsightsHistory[userId] = [];
    userInsightsHistory[userId].push({
      timestamp: new Date().toISOString(),
      content: insight
    });
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
