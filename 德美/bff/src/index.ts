import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import chatRouter from './routes/chat.js';
import profileRouter from './routes/profile.js';
import glucoseRouter from './routes/glucose.js';
import knowledgeRouter from './routes/knowledge.js';

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 请求日志
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// 路由
app.use('/api/v1/chat', chatRouter);
app.use('/api/v1/profile', profileRouter);
app.use('/api/v1/glucose', glucoseRouter);
app.use('/api/v1/knowledge', knowledgeRouter);

// 健康检查
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// 404 处理
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在',
  });
});

// 错误处理
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: err.message || '服务器内部错误',
  });
});

// 启动服务
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║                                                        ║
║   🏥 德美健康管家 BFF 服务                              ║
║                                                        ║
║   服务地址: http://localhost:${PORT}                     ║
║   API 文档: http://localhost:${PORT}/api/v1              ║
║                                                        ║
║   路由:                                                ║
║   - /api/v1/chat/*      聊天相关                       ║
║   - /api/v1/profile/*   用户资料                       ║
║   - /api/v1/glucose/*   血糖数据                       ║
║   - /api/v1/knowledge/* 知识库                         ║
║                                                        ║
╚════════════════════════════════════════════════════════╝
  `);
});

export default app;
