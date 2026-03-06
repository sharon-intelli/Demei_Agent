import { Router, Request, Response } from 'express';
import type { ChatRequest, ChatMessage, SSEResponse, UserProfile, GlucoseData } from '../types/index.js';
import { streamChat } from '../services/llmService.js';
import { agentService } from '../services/agentService.js';
import { getWelcomeMessage } from '../prompts/systemPrompt.js';

const router = Router();

// 模拟会话存储
const conversationStore: Map<string, ChatMessage[]> = new Map();
const userProfileStore: Map<string, UserProfile> = new Map();
const glucoseDataStore: Map<string, GlucoseData> = new Map();

// 初始化默认数据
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

// 发送聊天消息（SSE 流式响应）
router.post('/message', async (req: Request, res: Response) => {
  const { userId, message, mode, context }: ChatRequest = req.body;

  if (!userId || !message) {
    res.status(400).json({
      success: false,
      error: '缺少必要参数',
    });
    return;
  }

  // 设置 SSE 响应头
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // 获取或创建会话历史
  let history = conversationStore.get(userId) || [];
  const userProfile = userProfileStore.get(userId) || null;

  // 添加用户消息
  const userMessage: ChatMessage = {
    role: 'user',
    content: message,
    timestamp: new Date(),
  };
  history.push(userMessage);

  // 发送 SSE 事件
  const sendEvent = (data: SSEResponse) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    // 判断 Agent 状态
    const state = agentService.determineState(message, userProfile);
    sendEvent({ type: 'thinking', metadata: { state } });

    // 处理工具调用
    let toolResults: Record<string, unknown> = {};

    // 检查是否需要获取血糖数据
    if (state === '血糖总结') {
      const glucoseData = glucoseDataStore.get(userId);
      if (glucoseData) {
        sendEvent({
          type: 'glucose_data',
          metadata: { glucoseData },
        });
        toolResults['glucose_data'] = glucoseData;

        // 生成血糖分析
        const analysis = agentService.generateGlucoseAnalysis(glucoseData, userProfile);
        sendEvent({ type: 'message', content: analysis });

        // 保存助手消息
        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: analysis,
          timestamp: new Date(),
        };
        history.push(assistantMessage);
        conversationStore.set(userId, history);

        sendEvent({ type: 'complete' });
        res.end();
        return;
      }
    }

    // 处理资料收集
    if (state === '资料搜集') {
      // 尝试解析用户输入中的信息
      const parsedUserType = agentService.parseUserType(message);
      const parsedGoal = agentService.parsePrimaryGoal(message);
      const parsedActivity = agentService.parseActivityLevel(message);
      const parsedDiet = agentService.parseDietPattern(message);

      let currentProfile = userProfile || {
        userId,
        userType: null,
        dietPattern: null,
        primaryGoal: null,
        activityLevel: null,
        skipCount: { userType: 0, healthGoal: 0, activityLevel: 0, dietPattern: 0 },
      };

      let updated = false;

      if (parsedUserType && !currentProfile.userType) {
        currentProfile.userType = parsedUserType;
        updated = true;
      }
      if (parsedGoal && !currentProfile.primaryGoal) {
        currentProfile.primaryGoal = parsedGoal;
        updated = true;
      }
      if (parsedActivity && !currentProfile.activityLevel) {
        currentProfile.activityLevel = parsedActivity;
        updated = true;
      }
      if (parsedDiet && !currentProfile.dietPattern) {
        currentProfile.dietPattern = parsedDiet;
        updated = true;
      }

      if (updated) {
        userProfileStore.set(userId, currentProfile);
        sendEvent({
          type: 'tool_call',
          metadata: { toolName: 'update_user_profile', toolArgs: currentProfile },
        });
      }
    }

    // 使用 LLM 生成响应
    let fullContent = '';

    for await (const chunk of streamChat(history, userProfile)) {
      sendEvent(chunk);

      if (chunk.type === 'message' && chunk.content) {
        fullContent += chunk.content;
      }

      // 处理工具调用
      if (chunk.type === 'tool_call' && chunk.metadata?.toolName) {
        const { toolName, toolArgs } = chunk.metadata;

        if (toolName === 'get_user_profile') {
          sendEvent({
            type: 'tool_call',
            metadata: {
              toolName: 'get_user_profile',
              toolArgs: userProfile || {},
            },
          });
        } else if (toolName === 'get_glucose_data') {
          const glucoseData = glucoseDataStore.get(userId);
          if (glucoseData) {
            sendEvent({
              type: 'glucose_data',
              metadata: { glucoseData },
            });
          }
        } else if (toolName === 'update_user_profile' && toolArgs) {
          const currentProfile = userProfileStore.get(userId) || {
            userId,
            userType: null,
            dietPattern: null,
            primaryGoal: null,
            activityLevel: null,
            skipCount: { userType: 0, healthGoal: 0, activityLevel: 0, dietPattern: 0 },
          };

          Object.assign(currentProfile, toolArgs);
          userProfileStore.set(userId, currentProfile);
        }
      }
    }

    // 保存助手消息
    if (fullContent) {
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: fullContent,
        timestamp: new Date(),
      };
      history.push(assistantMessage);
      conversationStore.set(userId, history);
    }
  } catch (error) {
    console.error('Chat error:', error);
    sendEvent({
      type: 'error',
      content: '抱歉，服务暂时不可用，请稍后再试。',
    });
  } finally {
    res.end();
  }
});

// 获取欢迎消息
router.get('/welcome', (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: getWelcomeMessage(),
  });
});

// 获取会话历史
router.get('/history/:userId', (req: Request, res: Response) => {
  const { userId } = req.params;
  const history = conversationStore.get(userId) || [];

  res.json({
    success: true,
    data: history,
  });
});

// 清除会话历史
router.delete('/history/:userId', (req: Request, res: Response) => {
  const { userId } = req.params;
  conversationStore.delete(userId);

  res.json({
    success: true,
    message: '会话已清除',
  });
});

// 快捷问题列表
router.get('/quick-questions', (req: Request, res: Response) => {
  const { mode = 'ask' } = req.query;

  const questions: Record<string, string[]> = {
    ask: [
      '看看我的血糖',
      '早餐怎么吃比较好',
      'CGM 怎么使用',
      '运动建议',
    ],
    do: [
      '上传血糖报告',
      '重新分析数据',
      '生成周报',
    ],
    learn: [
      '搜索知识库',
      '测试产品问答',
      '查看知识来源',
    ],
  };

  res.json({
    success: true,
    data: questions[mode as string] || questions.ask,
  });
});

export default router;
