import type { AgentState, UserProfile, GlucoseData } from '../types/index.js';

// Agent 状态机服务
export class AgentService {
  private currentState: AgentState = '资料搜集';
  private conversationHistory: Array<{ role: string; content: string }> = [];

  // 判断用户输入应该进入哪个状态
  determineState(
    userMessage: string,
    userProfile: UserProfile | null
  ): AgentState {
    const message = userMessage.toLowerCase();

    // 血糖相关关键词
    const glucoseKeywords = ['血糖', '数据', '看看', '分析', '总结', 'tir', 'tar', 'tbr'];
    if (glucoseKeywords.some((kw) => message.includes(kw))) {
      return '血糖总结';
    }

    // 产品/设备相关关键词
    const productKeywords = ['cgm', '设备', '传感器', '德美', '产品', '仪器', '准确'];
    if (productKeywords.some((kw) => message.includes(kw))) {
      return '专业问答';
    }

    // 健康建议关键词
    const healthKeywords = ['吃', '饮食', '运动', '锻炼', '睡眠', '作息', '建议', '怎么'];
    if (healthKeywords.some((kw) => message.includes(kw))) {
      return '健康建议';
    }

    // 问候/确认关键词
    const greetingKeywords = ['你好', '嗨', '早上好', '晚上好', '下午好', '好的', '嗯', '了解', 'ok'];
    if (greetingKeywords.some((kw) => message.includes(kw))) {
      // 如果资料不完整，继续收集
      if (this.isProfileIncomplete(userProfile)) {
        return '资料搜集';
      }
      return '日常互动';
    }

    // 健康状态关键词（资料收集）
    const healthStatusKeywords = ['正常', '妊娠', '怀孕', '60岁', '六十岁', '高危', '一型', '二型', '糖尿病'];
    if (healthStatusKeywords.some((kw) => message.includes(kw))) {
      return '资料搜集';
    }

    // 默认：如果资料不完整，进入资料收集
    if (this.isProfileIncomplete(userProfile)) {
      return '资料搜集';
    }

    // 无法识别的问题
    return '其他问题';
  }

  // 检查用户资料是否完整
  isProfileIncomplete(profile: UserProfile | null): boolean {
    if (!profile) return true;

    const { userType, dietPattern, primaryGoal, activityLevel, skipCount } = profile;

    // 检查每个字段是否已填写或已跳过2次
    const isUserTypeComplete = userType !== null || (skipCount?.userType || 0) >= 2;
    const isDietComplete = dietPattern !== null || (skipCount?.dietPattern || 0) >= 2;
    const isGoalComplete = primaryGoal !== null || (skipCount?.healthGoal || 0) >= 2;
    const isActivityComplete = activityLevel !== null || (skipCount?.activityLevel || 0) >= 2;

    return !isUserTypeComplete || !isDietComplete || !isGoalComplete || !isActivityComplete;
  }

  // 获取下一个需要收集的字段
  getNextFieldToCollect(profile: UserProfile | null): string | null {
    if (!profile) return 'userType';

    const { userType, primaryGoal, activityLevel, dietPattern, skipCount } = profile;

    // 按顺序检查：健康状态 → 健康目标 → 活动量 → 饮食模式
    if (userType === null && (skipCount?.userType || 0) < 2) {
      return 'userType';
    }
    if (primaryGoal === null && (skipCount?.healthGoal || 0) < 2) {
      return 'primaryGoal';
    }
    if (activityLevel === null && (skipCount?.activityLevel || 0) < 2) {
      return 'activityLevel';
    }
    if (dietPattern === null && (skipCount?.dietPattern || 0) < 2) {
      return 'dietPattern';
    }

    return null;
  }

  // 生成下一个字段的引导问题
  generateFieldQuestion(field: string): string {
    const questions: Record<string, string> = {
      userType: '为了给您更贴身的建议，可以告诉我您目前属于哪种健康状态吗？（正常、妊娠期、超过60岁、高危险糖尿病患者、一型或二型糖尿病患者）',
      primaryGoal: '请问您目前最想实现的健康目标是什么呢？（例如体重管理、预防糖尿病、维持健康状态等）',
      activityLevel: '方便告诉我您平时的运动习惯吗？（久坐为主、轻度运动、中度运动、还是高强度运动）',
      dietPattern: '最后想了解一下您的饮食习惯～是规律三餐、还是不太定时、或者少食多餐呢？',
    };

    return questions[field] || '';
  }

  // 解析用户输入中的健康状态
  parseUserType(message: string): UserProfile['userType'] | null {
    const mappings: Array<{ keywords: string[]; type: UserProfile['userType'] }> = [
      { keywords: ['正常', '健康', '没有'], type: 'normal' },
      { keywords: ['妊娠', '怀孕', '孕期'], type: 'pregnancy' },
      { keywords: ['60岁', '六十', '老年', '年长'], type: 'senior' },
      { keywords: ['高危', '高风险', '风险'], type: 'high_risk' },
      { keywords: ['一型', '1型', 'type1'], type: 'type1' },
      { keywords: ['二型', '2型', 'type2'], type: 'type2' },
    ];

    const lowerMessage = message.toLowerCase();
    for (const { keywords, type } of mappings) {
      if (keywords.some((kw) => lowerMessage.includes(kw))) {
        return type;
      }
    }

    return null;
  }

