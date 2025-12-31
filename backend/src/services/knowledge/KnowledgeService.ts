import { db } from '../../config/database';
import { redis } from '../../config/redis';

/**
 * 知识库服务
 * 提供产品知识检索功能
 */
export class KnowledgeService {
  /**
   * 混合检索：关键词 + 全文检索
   */
  async search(
    query: string,
    topK: number = 5,
    productId?: string
  ): Promise<Array<{
    id: number;
    title: string;
    content: string;
    productId: string;
    productName: string;
    contentType: string;
    score: number;
  }>> {
    // 构建查询条件
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (productId) {
      whereClause += ' AND product_id = ?';
      params.push(productId);
    }

    // 使用MySQL全文检索
    const sql = `
      SELECT
        id,
        product_id as productId,
        product_name as productName,
        content_type as contentType,
        title,
        content,
        MATCH(content, title, keywords) AGAINST(? IN NATURAL LANGUAGE MODE) as score
      FROM product_knowledge
      ${whereClause}
      AND MATCH(content, title, keywords) AGAINST(? IN NATURAL LANGUAGE MODE)
      ORDER BY score DESC
      LIMIT ?
    `;

    const results = await db.query(sql, [query, query, ...params, topK * 2]);

    // 如果全文检索结果不够，使用LIKE查询补充
    if (results.length < topK) {
      const keywords = this.extractKeywords(query);
      const likeConditions = keywords.map(() => '(content LIKE ? OR title LIKE ? OR keywords LIKE ?)').join(' OR ');
      const likeParams = keywords.flatMap(k => [`%${k}%`, `%${k}%`, `%${k}%`]);

      const supplementSql = `
        SELECT
          id,
          product_id as productId,
          product_name as productName,
          content_type as contentType,
          title,
          content,
          1 as score
        FROM product_knowledge
        ${whereClause}
        ${keywords.length > 0 ? `AND (${likeConditions})` : ''}
        ORDER BY priority DESC, view_count DESC
        LIMIT ?
      `;

      const supplementResults = await db.query(supplementSql, [...params, ...likeParams, topK]);

      // 合并结果，去重
      const existingIds = new Set(results.map((r: any) => r.id));
      for (const item of supplementResults) {
        if (!existingIds.has(item.id)) {
          results.push(item);
          existingIds.add(item.id);
        }
      }
    }

    // 更新浏览计数
    const ids = results.slice(0, topK).map((r: any) => r.id);
    if (ids.length > 0) {
      await this.incrementViewCount(ids);
    }

    return results.slice(0, topK);
  }

  /**
   * 按产品ID获取知识
   */
  async getByProductId(
    productId: string,
    contentType?: string
  ): Promise<any[]> {
    let sql = `
      SELECT
        id,
        product_id as productId,
        product_name as productName,
        content_type as contentType,
        title,
        content,
        keywords
      FROM product_knowledge
      WHERE product_id = ?
    `;
    const params: any[] = [productId];

    if (contentType) {
      sql += ' AND content_type = ?';
      params.push(contentType);
    }

    sql += ' ORDER BY priority DESC, view_count DESC';

    return await db.query(sql, params);
  }

  /**
   * 获取热门知识点
   */
  async getHotKnowledge(limit: number = 10): Promise<any[]> {
    // 尝试从缓存获取
    const cacheKey = 'knowledge:hot';
    const cached = await redis.getJson(cacheKey);
    if (cached) {
      return cached;
    }

    const results = await db.query(`
      SELECT
        id,
        product_id as productId,
        product_name as productName,
        title,
        view_count as viewCount
      FROM product_knowledge
      ORDER BY view_count DESC
      LIMIT ?
    `, [limit]);

    // 缓存1小时
    await redis.setJson(cacheKey, results, 3600);

    return results;
  }

  /**
   * 创建知识条目
   */
  async create(data: {
    productId: string;
    productName?: string;
    contentType: string;
    title: string;
    content: string;
    keywords?: string;
    priority?: number;
  }): Promise<number> {
    return await db.insert('product_knowledge', {
      product_id: data.productId,
      product_name: data.productName || '',
      content_type: data.contentType,
      title: data.title,
      content: data.content,
      keywords: data.keywords || '',
      priority: data.priority || 5,
    });
  }

  /**
   * 更新知识条目
   */
  async update(id: number, data: {
    title?: string;
    content?: string;
    keywords?: string;
    priority?: number;
  }): Promise<number> {
    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.content !== undefined) updateData.content = data.content;
    if (data.keywords !== undefined) updateData.keywords = data.keywords;
    if (data.priority !== undefined) updateData.priority = data.priority;

    return await db.update('product_knowledge', updateData, 'id = ?', [id]);
  }

  /**
   * 删除知识条目
   */
  async delete(id: number): Promise<number> {
    return await db.delete('product_knowledge', 'id = ?', [id]);
  }

  /**
   * 提取关键词
   */
  private extractKeywords(text: string): string[] {
    // 简单的分词实现，移除常见停用词
    const stopWords = new Set(['的', '是', '在', '有', '和', '了', '我', '你', '他', '她', '它', '这', '那', '什么', '怎么', '为什么', '哪', '吗', '呢', '啊', '吧', '嘛', '一个', '一些']);

    return text
      .split(/[\s,，。！？!?、；;：:]+/)
      .filter(word => word.length > 1 && !stopWords.has(word))
      .slice(0, 5);
  }

  /**
   * 增加浏览计数
   */
  private async incrementViewCount(ids: number[]): Promise<void> {
    if (ids.length === 0) return;

    const placeholders = ids.map(() => '?').join(',');
    await db.query(`
      UPDATE product_knowledge
      SET view_count = view_count + 1
      WHERE id IN (${placeholders})
    `, ids);
  }
}

export const knowledgeService = new KnowledgeService();
export default knowledgeService;
