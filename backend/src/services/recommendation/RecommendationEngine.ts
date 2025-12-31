import { db } from '../../config/database';
import { behaviorAnalyzer } from '../analytics/BehaviorAnalyzer';
import { knowledgeService } from '../knowledge/KnowledgeService';

/**
 * 智能推荐引擎
 */
export class RecommendationEngine {
  /**
   * 生成个性化推荐
   */
  async generateRecommendations(
    sessionId: string,
    limit: number = 3
  ): Promise<Array<{
    productId: string;
    productName: string;
    reason: string;
    score: number;
  }>> {
    // 1. 分析访客兴趣
    const interests = await behaviorAnalyzer.analyzeInterests(sessionId);

    // 2. 获取访客类型
    const session = await db.queryOne(`
      SELECT visitor_type
      FROM visitor_sessions
      WHERE session_id = ?
    `, [sessionId]);

    // 3. 基于协同过滤的推荐
    const collaborativeRecs = await this.collaborativeFiltering(
      session?.visitor_type || 'customer',
      interests.interestedProducts
    );

    // 4. 基于内容的推荐
    const contentRecs = await this.contentBasedFiltering(interests.topKeywords);

    // 5. 融合推荐结果
    return this.mergeRecommendations(collaborativeRecs, contentRecs, limit);
  }

  /**
   * 协同过滤推荐
   */
  private async collaborativeFiltering(
    visitorType: string,
    viewedProducts: string[]
  ): Promise<Array<{
    productId: string;
    productName: string;
    score: number;
    source: string;
  }>> {
    if (viewedProducts.length === 0) {
      // 返回热门产品
      const popular = await db.query(`
        SELECT
          p.id as productId,
          p.name as productName,
          COUNT(*) as popularity
        FROM behavior_analytics ba
        JOIN products p ON ba.product_id = p.id
        WHERE p.is_active = true
        GROUP BY p.id, p.name
        ORDER BY popularity DESC
        LIMIT 10
      `);

      return popular.map((r: any) => ({
        productId: r.productId,
        productName: r.productName,
        score: r.popularity,
        source: 'popular',
      }));
    }

    // 查找相似访客喜欢的产品
    const placeholders = viewedProducts.map(() => '?').join(',');
    const results = await db.query(`
      SELECT
        ba.product_id as productId,
        p.name as productName,
        COUNT(*) as popularity
      FROM behavior_analytics ba
      JOIN visitor_sessions vs ON ba.session_id = vs.session_id
      JOIN products p ON ba.product_id = p.id
      WHERE vs.visitor_type = ?
        AND ba.product_id NOT IN (${placeholders})
        AND ba.duration_seconds > 60
        AND p.is_active = true
      GROUP BY ba.product_id, p.name
      ORDER BY popularity DESC
      LIMIT 10
    `, [visitorType, ...viewedProducts]);

    return results.map((r: any) => ({
      productId: r.productId,
      productName: r.productName,
      score: r.popularity,
      source: 'collaborative',
    }));
  }

  /**
   * 基于内容的推荐
   */
  private async contentBasedFiltering(
    keywords: string[]
  ): Promise<Array<{
    productId: string;
    productName: string;
    score: number;
    source: string;
  }>> {
    if (keywords.length === 0) return [];

    const keywordStr = keywords.join(' ');
    const results = await db.query(`
      SELECT
        pk.product_id as productId,
        pk.product_name as productName,
        MATCH(pk.keywords, pk.content) AGAINST(? IN NATURAL LANGUAGE MODE) as relevance
      FROM product_knowledge pk
      JOIN products p ON pk.product_id = p.id
      WHERE MATCH(pk.keywords, pk.content) AGAINST(? IN NATURAL LANGUAGE MODE)
        AND p.is_active = true
      GROUP BY pk.product_id, pk.product_name
      ORDER BY relevance DESC
      LIMIT 10
    `, [keywordStr, keywordStr]);

    return results.map((r: any) => ({
      productId: r.productId,
      productName: r.productName,
      score: r.relevance,
      source: 'content',
    }));
  }

  /**
   * 融合推荐结果
   */
  private mergeRecommendations(
    collab: any[],
    content: any[],
    limit: number
  ): Array<{
    productId: string;
    productName: string;
    reason: string;
    score: number;
  }> {
    const scoreMap = new Map<string, {
      productId: string;
      productName: string;
      finalScore: number;
      reason: string;
    }>();

    // 协同过滤权重0.6
    collab.forEach(r => {
      scoreMap.set(r.productId, {
        productId: r.productId,
        productName: r.productName,
        finalScore: r.score * 0.6,
        reason: r.source === 'popular' ? '热门产品' : '同类访客也关注了这个产品',
      });
    });

    // 内容推荐权重0.4
    content.forEach(r => {
      const existing = scoreMap.get(r.productId);
      if (existing) {
        existing.finalScore += r.score * 0.4;
        existing.reason = '基于您的浏览偏好';
      } else {
        scoreMap.set(r.productId, {
          productId: r.productId,
          productName: r.productName,
          finalScore: r.score * 0.4,
          reason: '与您关注的内容相关',
        });
      }
    });

    return Array.from(scoreMap.values())
      .sort((a, b) => b.finalScore - a.finalScore)
      .slice(0, limit)
      .map(item => ({
        productId: item.productId,
        productName: item.productName,
        reason: item.reason,
        score: item.finalScore,
      }));
  }
}

export const recommendationEngine = new RecommendationEngine();
export default recommendationEngine;