  // 解析用户输入中的活动等级
  parseActivityLevel(message: string): UserProfile['activityLevel'] | null {
    const mappings: Array<{ keywords: string[]; level: UserProfile['activityLevel'] }> = [
      { keywords: ['久坐', '不运动', '很少动'], level: 'sedentary' },
      { keywords: ['轻度', '偶尔', '散步'], level: 'light' },
      { keywords: ['中度', '适度', '经常'], level: 'moderate' },
      { keywords: ['高强度', '每天', '剧烈', '高度'], level: 'intense' },
    ];

    const lowerMessage = message.toLowerCase();
    for (const { keywords, level } of mappings) {
      if (keywords.some((kw) => lowerMessage.includes(kw))) {
        return level;
      }
    }

    return null;
  }

  // 解析用户输入中的饮食模式
  parseDietPattern(message: string): UserProfile['dietPattern'] | null {
    const mappings: Array<{ keywords: string[]; pattern: UserProfile['dietPattern'] }> = [
      { keywords: ['规律', '三餐', '定时', '固定'], pattern: 'regular' },
      { keywords: ['不规律', '不定时', '随便'], pattern: 'irregular' },
      { keywords: ['少食多餐', '多次', '频繁'], pattern: 'frequent_snacking' },
    ];

    const lowerMessage = message.toLowerCase();
    for (const { keywords, pattern } of mappings) {
      if (keywords.some((kw) => lowerMessage.includes(kw))) {
        return pattern;
      }
    }

    return null;
  }

  // 解析用户输入中的健康目标
  parsePrimaryGoal(message: string): UserProfile['primaryGoal'] | null {
    const mappings: Array<{ keywords: string[]; goal: UserProfile['primaryGoal'] }> = [
      { keywords: ['减重', '体重', '瘦', '减肥'], goal: 'weight_management' },
      { keywords: ['预防', '防止', '避免'], goal: 'prevention' },
      { keywords: ['维持', '保持', '稳定'], goal: 'maintenance' },
    ];

    const lowerMessage = message.toLowerCase();
    for (const { keywords, goal } of mappings) {
      if (keywords.some((kw) => lowerMessage.includes(kw))) {
        return goal;
      }
    }

    return null;
  }

  // 生成血糖分析报告
  generateGlucoseAnalysis(data: GlucoseData, userProfile: UserProfile | null): string {
    const userType = userProfile?.userType || 'general';
    let analysis = '📊 **您的血糖数据分析**\n\n';

    // TIR 分析
    const tirTarget = userType === 'senior' || userType === 'high_risk' ? 50 : 70;
    const tirStatus = data.TIR >= tirTarget ? '✅' : '⚠️';
    analysis += `${tirStatus} **目标范围内时间 (TIR)**: ${data.TIR}%`;
    analysis += data.TIR >= tirTarget ? ' - 达标！' : ` - 建议目标 ≥${tirTarget}%\n`;
    analysis += '\n';

    // TAR 分析
    const tarTarget = 25;
    const tarStatus = data.TAR <= tarTarget ? '✅' : '⚠️';
    analysis += `${tarStatus} **高于范围时间 (TAR)**: ${data.TAR}%`;
    analysis += data.TAR <= tarTarget ? ' - 控制良好！' : ` - 建议 <${tarTarget}%\n`;
    analysis += '\n';

    // TBR 分析（重点关注）
    const tbrTarget = userType === 'senior' || userType === 'high_risk' ? 1 : 4;
    const tbrStatus = data.TBR <= tbrTarget ? '✅' : '🚨';
    analysis += `${tbrStatus} **低于范围时间 (TBR)**: ${data.TBR}%`;
    analysis += data.TBR <= tbrTarget ? ' - 安全范围内！' : ` - 需注意！建议 <${tbrTarget}%\n`;
    analysis += '\n';

    // 2级风险提醒
    if (data.TAR_2 > 5) {
      analysis += '\n🚨 **特别提醒**：2级高血糖时间较长，建议关注餐后血糖管理。\n';
    }
    if (data.TBR_2 > 1) {
      analysis += '\n🚨 **安全提醒**：2级低血糖时间需要特别注意，建议及时补充碳水化合物。\n';
    }

    // 个性化建议
    analysis += '\n---\n\n💡 **个性化建议**：\n';

    if (data.TAR > tarTarget) {
      analysis += '- 可以尝试增加餐后轻度运动（如散步15-20分钟）\n';
      analysis += '- 关注进餐时的碳水化合物摄入量\n';
    }

    if (data.TBR > tbrTarget) {
      analysis += '- 建议规律进餐，避免长时间空腹\n';
      analysis += '- 运动前适当补充能量\n';
    }

    if (data.TIR >= tirTarget && data.TAR <= tarTarget && data.TBR <= tbrTarget) {
      analysis += '您的血糖控制得很棒！继续保持目前的生活习惯 💪\n';
    }

    return analysis;
  }
}

export const agentService = new AgentService();
