import { Router, Request, Response } from 'express';
import { db } from '../config/database';
import { knowledgeService } from '../services/knowledge/KnowledgeService';

const router = Router();

/**
 * 获取产品列表
 * GET /api/products
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category } = req.query;
    console.log('获取产品列表请求, category:', category);

    let sql = `
      SELECT
        id,
        name,
        description,
        category,
        thumbnail,
        features
      FROM products
      WHERE is_active = true
    `;
    const params: any[] = [];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    sql += ' ORDER BY sort_order ASC, created_at DESC';

    const products = await db.query(sql, params);
    console.log('查询到产品数量:', products.length);

    res.json({
      success: true,
      data: products.map((p: any) => ({
        ...p,
        features: typeof p.features === 'string' ? JSON.parse(p.features) : p.features,
      })),
    });
  } catch (error: any) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'PRODUCTS_ERROR' },
    });
  }
});

/**
 * 搜索产品知识
 * GET /api/products/knowledge/search
 * 注意：此路由必须在 /:productId 之前定义
 */
router.get('/knowledge/search', async (req: Request, res: Response) => {
  try {
    const { query, productId, limit } = req.query;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        success: false,
        error: { message: 'Query is required', code: 'INVALID_QUERY' },
      });
    }

    const results = await knowledgeService.search(
      query,
      parseInt(limit as string) || 5,
      productId as string
    );

    res.json({
      success: true,
      data: results,
    });
  } catch (error: any) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'SEARCH_ERROR' },
    });
  }
});

/**
 * 获取热门知识
 * GET /api/products/knowledge/hot
 * 注意：此路由必须在 /:productId 之前定义
 */
router.get('/knowledge/hot', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const results = await knowledgeService.getHotKnowledge(limit);

    res.json({
      success: true,
      data: results,
    });
  } catch (error: any) {
    console.error('Hot knowledge error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'HOT_KNOWLEDGE_ERROR' },
    });
  }
});

/**
 * 获取产品分类列表
 * GET /api/products/meta/categories
 * 注意：此路由必须在 /:productId 之前定义
 */
router.get('/meta/categories', async (req: Request, res: Response) => {
  try {
    const categories = await db.query(`
      SELECT DISTINCT category
      FROM products
      WHERE is_active = true AND category IS NOT NULL
      ORDER BY category
    `);

    res.json({
      success: true,
      data: categories.map((c: any) => c.category),
    });
  } catch (error: any) {
    console.error('Categories error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'CATEGORIES_ERROR' },
    });
  }
});

/**
 * 获取产品详情
 * GET /api/products/:productId
 * 注意：此路由必须放在所有特定路由之后
 */
router.get('/:productId', async (req: Request, res: Response) => {
  try {
    const { productId } = req.params;

    const product = await db.queryOne(`
      SELECT
        id,
        name,
        description,
        category,
        thumbnail,
        media,
        features
      FROM products
      WHERE id = ?
    `, [productId]);

    if (!product) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found', code: 'NOT_FOUND' },
      });
    }

    // 获取产品知识
    const knowledge = await knowledgeService.getByProductId(productId);

    res.json({
      success: true,
      data: {
        ...product,
        media: typeof product.media === 'string' ? JSON.parse(product.media) : product.media,
        features: typeof product.features === 'string' ? JSON.parse(product.features) : product.features,
        knowledge,
      },
    });
  } catch (error: any) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'PRODUCT_ERROR' },
    });
  }
});

export default router;
