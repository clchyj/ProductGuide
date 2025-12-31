import { Router, Request, Response } from 'express';
import { db } from '../../config/database';
import { llmManager } from '../../services/llm/LLMManager';
import { llmScheduler } from '../../services/llm/LLMScheduler';

const router = Router();

/**
 * 获取LLM供应商列表
 * GET /api/admin/llm/providers
 */
router.get('/providers', async (req: Request, res: Response) => {
  try {
    const providers = await db.query(`
      SELECT
        id,
        provider_name as providerName,
        api_url as apiUrl,
        model_name as modelName,
        priority,
        scenario_tags as scenarioTags,
        max_tokens as maxTokens,
        temperature,
        is_active as isActive,
        cost_per_1k_tokens as costPer1kTokens,
        rate_limit_per_minute as rateLimitPerMinute,
        timeout_seconds as timeoutSeconds,
        created_at as createdAt,
        updated_at as updatedAt
      FROM llm_providers
      ORDER BY priority ASC
    `);

    // 获取今日调用统计
    const today = new Date().toISOString().split('T')[0];
    const stats = await db.query(`
      SELECT
        provider_id,
        COUNT(*) as todayCalls,
        SUM(cost) as todayCost,
        AVG(latency_ms) as avgLatency
      FROM llm_call_logs
      WHERE DATE(created_at) = ?
      GROUP BY provider_id
    `, [today]);

    const statsMap = new Map(stats.map((s: any) => [s.provider_id, s]));

    const result = providers.map((p: any) => {
      const stat = statsMap.get(p.id) || {};
      return {
        ...p,
        scenarioTags: typeof p.scenarioTags === 'string'
          ? JSON.parse(p.scenarioTags)
          : p.scenarioTags,
        todayCalls: stat.todayCalls || 0,
        todayCost: parseFloat(stat.todayCost) || 0,
        avgLatency: Math.round(stat.avgLatency) || 0,
      };
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    console.error('Get providers error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'PROVIDERS_ERROR' },
    });
  }
});

/**
 * 添加LLM供应商
 * POST /api/admin/llm/providers
 */
router.post('/providers', async (req: Request, res: Response) => {
  try {
    const {
      providerName,
      apiUrl,
      apiKey,
      modelName,
      priority,
      scenarioTags,
      maxTokens,
      temperature,
      costPer1kTokens,
      rateLimitPerMinute,
      timeoutSeconds,
    } = req.body;

    const id = await db.insert('llm_providers', {
      provider_name: providerName,
      api_url: apiUrl,
      api_key: apiKey,
      model_name: modelName,
      priority: priority || 5,
      scenario_tags: JSON.stringify(scenarioTags || []),
      max_tokens: maxTokens || 2000,
      temperature: temperature || 0.7,
      cost_per_1k_tokens: costPer1kTokens || 0,
      rate_limit_per_minute: rateLimitPerMinute || 60,
      timeout_seconds: timeoutSeconds || 30,
    });

    // 刷新适配器缓存
    await llmManager.refreshAdapters();

    res.json({ success: true, data: { id } });
  } catch (error: any) {
    console.error('Add provider error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'ADD_PROVIDER_ERROR' },
    });
  }
});

/**
 * 更新LLM供应商
 * PUT /api/admin/llm/providers/:id
 */
router.put('/providers/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData: any = {};

    const allowedFields = [
      'providerName', 'apiUrl', 'apiKey', 'modelName', 'priority',
      'scenarioTags', 'maxTokens', 'temperature', 'isActive',
      'costPer1kTokens', 'rateLimitPerMinute', 'timeoutSeconds',
    ];

    const fieldMapping: Record<string, string> = {
      providerName: 'provider_name',
      apiUrl: 'api_url',
      apiKey: 'api_key',
      modelName: 'model_name',
      scenarioTags: 'scenario_tags',
      maxTokens: 'max_tokens',
      isActive: 'is_active',
      costPer1kTokens: 'cost_per_1k_tokens',
      rateLimitPerMinute: 'rate_limit_per_minute',
      timeoutSeconds: 'timeout_seconds',
    };

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        const dbField = fieldMapping[field] || field;
        let value = req.body[field];
        if (field === 'scenarioTags') {
          value = JSON.stringify(value);
        }
        updateData[dbField] = value;
      }
    }

    await db.update('llm_providers', updateData, 'id = ?', [id]);

    // 刷新适配器缓存
    await llmManager.refreshAdapters();

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update provider error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_PROVIDER_ERROR' },
    });
  }
});

/**
 * 删除LLM供应商
 * DELETE /api/admin/llm/providers/:id
 */
router.delete('/providers/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await db.delete('llm_providers', 'id = ?', [id]);

    // 刷新适配器缓存
    await llmManager.refreshAdapters();

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete provider error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'DELETE_PROVIDER_ERROR' },
    });
  }
});

/**
 * 测试供应商连接
 * POST /api/admin/llm/providers/:id/test
 */
router.post('/providers/:id/test', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const result = await llmManager.testProvider(parseInt(id));

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Test provider error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'TEST_ERROR' },
    });
  }
});

/**
 * 测试供应商连接（通过body传id，前端配置页面使用）
 * POST /api/admin/llm/test
 */
router.post('/test', async (req: Request, res: Response) => {
  try {
    const { provider, apiKey, baseUrl, model } = req.body;

    // 直接测试连接（不需要数据库中已有记录）
    if (provider && apiKey) {
      const testResponse = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: 'user', content: '你好' }],
          max_tokens: 50,
        }),
      });

      if (testResponse.ok) {
        res.json({ success: true, message: '连接成功' });
      } else {
        const error = await testResponse.text();
        res.json({ success: false, message: `连接失败: ${error}` });
      }
      return;
    }

    // 通过id测试
    const { id } = req.body;
    const result = await llmManager.testProvider(id);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Test provider error:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

/**
 * 获取调用统计
 * GET /api/admin/llm/stats
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const stats = await db.query(`
      SELECT
        provider_name as providerName,
        COUNT(*) as calls,
        SUM(cost) as cost,
        AVG(latency_ms) as avgLatency,
        SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successCount,
        SUM(total_tokens) as totalTokens
      FROM llm_call_logs
      WHERE created_at BETWEEN ? AND ?
      GROUP BY provider_name
    `, [startDate, endDate]);

    const totals = await db.queryOne(`
      SELECT
        COUNT(*) as totalCalls,
        SUM(cost) as totalCost,
        SUM(total_tokens) as totalTokens
      FROM llm_call_logs
      WHERE created_at BETWEEN ? AND ?
    `, [startDate, endDate]);

    res.json({
      success: true,
      data: {
        totals: {
          totalCalls: totals?.totalCalls || 0,
          totalCost: parseFloat(totals?.totalCost) || 0,
          totalTokens: totals?.totalTokens || 0,
        },
        byProvider: stats.map((s: any) => ({
          ...s,
          cost: parseFloat(s.cost) || 0,
          avgLatency: Math.round(s.avgLatency) || 0,
          successRate: s.calls > 0 ? (s.successCount / s.calls * 100).toFixed(1) : 0,
        })),
      },
    });
  } catch (error: any) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'STATS_ERROR' },
    });
  }
});

export default router;
