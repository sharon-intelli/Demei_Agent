import { Router, Request, Response } from 'express';

const router = Router();

// 模拟知识库条目
interface KnowledgeEntry {
  id: string;
  question: string;
  answer: string;
  category: string;
  source: string;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
}

const knowledgeBase: KnowledgeEntry[] = [
  {
    id: '1',
    question: 'CGM 传感器可以佩戴多长时间？',
    answer: '德美 CGM 传感器可佩戴 14 天，期间无需更换。佩戴期间可以正常洗澡、游泳（防水深度 1 米内）。',
    category: '产品使用',
    source: '德美产品手册',
    verified: true,
    createdAt: '2024-01-15',
    updatedAt: '2024-02-01',
  },
  {
    id: '2',
    question: 'CGM 数据的准确性如何？',
    answer: 'CGM 读数与静脉血糖值的平均绝对相对差（MARD）约为 9-10%，符合国际标准。请注意，CGM 检测的是组织间液葡萄糖，与血糖值存在约 5-15 分钟的延迟。',
    category: '技术规格',
    source: '德美技术白皮书',
    verified: true,
    createdAt: '2024-01-15',
    updatedAt: '2024-02-01',
  },
  {
    id: '3',
    question: '如何安装 CGM 传感器？',
    answer: '1. 选择上臂后侧或腹部作为安装位置\n2. 清洁皮肤并等待干燥\n3. 撕开传感器包装，按压安装器安装\n4. 打开手机 APP 扫描激活\n5. 等待 1 小时预热后即可使用',
    category: '产品使用',
    source: '德美用户指南',
    verified: true,
    createdAt: '2024-01-20',
    updatedAt: '2024-02-05',
  },
  {
    id: '4',
    question: '糖尿病患者早餐怎么吃？',
    answer: '建议早餐搭配原则：\n1. 蛋白质为主（鸡蛋、豆浆、牛奶）\n2. 搭配适量复合碳水（全麦面包、燕麦）\n3. 增加蔬菜摄入\n4. 避免精制糖和果汁\n5. 进餐时间控制在 15-20 分钟',
    category: '饮食建议',
    source: '营养指南',
    verified: true,
    createdAt: '2024-01-25',
    updatedAt: '2024-02-10',
  },
  {
    id: '5',
    question: '什么是 TIR？',
    answer: 'TIR (Time In Range) 指血糖在目标范围内的时间百分比。一般成人目标范围为 3.9-10.0 mmol/L，建议 TIR ≥70%。妊娠期目标范围更严格，为 3.5-7.8 mmol/L。',
    category: '技术规格',
    source: '血糖管理指南',
    verified: true,
    createdAt: '2024-02-01',
    updatedAt: '2024-02-15',
  },
];

// 搜索知识库
router.get('/search', (req: Request, res: Response) => {
  const { q, category } = req.query;

  let results = knowledgeBase;

  if (q) {
    const query = (q as string).toLowerCase();
    results = results.filter(
      (entry) =>
        entry.question.toLowerCase().includes(query) ||
        entry.answer.toLowerCase().includes(query)
    );
  }

  if (category) {
    results = results.filter((entry) => entry.category === category);
  }

  res.json({
    success: true,
    data: results,
    total: results.length,
  });
});

// 获取单个知识条目
router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const entry = knowledgeBase.find((e) => e.id === id);

  if (!entry) {
    res.status(404).json({
      success: false,
      error: '知识条目不存在',
    });
    return;
  }

  res.json({
    success: true,
    data: entry,
  });
});

// 获取所有分类
router.get('/categories/list', (_req: Request, res: Response) => {
  const categories = [...new Set(knowledgeBase.map((e) => e.category))];

  res.json({
    success: true,
    data: categories,
  });
});

// 添加知识条目（仅 LEARN 模式）
router.post('/', (req: Request, res: Response) => {
  const { question, answer, category, source } = req.body;

  if (!question || !answer) {
    res.status(400).json({
      success: false,
      error: '问题和答案为必填项',
    });
    return;
  }

  const newEntry: KnowledgeEntry = {
    id: String(knowledgeBase.length + 1),
    question,
    answer,
    category: category || '其他',
    source: source || '用户添加',
    verified: false,
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  knowledgeBase.push(newEntry);

  res.json({
    success: true,
    data: newEntry,
  });
});

// 标记知识条目（正确/错误）
router.patch('/:id/feedback', (req: Request, res: Response) => {
  const { id } = req.params;
  const { isCorrect, comment } = req.body;

  const entry = knowledgeBase.find((e) => e.id === id);

  if (!entry) {
    res.status(404).json({
      success: false,
      error: '知识条目不存在',
    });
    return;
  }

  // 在实际项目中，这里会记录反馈
  console.log(`Knowledge feedback for ${id}: isCorrect=${isCorrect}, comment=${comment}`);

  res.json({
    success: true,
    message: '反馈已记录',
  });
});

// 测试问答
router.post('/test', (req: Request, res: Response) => {
  const { question } = req.body;

  if (!question) {
    res.status(400).json({
      success: false,
      error: '请提供问题',
    });
    return;
  }

  // 简单的关键词匹配
  const query = question.toLowerCase();
  const matchedEntries = knowledgeBase.filter(
    (entry) =>
      entry.question.toLowerCase().includes(query) ||
      query.includes(entry.question.toLowerCase().slice(0, 10))
  );

  if (matchedEntries.length > 0) {
    res.json({
      success: true,
      matched: true,
      data: matchedEntries[0],
      confidence: 0.85,
    });
  } else {
    res.json({
      success: true,
      matched: false,
      message: '未找到匹配的知识条目',
      confidence: 0,
    });
  }
});

export default router;
