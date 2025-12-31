import { Router } from 'express';
import authRouter from './auth';
import llmRouter from './llm';
import knowledgeRouter from './knowledge';
import visitorsRouter from './visitors';
import dashboardRouter from './dashboard';
import settingsRouter from './settings';

const router = Router();

// 管理后台路由
router.use('/auth', authRouter);
router.use('/llm', llmRouter);
router.use('/knowledge', knowledgeRouter);
router.use('/visitors', visitorsRouter);
router.use('/dashboard', dashboardRouter);
router.use('/settings', settingsRouter);

export default router;
