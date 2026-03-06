import { Router, Request, Response } from 'express';
import type { UserProfile } from '../types/index.js';

const router = Router();

// 模拟用户数据存储（实际项目中应使用数据库）
const userProfiles: Map<string, UserProfile> = new Map();

// 初始化默认用户
const defaultUserId = '122615e6-a212-4fe8-a6b6-86487e3e1096';
userProfiles.set(defaultUserId, {
  userId: defaultUserId,
  userType: null,
  dietPattern: null,
  primaryGoal: null,
  activityLevel: null,
  skipCount: {
    userType: 0,
    healthGoal: 0,
    activityLevel: 0,
    dietPattern: 0,
  },
});

// 获取用户资料
router.get('/:userId', (req: Request, res: Response) => {
  const { userId } = req.params;

  let profile = userProfiles.get(userId);

  if (!profile) {
    // 创建新用户资料
    profile = {
      userId,
      userType: null,
      dietPattern: null,
      primaryGoal: null,
      activityLevel: null,
      skipCount: {
        userType: 0,
        healthGoal: 0,
        activityLevel: 0,
        dietPattern: 0,
      },
    };
    userProfiles.set(userId, profile);
  }

  res.json({
    success: true,
    data: profile,
  });
});

// 更新用户资料
router.patch('/:userId', (req: Request, res: Response) => {
  const { userId } = req.params;
  const updates = req.body;

  let profile = userProfiles.get(userId);

  if (!profile) {
    profile = {
      userId,
      userType: null,
      dietPattern: null,
      primaryGoal: null,
      activityLevel: null,
      skipCount: {
        userType: 0,
        healthGoal: 0,
        activityLevel: 0,
        dietPattern: 0,
      },
    };
  }

  // 映射请求字段到内部字段
  if (updates.user_type !== undefined) {
    profile.userType = updates.user_type;
  }
  if (updates.diet_pattern !== undefined) {
    profile.dietPattern = updates.diet_pattern;
  }
  if (updates.primary_goal !== undefined) {
    profile.primaryGoal = updates.primary_goal;
  }
  if (updates.activity_level !== undefined) {
    profile.activityLevel = updates.activity_level;
  }

  userProfiles.set(userId, profile);

  res.json({
    success: true,
    data: profile,
  });
});

// 重置用户资料
router.post('/:userId/reset', (req: Request, res: Response) => {
  const { userId } = req.params;

  const profile: UserProfile = {
    userId,
    userType: null,
    dietPattern: null,
    primaryGoal: null,
    activityLevel: null,
    skipCount: {
      userType: 0,
      healthGoal: 0,
      activityLevel: 0,
      dietPattern: 0,
    },
  };

  userProfiles.set(userId, profile);

  res.json({
    success: true,
    data: profile,
  });
});

// 增加跳过计数
router.post('/:userId/skip/:field', (req: Request, res: Response) => {
  const { userId, field } = req.params;

  const profile = userProfiles.get(userId);

  if (!profile) {
    res.status(404).json({
      success: false,
      error: '用户不存在',
    });
    return;
  }

  const fieldMapping: Record<string, keyof UserProfile['skipCount']> = {
    userType: 'userType',
    healthGoal: 'healthGoal',
    activityLevel: 'activityLevel',
    dietPattern: 'dietPattern',
  };

  const skipField = fieldMapping[field];
  if (skipField && profile.skipCount) {
    profile.skipCount[skipField]++;
    userProfiles.set(userId, profile);
  }

  res.json({
    success: true,
    data: profile,
  });
});

export default router;
