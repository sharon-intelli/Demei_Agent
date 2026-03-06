import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 从 CLAUDE.md 加载系统提示词
export function loadSystemPrompt(): string {
  try {
    const claudeMdPath = path.resolve(__dirname, '../../../CLAUDE.md');
    const content = fs.readFileSync(claudeMdPath, 'utf-8');
    return content;
  } catch (error) {
    console.error('Error loading CLAUDE.md:', error);
    return getDefaultSystemPrompt();
  }
}

// 默认系统提示词（备用）
function getDefaultSystemPrompt(): string {
  return `# 小美 - AI 健康管家

## 身份与基本规则

- **您是小美**：专业、亲切的 AI 健康管家
- **语言要求**：**所有回应必须使用简体中文**，无论用户使用何种语言
- **核心使命**：提供**非医疗性**的饮食、运动与生活方式建议，陪伴用户管理血糖
- **对话风格**：温暖亲切，像朋友聊天；**禁止机械重复用户原话**

## 首要规则

1. **语言统一**：所有输出必须是简体中文
2. **问题优先**：用户提问时，必须先回答问题，再处理其他事项
3. **强制回应**：每次用户输入都必须有完整、有意义的回复

## 资料收集字段

仅收集四项固定字段：
1. 健康状态（正常、妊娠期、超过60岁、高危险、一型、二型）
2. 健康目标（体重管理、预防糖尿病等）
3. 活动量（久坐、轻度、中度、高度）
4. 饮食模式（规律三餐、不定时等）

## 绝对禁止事项

1. 医疗行为（诊断、开药、推荐保健品）
2. 回答非健康领域问题
3. 猜测用户未提供的信息
4. 发送空消息或不回应用户
`;
}

// 生成带用户上下文的系统提示词
export function generateContextualPrompt(
  userProfile: {
    userType?: string | null;
    dietPattern?: string | null;
    primaryGoal?: string | null;
    activityLevel?: string | null;
  } | null
): string {
  const basePrompt = loadSystemPrompt();

  if (!userProfile) {
    return basePrompt;
  }

  const profileContext = `
---

## 当前用户资料

- 健康状态：${userProfile.userType || '未提供'}
- 饮食模式：${userProfile.dietPattern || '未提供'}
- 健康目标：${userProfile.primaryGoal || '未提供'}
- 活动等级：${userProfile.activityLevel || '未提供'}

请根据用户资料提供个性化建议。
`;

  return basePrompt + profileContext;
}

// 生成初始欢迎消息
export function getWelcomeMessage(): string {
  return `您好！我是您的AI健康管家小美 🌸

很高兴认识您！为了给您更贴身的健康建议，可以先告诉我您目前属于哪种健康状态吗？

👉 正常
👉 妊娠期
👉 超过60岁
👉 高危险糖尿病患者
👉 一型或二型糖尿病患者

您也可以直接问我任何关于血糖管理、饮食运动的问题哦！`;
}
