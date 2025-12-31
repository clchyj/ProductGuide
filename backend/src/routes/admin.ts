import { Router } from 'express';
import authRouter from './admin/auth';
import llmRouter from './admin/llm';
import knowledgeRouter from './admin/knowledge';
import visitorsRouter from './admin/visitors';
import dashboardRouter from './admin/dashboard';
import settingsRouter from './admin/settings';

const router = Router();

// 管理后台路由
router.use('/auth', authRouter);
router.use('/llm', llmRouter);
router.use('/knowledge', knowledgeRouter);
router.use('/visitors', visitorsRouter);
router.use('/dashboard', dashboardRouter);
router.use('/settings', settingsRouter);

export default router;
