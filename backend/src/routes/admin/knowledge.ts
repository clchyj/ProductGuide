import { Router, Request, Response } from 'express';
import { knowledgeService } from '../../services/knowledge/KnowledgeService';
import { db } from '../../config/database';

const router = Router();

/**
 * 获取知识列表
 * GET /api/admin/knowledge
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { productId, contentType, keyword, page = 1, pageSize = 20 } = req.query;

    let sql = `
      SELECT
        id,
        product_id as productId,
        product_name as productName,
        content_type as contentType,
        title,
        content,
        keywords,
        priority,
        view_count as viewCount,
        created_at as createdAt,
        last_updated as lastUpdated
      FROM product_knowledge
      WHERE 1=1
    `;
    const params: any[] = [];

    if (productId) {
      sql += ' AND product_id = ?';
      params.push(productId);
    }

    if (contentType) {
      sql += ' AND content_type = ?';
      params.push(contentType);
    }

    if (keyword) {
      sql += ' AND (title LIKE ? OR content LIKE ? OR keywords LIKE ?)';
      const keywordParam = `%${keyword}%`;
      params.push(keywordParam, keywordParam, keywordParam);
    }

    // 获取总数
    const countSql = sql.replace(/SELECT[\s\S]+FROM/, 'SELECT COUNT(*) as total FROM');
    const countResult = await db.queryOne(countSql, params);
    const total = countResult?.total || 0;

    // 分页
    sql += ' ORDER BY priority DESC, view_count DESC LIMIT ? OFFSET ?';
    params.push(Number(pageSize), (Number(page) - 1) * Number(pageSize));

    const knowledge = await db.query(sql, params);

    res.json({
      success: true,
      data: {
        list: knowledge,
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      },
    });
  } catch (error: any) {
    console.error('Get knowledge error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'KNOWLEDGE_ERROR' },
    });
  }
});

/**
 * 添加知识
 * POST /api/admin/knowledge
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { productId, productName, contentType, title, content, keywords, priority } = req.body;

    const id = await knowledgeService.create({
      productId,
      productName,
      contentType,
      title,
      content,
      keywords: Array.isArray(keywords) ? keywords.join(',') : keywords,
      priority,
    });

    res.json({ success: true, data: { id } });
  } catch (error: any) {
    console.error('Add knowledge error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'ADD_KNOWLEDGE_ERROR' },
    });
  }
});

/**
 * 更新知识
 * PUT /api/admin/knowledge/:id
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, content, keywords, priority } = req.body;

    await knowledgeService.update(Number(id), {
      title,
      content,
      keywords: Array.isArray(keywords) ? keywords.join(',') : keywords,
      priority,
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update knowledge error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_KNOWLEDGE_ERROR' },
    });
  }
});

/**
 * 删除知识
 * DELETE /api/admin/knowledge/:id
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await knowledgeService.delete(Number(id));

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete knowledge error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'DELETE_KNOWLEDGE_ERROR' },
    });
  }
});

/**
 * 测试搜索
 * POST /api/admin/knowledge/test-search
 */
router.post('/test-search', async (req: Request, res: Response) => {
  try {
    const { query, productId, limit } = req.body;

    const results = await knowledgeService.search(query, limit || 5, productId);

    res.json({
      success: true,
      data: results,
    });
  } catch (error: any) {
    console.error('Test search error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'SEARCH_ERROR' },
    });
  }
});

/**
 * 获取内容类型列表
 * GET /api/admin/knowledge/content-types
 */
router.get('/meta/content-types', async (req: Request, res: Response) => {
  res.json({
    success: true,
    data: [
      { value: 'intro', label: '产品介绍' },
      { value: 'feature', label: '功能特点' },
      { value: 'case', label: '客户案例' },
      { value: 'faq', label: '常见问题' },
      { value: 'technical', label: '技术文档' },
      { value: 'price', label: '价格方案' },
    ],
  });
});

export default router;
