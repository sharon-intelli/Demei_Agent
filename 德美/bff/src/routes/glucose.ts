import { Router, Request, Response } from 'express';
import multer from 'multer';
import type { GlucoseData } from '../types/index.js';
import { parsePDF } from '../services/pdfService.js';

const router = Router();

// 配置文件上传
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('只支持 PDF 文件'));
    }
  },
});

// 模拟血糖数据存储
const glucoseDataStore: Map<string, GlucoseData> = new Map();

// 初始化默认用户的血糖数据
const defaultUserId = '122615e6-a212-4fe8-a6b6-86487e3e1096';
glucoseDataStore.set(defaultUserId, {
  TIR: 72.5,
  TAR: 18.3,
  TAR_1: 14.2,
  TAR_2: 4.1,
  TBR: 9.2,
  TBR_1: 7.8,
  TBR_2: 1.4,
  averageGlucose: 128,
  lastUpdated: new Date().toISOString(),
});

// 获取用户血糖数据摘要
router.get('/:userId/summary', (req: Request, res: Response) => {
  const { userId } = req.params;

  let data = glucoseDataStore.get(userId);

  if (!data) {
    // 返回默认数据
    data = {
      TIR: 0,
      TAR: 0,
      TAR_1: 0,
      TAR_2: 0,
      TBR: 0,
      TBR_1: 0,
      TBR_2: 0,
      averageGlucose: 0,
      lastUpdated: null as unknown as string,
    };
  }

  res.json({
    success: true,
    data,
  });
});

// 上传血糖报告 PDF
router.post('/:userId/upload', upload.single('file'), async (req: Request, res: Response) => {
  const { userId } = req.params;

  if (!req.file) {
    res.status(400).json({
      success: false,
      error: '请上传 PDF 文件',
    });
    return;
  }

  try {
    const result = await parsePDF(req.file.buffer);

    if (!result.success || !result.parsedData) {
      res.status(400).json({
        success: false,
        error: result.error || '解析失败',
      });
      return;
    }

    // 存储解析后的数据
    glucoseDataStore.set(userId, result.parsedData);

    res.json({
      success: true,
      reportId: result.reportId,
      parsedData: result.parsedData,
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      error: '上传处理失败',
    });
  }
});

// 手动更新血糖数据
router.put('/:userId/data', (req: Request, res: Response) => {
  const { userId } = req.params;
  const data: GlucoseData = req.body;

  // 验证数据
  if (typeof data.TIR !== 'number' || typeof data.TAR !== 'number' || typeof data.TBR !== 'number') {
    res.status(400).json({
      success: false,
      error: '无效的血糖数据格式',
    });
    return;
  }

  data.lastUpdated = new Date().toISOString();
  glucoseDataStore.set(userId, data);

  res.json({
    success: true,
    data,
  });
});

// 获取血糖历史记录（模拟）
router.get('/:userId/history', (req: Request, res: Response) => {
  const { userId } = req.params;
  const { days = 7 } = req.query;

  // 模拟历史数据
  const history: Array<{ date: string; data: GlucoseData }> = [];
  const currentData = glucoseDataStore.get(userId);

  for (let i = 0; i < Number(days); i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    // 添加一些随机变化
    const variation = () => (Math.random() - 0.5) * 10;

    history.push({
      date: date.toISOString().split('T')[0],
      data: {
        TIR: Math.max(0, Math.min(100, (currentData?.TIR || 70) + variation())),
        TAR: Math.max(0, Math.min(100, (currentData?.TAR || 20) + variation())),
        TAR_1: Math.max(0, Math.min(100, (currentData?.TAR_1 || 15) + variation())),
        TAR_2: Math.max(0, Math.min(100, (currentData?.TAR_2 || 5) + variation())),
        TBR: Math.max(0, Math.min(100, (currentData?.TBR || 10) + variation())),
        TBR_1: Math.max(0, Math.min(100, (currentData?.TBR_1 || 8) + variation())),
        TBR_2: Math.max(0, Math.min(100, (currentData?.TBR_2 || 2) + variation())),
        averageGlucose: Math.round((currentData?.averageGlucose || 120) + variation() * 5),
        lastUpdated: date.toISOString(),
      },
    });
  }

  res.json({
    success: true,
    data: history,
  });
});

export default router;
