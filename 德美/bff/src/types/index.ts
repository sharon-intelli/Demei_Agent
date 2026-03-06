// 用户资料类型
export interface UserProfile {
  userId: string;
  userType: 'normal' | 'pregnancy' | 'senior' | 'high_risk' | 'type1' | 'type2' | null;
  dietPattern: 'regular' | 'irregular' | 'frequent_snacking' | null;
  primaryGoal: 'weight_management' | 'prevention' | 'maintenance' | null;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'intense' | null;
  skipCount: {
    userType: number;
    healthGoal: number;
    activityLevel: number;
    dietPattern: number;
  };
}

// 血糖数据类型
export interface GlucoseData {
  TIR: number;      // 目标范围内时间
  TAR: number;      // 高于范围时间
  TAR_1: number;    // 1级高血糖时间
  TAR_2: number;    // 2级高血糖时间
  TBR: number;      // 低于范围时间
  TBR_1: number;    // 1级低血糖时间
  TBR_2: number;    // 2级低血糖时间
  averageGlucose?: number;
  lastUpdated?: string;
}

// 聊天消息类型
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
}

// 聊天请求类型
export interface ChatRequest {
  userId: string;
  message: string;
  mode: 'ask' | 'do' | 'learn';
  context?: {
    attachments?: Array<{
      type: 'pdf' | 'image';
      url?: string;
      data?: string;
    }>;
  };
}

// SSE 响应类型
export interface SSEResponse {
  type: 'thinking' | 'message' | 'tool_call' | 'glucose_data' | 'complete' | 'error';
  content?: string;
  metadata?: {
    glucoseData?: GlucoseData;
    toolName?: string;
    toolArgs?: Record<string, unknown>;
    state?: string;
  };
}

// Agent 状态类型
export type AgentState =
  | '资料搜集'
  | '血糖总结'
  | '专业问答'
  | '健康建议'
  | '日常互动'
  | '其他问题';

// PDF 解析结果
export interface PDFParseResult {
  success: boolean;
  reportId?: string;
  parsedData?: GlucoseData;
  error?: string;
}

// 血糖标准（不同用户类型）
export const GLUCOSE_STANDARDS = {
  // 妊娠期
  pregnancy: {
    TIR: { target: 70, label: '目标范围内时间' },
    TAR: { target: 25, label: '高于范围时间', warning: true },
    TBR: { target: 4, label: '低于范围时间', warning: true },
    TBR_2: { target: 0, label: '2级低血糖', critical: true },
  },
  // 老年人 / 高危
  senior_high_risk: {
    TIR: { target: 50, label: '目标范围内时间' },
    TAR: { target: 10, label: '高于范围时间' },
    TBR: { target: 1, label: '低于范围时间', warning: true },
    TBR_2: { target: 0, label: '2级低血糖', critical: true },
  },
  // 一般成人
  general: {
    TIR: { target: 70, label: '目标范围内时间' },
    TAR: { target: 25, label: '高于范围时间', warning: true },
    TAR_2: { target: 5, label: '2级高血糖', critical: true },
    TBR: { target: 4, label: '低于范围时间', warning: true },
    TBR_2: { target: 1, label: '2级低血糖', critical: true },
  },
};

// 用户类型映射到血糖标准
export function getGlucoseStandard(userType: UserProfile['userType']) {
  if (userType === 'pregnancy') return GLUCOSE_STANDARDS.pregnancy;
  if (userType === 'senior' || userType === 'high_risk') return GLUCOSE_STANDARDS.senior_high_risk;
  return GLUCOSE_STANDARDS.general;
}
