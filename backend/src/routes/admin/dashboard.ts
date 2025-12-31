import { Router, Request, Response } from 'express';
import { db } from '../../config/database';
import { behaviorAnalyzer } from '../../services/analytics/BehaviorAnalyzer';

const router = Router();

/**
 * 获取仪表盘数据
 * GET /api/admin/dashboard/stats
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // 今日访客数
    const todayVisitors = await db.queryOne(`
      SELECT COUNT(*) as count
      FROM visitor_sessions
      WHERE DATE(start_time) = ?
    `, [today]);

    // 昨日访客数
    const yesterdayVisitors = await db.queryOne(`
      SELECT COUNT(*) as count
      FROM visitor_sessions
      WHERE DATE(start_time) = ?
    `, [yesterday]);

    // 活跃会话数
    const activeSessions = await db.queryOne(`
      SELECT COUNT(*) as count
      FROM visitor_sessions
      WHERE end_time IS NULL AND start_time > DATE_SUB(NOW(), INTERVAL 2 HOUR)
    `);

    // 今日LLM调用
    const todayLLMCalls = await db.queryOne(`
      SELECT COUNT(*) as count, SUM(cost) as cost
      FROM llm_call_logs
      WHERE DATE(created_at) = ?
    `, [today]);

    // 昨日LLM调用
    const yesterdayLLMCalls = await db.queryOne(`
      SELECT COUNT(*) as count, SUM(cost) as cost
      FROM llm_call_logs
      WHERE DATE(created_at) = ?
    `, [yesterday]);

    // 近7天访客趋势
    const visitorTrend = await db.query(`
      SELECT
        DATE(start_time) as date,
        COUNT(*) as count
      FROM visitor_sessions
      WHERE start_time >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(start_time)
      ORDER BY date ASC
    `);

    // LLM供应商分布
    const llmDistribution = await db.query(`
      SELECT
        provider_name as name,
        COUNT(*) as value
      FROM llm_call_logs
      WHERE DATE(created_at) = ?
      GROUP BY provider_name
    `, [today]);

    // 热门产品
    const topProducts = await behaviorAnalyzer.getTopProducts(10);

    // 商机等级分布
    const leadDistribution = await db.query(`
      SELECT
        lead_level as name,
        COUNT(*) as value
      FROM visitor_sessions
      WHERE lead_level IS NOT NULL
        AND start_time >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY lead_level
    `);

    // 当前在线访客
    const activeVisitors = await db.query(`
      SELECT
        session_id as sessionId,
        visitor_type as visitorType,
        start_time as startTime,
        interaction_count as interactionCount,
        lead_score as leadScore
      FROM visitor_sessions
      WHERE end_time IS NULL
        AND start_time > DATE_SUB(NOW(), INTERVAL 2 HOUR)
      ORDER BY start_time DESC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: {
        todayVisitors: todayVisitors?.count || 0,
        visitorTrend: calculateTrend(todayVisitors?.count, yesterdayVisitors?.count),
        activeSessions: activeSessions?.count || 0,
        todayLLMCalls: todayLLMCalls?.count || 0,
        llmCallTrend: calculateTrend(todayLLMCalls?.count, yesterdayLLMCalls?.count),
        todayCost: parseFloat(todayLLMCalls?.cost) || 0,
        costTrend: calculateTrend(todayLLMCalls?.cost, yesterdayLLMCalls?.cost),
        visitorTrendData: visitorTrend,
        llmProviderDistribution: llmDistribution,
        topProducts,
        leadLevelDistribution: leadDistribution,
        activeVisitors,
      },
    });
  } catch (error: any) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'DASHBOARD_ERROR' },
    });
  }
});

/**
 * 获取实时统计
 * GET /api/admin/dashboard/realtime
 */
router.get('/realtime', async (req: Request, res: Response) => {
  try {
    const activeSessions = await db.queryOne(`
      SELECT COUNT(*) as count
      FROM visitor_sessions
      WHERE end_time IS NULL AND start_time > DATE_SUB(NOW(), INTERVAL 2 HOUR)
    `);

    const recentMessages = await db.query(`
      SELECT
        dh.session_id as sessionId,
        dh.speaker,
        dh.content,
        dh.created_at as timestamp
      FROM dialogue_history dh
      WHERE dh.created_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE)
      ORDER BY dh.created_at DESC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: {
        activeSessions: activeSessions?.count || 0,
        recentMessages,
      },
    });
  } catch (error: any) {
    console.error('Realtime stats error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'REALTIME_ERROR' },
    });
  }
});

function calculateTrend(current: number | undefined, previous: number | undefined): number {
  const curr = current || 0;
  const prev = previous || 0;
  if (prev === 0) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 100);
}

export default router;
