import { Router, Request, Response } from 'express';
import { dialogueManager } from '../services/dialogue/DialogueManager';
import { behaviorAnalyzer } from '../services/analytics/BehaviorAnalyzer';
import { recommendationEngine } from '../services/recommendation/RecommendationEngine';

const router = Router();

/**
 * 创建会话
 * POST /api/sessions
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { visitorType } = req.body;
    const result = await dialogueManager.createSession(visitorType);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Create session error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'SESSION_CREATE_ERROR' },
    });
  }
});

/**
 * 发送消息
 * POST /api/sessions/:sessionId/message
 */
router.post('/:sessionId/message', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { message } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        success: false,
        error: { message: 'Message is required', code: 'INVALID_MESSAGE' },
      });
    }

    const result = await dialogueManager.handleMessage(sessionId, message);

    // 记录行为
    await behaviorAnalyzer.trackBehavior(sessionId, {
      type: 'ask',
      detail: { message },
    });

    // 通过Socket.IO推送
    const io = req.app.get('io');
    if (io) {
      io.to(sessionId).emit('assistant-response', result);
    }

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Message error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'MESSAGE_ERROR' },
    });
  }
});

/**
 * 获取推荐
 * GET /api/sessions/:sessionId/recommendations
 */
router.get('/:sessionId/recommendations', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const limit = parseInt(req.query.limit as string) || 3;

    const recommendations = await recommendationEngine.generateRecommendations(
      sessionId,
      limit
    );

    res.json({
      success: true,
      data: recommendations,
    });
  } catch (error: any) {
    console.error('Recommendations error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'RECOMMENDATIONS_ERROR' },
    });
  }
});

/**
 * 记录行为
 * POST /api/sessions/:sessionId/behavior
 */
router.post('/:sessionId/behavior', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { type, productId, detail, duration } = req.body;

    await behaviorAnalyzer.trackBehavior(sessionId, {
      type,
      productId,
      detail,
      duration,
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Behavior tracking error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'BEHAVIOR_ERROR' },
    });
  }
});

/**
 * 结束会话
 * DELETE /api/sessions/:sessionId
 */
router.delete('/:sessionId', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { feedback } = req.body;

    await dialogueManager.endSession(sessionId);

    // 计算最终商机评分
    const leadScore = await behaviorAnalyzer.calculateLeadScore(sessionId);

    res.json({
      success: true,
      data: { leadScore },
    });
  } catch (error: any) {
    console.error('End session error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'SESSION_END_ERROR' },
    });
  }
});

/**
 * 获取会话信息
 * GET /api/sessions/:sessionId
 */
router.get('/:sessionId', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;

    const interests = await behaviorAnalyzer.analyzeInterests(sessionId);
    const leadScore = await behaviorAnalyzer.calculateLeadScore(sessionId);

    res.json({
      success: true,
      data: {
        sessionId,
        interests,
        leadScore,
      },
    });
  } catch (error: any) {
    console.error('Get session error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'SESSION_GET_ERROR' },
    });
  }
});

export default router;
