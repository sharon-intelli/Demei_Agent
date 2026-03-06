import OpenAI from 'openai';
import type { ChatMessage, SSEResponse } from '../types/index.js';
import { generateContextualPrompt } from '../prompts/systemPrompt.js';

// 初始化 DashScope 客户端（兼容 OpenAI 接口）
const client = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY || '',
  baseURL: process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
});

export interface LLMServiceOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

// 工具定义
const tools: OpenAI.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_user_profile',
      description: '获取用户的健康资料，包括用户类型、活动等级、饮食模式和健康目标',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_user_profile',
      description: '更新用户的健康资料',
      parameters: {
        type: 'object',
        properties: {
          user_type: {
            type: 'string',
            description: '用户健康状态：normal（正常）、pregnancy（妊娠期）、senior（超过60岁）、high_risk（高危险）、type1（一型）、type2（二型）',
            enum: ['normal', 'pregnancy', 'senior', 'high_risk', 'type1', 'type2'],
          },
          diet_pattern: {
            type: 'string',
            description: '饮食模式：regular（规律三餐）、irregular（不定时）、frequent_snacking（少食多餐）',
            enum: ['regular', 'irregular', 'frequent_snacking'],
          },
          primary_goal: {
            type: 'string',
            description: '健康目标：weight_management（体重管理）、prevention（预防糖尿病）、maintenance（维持健康）',
            enum: ['weight_management', 'prevention', 'maintenance'],
          },
          activity_level: {
            type: 'string',
            description: '活动等级：sedentary（久坐）、light（轻度）、moderate（中度）、intense（高度）',
            enum: ['sedentary', 'light', 'moderate', 'intense'],
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_glucose_data',
      description: '获取用户的血糖数据，包括 TIR、TAR、TBR 等指标',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  },
];

// 流式聊天生成器
export async function* streamChat(
  messages: ChatMessage[],
  userProfile: Record<string, unknown> | null,
  options: LLMServiceOptions = {}
): AsyncGenerator<SSEResponse> {
  const { model = 'qwen-plus', temperature = 0.7, maxTokens = 2048 } = options;

  const systemPrompt = generateContextualPrompt(userProfile as Parameters<typeof generateContextualPrompt>[0]);

  const openaiMessages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...messages.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    })),
  ];

  try {
    // 发送思考中状态
    yield { type: 'thinking', content: '正在思考...' };

    const stream = await client.chat.completions.create({
      model,
      messages: openaiMessages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
      tools,
      tool_choice: 'auto',
    });

    let currentContent = '';
    let toolCalls: Array<{
      id: string;
      type: 'function';
      function: { name: string; arguments: string };
    }> = [];

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        currentContent += delta.content;
        yield { type: 'message', content: delta.content };
      }

      // 处理工具调用
      if (delta?.tool_calls) {
        for (const toolCall of delta.tool_calls) {
          if (toolCall.index !== undefined) {
            if (!toolCalls[toolCall.index]) {
              toolCalls[toolCall.index] = {
                id: toolCall.id || '',
                type: 'function',
                function: { name: '', arguments: '' },
              };
            }
            if (toolCall.id) {
              toolCalls[toolCall.index].id = toolCall.id;
            }
            if (toolCall.function?.name) {
              toolCalls[toolCall.index].function.name = toolCall.function.name;
            }
            if (toolCall.function?.arguments) {
              toolCalls[toolCall.index].function.arguments += toolCall.function.arguments;
            }
          }
        }
      }
    }

    // 发送工具调用信息
    for (const toolCall of toolCalls) {
      if (toolCall.function.name) {
        let toolArgs = {};
        try {
          toolArgs = JSON.parse(toolCall.function.arguments || '{}');
        } catch {
          toolArgs = {};
        }

        yield {
          type: 'tool_call',
          metadata: {
            toolName: toolCall.function.name,
            toolArgs,
          },
        };
      }
    }

    yield { type: 'complete' };
  } catch (error) {
    console.error('LLM Service Error:', error);
    yield {
      type: 'error',
      content: '抱歉，服务暂时不可用，请稍后再试。',
    };
  }
}

// 非流式聊天（用于简单场景）
export async function chat(
  messages: ChatMessage[],
  userProfile: Record<string, unknown> | null,
  options: LLMServiceOptions = {}
): Promise<string> {
  const { model = 'qwen-plus', temperature = 0.7, maxTokens = 2048 } = options;

  const systemPrompt = generateContextualPrompt(userProfile as Parameters<typeof generateContextualPrompt>[0]);

  const openaiMessages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...messages.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    })),
  ];

  try {
    const response = await client.chat.completions.create({
      model,
      messages: openaiMessages,
      temperature,
      max_tokens: maxTokens,
    });

    return response.choices[0]?.message?.content || '';
  } catch (error) {
    console.error('LLM Service Error:', error);
    throw error;
  }
}
