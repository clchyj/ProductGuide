import { Router, Request, Response } from 'express';
import { db } from '../../config/database';
import { behaviorAnalyzer } from '../../services/analytics/BehaviorAnalyzer';

const router = Router();

/**
 * 获取访客列表
 * GET /api/admin/visitors
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      visitorType,
      leadLevel,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    let sql = `
      SELECT
        session_id as sessionId,
        visitor_type as visitorType,
        visitor_name as visitorName,
        visitor_company as visitorCompany,
        contact_phone as contactPhone,
        contact_email as contactEmail,
        start_time as startTime,
        end_time as endTime,
        duration_seconds as duration,
        interaction_count as interactionCount,
        interested_products as interestedProducts,
        lead_score as leadScore,
        lead_level as leadLevel,
        emotion_trend as emotionTrend,
        conversion_status as conversionStatus
      FROM visitor_sessions
      WHERE 1=1
    `;
    const params: any[] = [];

    if (visitorType) {
      sql += ' AND visitor_type = ?';
      params.push(visitorType);
    }

    if (leadLevel) {
      sql += ' AND lead_level = ?';
      params.push(leadLevel);
    }

    if (startDate) {
      sql += ' AND start_time >= ?';
      params.push(startDate);
    }

    if (endDate) {
      sql += ' AND start_time <= ?';
      params.push(endDate);
    }

    // 获取总数
    const countSql = sql.replace(/SELECT[\s\S]+FROM/, 'SELECT COUNT(*) as total FROM');
    const countResult = await db.queryOne(countSql, params);
    const total = countResult?.total || 0;

    // 分页
    sql += ' ORDER BY start_time DESC LIMIT ? OFFSET ?';
    params.push(Number(pageSize), (Number(page) - 1) * Number(pageSize));

    const visitors = await db.query(sql, params);

    res.json({
      success: true,
      data: {
        list: visitors.map((v: any) => ({
          ...v,
          interestedProducts: typeof v.interestedProducts === 'string'
            ? JSON.parse(v.interestedProducts)
            : v.interestedProducts,
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      },
    });
  } catch (error: any) {
    console.error('Get visitors error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'VISITORS_ERROR' },
    });
  }
});

/**
 * 获取访客详情
 * GET /api/admin/visitors/:sessionId
 */
router.get('/:sessionId', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;

    const session = await db.queryOne(`
      SELECT *
      FROM visitor_sessions
      WHERE session_id = ?
    `, [sessionId]);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: { message: 'Session not found', code: 'NOT_FOUND' },
      });
    }

    const dialogues = await db.query(`
      SELECT
        id,
        turn_number as turnNumber,
        speaker,
        message_type as messageType,
        content,
        emotion,
        intent,
        created_at as createdAt
      FROM dialogue_history
      WHERE session_id = ?
      ORDER BY turn_number ASC
    `, [sessionId]);

    const behaviors = await db.query(`
      SELECT
        id,
        product_id as productId,
        action_type as actionType,
        action_detail as actionDetail,
        duration_seconds as duration,
        timestamp
      FROM behavior_analytics
      WHERE session_id = ?
      ORDER BY timestamp ASC
    `, [sessionId]);

    const interests = await behaviorAnalyzer.analyzeInterests(sessionId);

    res.json({
      success: true,
      data: {
        session: {
          ...session,
          interestedProducts: typeof session.interested_products === 'string'
            ? JSON.parse(session.interested_products)
            : session.interested_products,
          questionsAsked: typeof session.questions_asked === 'string'
            ? JSON.parse(session.questions_asked)
            : session.questions_asked,
        },
        dialogues,
        behaviors: behaviors.map((b: any) => ({
          ...b,
          actionDetail: typeof b.actionDetail === 'string'
            ? JSON.parse(b.actionDetail)
            : b.actionDetail,
        })),
        interests,
      },
    });
  } catch (error: any) {
    console.error('Get visitor detail error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'VISITOR_DETAIL_ERROR' },
    });
  }
});

/**
 * 更新访客信息
 * PUT /api/admin/visitors/:sessionId
 */
router.put('/:sessionId', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const {
      visitorName,
      visitorCompany,
      contactPhone,
      contactEmail,
      contactWechat,
      conversionStatus,
      notes,
    } = req.body;

    const updateData: any = {};
    if (visitorName !== undefined) updateData.visitor_name = visitorName;
    if (visitorCompany !== undefined) updateData.visitor_company = visitorCompany;
    if (contactPhone !== undefined) updateData.contact_phone = contactPhone;
    if (contactEmail !== undefined) updateData.contact_email = contactEmail;
    if (contactWechat !== undefined) updateData.contact_wechat = contactWechat;
    if (conversionStatus !== undefined) updateData.conversion_status = conversionStatus;
    if (notes !== undefined) updateData.notes = notes;

    await db.update('visitor_sessions', updateData, 'session_id = ?', [sessionId]);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update visitor error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_VISITOR_ERROR' },
    });
  }
});

/**
 * 获取访客统计
 * GET /api/admin/visitors/stats/summary
 */
router.get('/stats/summary', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const stats = await behaviorAnalyzer.getVisitorStats(start, end);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error('Visitor stats error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'STATS_ERROR' },
    });
  }
});

export default router;
