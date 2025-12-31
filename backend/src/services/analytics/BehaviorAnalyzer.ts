import { db } from '../../config/database';
import { redis } from '../../config/redis';

/**
 * 访客行为分析服务
 */
export class BehaviorAnalyzer {
  /**
   * 记录访客行为
   */
  async trackBehavior(
    sessionId: string,
    action: {
      type: 'view' | 'ask' | 'stay' | 'interact';
      productId?: string;
      detail: any;
      duration?: number;
    }
  ): Promise<void> {
    await db.insert('behavior_analytics', {
      session_id: sessionId,
      product_id: action.productId || null,
      action_type: action.type,
      action_detail: JSON.stringify(action.detail),
      duration_seconds: action.duration || 0,
    });

    // 实时更新访客画像
    await this.updateVisitorProfile(sessionId);
  }

  /**
   * 分析访客兴趣
   */
  async analyzeInterests(sessionId: string): Promise<{
    interestedProducts: string[];
    topKeywords: string[];
    emotionTrend: string;
  }> {
    // 1. 统计产品浏览时长
    const productStats = await db.query(`
      SELECT
        product_id,
        SUM(duration_seconds) as total_duration,
        COUNT(*) as interaction_count
      FROM behavior_analytics
      WHERE session_id = ? AND product_id IS NOT NULL
      GROUP BY product_id
      ORDER BY total_duration DESC
    `, [sessionId]);

    // 2. 提取提问关键词
    const dialogues = await db.query(`
      SELECT content
      FROM dialogue_history
      WHERE session_id = ? AND speaker = 'visitor'
    `, [sessionId]);

    const allText = dialogues.map((d: any) => d.content).join(' ');
    const keywords = this.extractTopKeywords(allText, 10);

    // 3. 分析情绪趋势
    const emotions = await db.query(`
      SELECT emotion
      FROM dialogue_history
      WHERE session_id = ? AND emotion IS NOT NULL
      ORDER BY created_at
    `, [sessionId]);

    const emotionTrend = this.calculateEmotionTrend(
      emotions.map((e: any) => e.emotion)
    );

    return {
      interestedProducts: productStats.map((p: any) => p.product_id),
      topKeywords: keywords,
      emotionTrend,
    };
  }

  /**
   * 计算商机评分
   */
  async calculateLeadScore(sessionId: string): Promise<{
    score: number;
    level: 'A' | 'B' | 'C' | 'D';
    factors: Record<string, number>;
  }> {
    const interests = await this.analyzeInterests(sessionId);
    const session = await db.queryOne(`
      SELECT
        duration_seconds,
        interaction_count,
        contact_phone,
        contact_email,
        contact_wechat
      FROM visitor_sessions
      WHERE session_id = ?
    `, [sessionId]);

    if (!session) {
      return { score: 0, level: 'D', factors: {} };
    }

    const factors: Record<string, number> = {};
    let score = 0;

    // 参观时长（最高30分）
    if (session.duration_seconds > 600) {
      factors.duration = 30;
    } else if (session.duration_seconds > 300) {
      factors.duration = 20;
    } else if (session.duration_seconds > 120) {
      factors.duration = 10;
    } else {
      factors.duration = 5;
    }
    score += factors.duration;

    // 互动次数（最高20分）
    if (session.interaction_count > 20) {
      factors.interaction = 20;
    } else if (session.interaction_count > 10) {
      factors.interaction = 15;
    } else if (session.interaction_count > 5) {
      factors.interaction = 10;
    } else {
      factors.interaction = 5;
    }
    score += factors.interaction;

    // 产品兴趣度（最高25分）
    factors.productInterest = Math.min(interests.interestedProducts.length * 5, 25);
    score += factors.productInterest;

    // 情绪倾向（最高15分）
    if (interests.emotionTrend === 'positive') {
      factors.emotion = 15;
    } else if (interests.emotionTrend === 'neutral') {
      factors.emotion = 10;
    } else {
      factors.emotion = 5;
    }
    score += factors.emotion;

    // 留下联系方式（最高10分）
    const hasContact = session.contact_phone || session.contact_email || session.contact_wechat;
    factors.contact = hasContact ? 10 : 0;
    score += factors.contact;

    // 计算等级
    let level: 'A' | 'B' | 'C' | 'D';
    if (score >= 80) {
      level = 'A';
    } else if (score >= 60) {
      level = 'B';
    } else if (score >= 40) {
      level = 'C';
    } else {
      level = 'D';
    }

    // 更新数据库
    await db.update(
      'visitor_sessions',
      {
        lead_score: score,
        lead_level: level,
        emotion_trend: interests.emotionTrend,
      },
      'session_id = ?',
      [sessionId]
    );

    return { score, level, factors };
  }

  /**
   * 获取访客统计
   */
  async getVisitorStats(startDate: Date, endDate: Date): Promise<{
    totalVisitors: number;
    byType: Record<string, number>;
    byLeadLevel: Record<string, number>;
    avgDuration: number;
    avgInteractions: number;
  }> {
    const stats = await db.queryOne(`
      SELECT
        COUNT(*) as total,
        AVG(duration_seconds) as avgDuration,
        AVG(interaction_count) as avgInteractions
      FROM visitor_sessions
      WHERE start_time BETWEEN ? AND ?
    `, [startDate, endDate]);

    const byType = await db.query(`
      SELECT visitor_type, COUNT(*) as count
      FROM visitor_sessions
      WHERE start_time BETWEEN ? AND ?
      GROUP BY visitor_type
    `, [startDate, endDate]);

    const byLeadLevel = await db.query(`
      SELECT lead_level, COUNT(*) as count
      FROM visitor_sessions
      WHERE start_time BETWEEN ? AND ? AND lead_level IS NOT NULL
      GROUP BY lead_level
    `, [startDate, endDate]);

    return {
      totalVisitors: stats?.total || 0,
      byType: Object.fromEntries(byType.map((r: any) => [r.visitor_type || 'unknown', r.count])),
      byLeadLevel: Object.fromEntries(byLeadLevel.map((r: any) => [r.lead_level, r.count])),
      avgDuration: Math.round(stats?.avgDuration || 0),
      avgInteractions: Math.round(stats?.avgInteractions || 0),
    };
  }

  /**
   * 获取热门产品
   */
  async getTopProducts(limit: number = 10): Promise<Array<{
    productId: string;
    productName: string;
    viewCount: number;
    avgDuration: number;
  }>> {
    const results = await db.query(`
      SELECT
        ba.product_id as productId,
        p.name as productName,
        COUNT(*) as viewCount,
        AVG(ba.duration_seconds) as avgDuration
      FROM behavior_analytics ba
      LEFT JOIN products p ON ba.product_id = p.id
      WHERE ba.product_id IS NOT NULL
      GROUP BY ba.product_id, p.name
      ORDER BY viewCount DESC
      LIMIT ?
    `, [limit]);

    return results.map((r: any) => ({
      ...r,
      avgDuration: Math.round(r.avgDuration || 0),
    }));
  }

  /**
   * 更新访客画像
   */
  private async updateVisitorProfile(sessionId: string): Promise<void> {
    try {
      // 异步计算商机评分
      await this.calculateLeadScore(sessionId);
    } catch (error) {
      console.error('Failed to update visitor profile:', error);
    }
  }

  /**
   * 提取关键词
   */
  private extractTopKeywords(text: string, top: number = 10): string[] {
    const stopWords = new Set([
      '的', '是', '在', '有', '和', '了', '我', '你', '他', '她', '它',
      '这', '那', '什么', '怎么', '为什么', '哪', '吗', '呢', '啊', '吧',
      '一个', '一些', '可以', '能', '会', '要', '想', '请', '好', '对',
    ]);

    const words = text.split(/[\s,，。！？!?、；;：:""''（）【】]+/);
    const frequency = new Map<string, number>();

    words.forEach(word => {
      if (word.length > 1 && !stopWords.has(word)) {
        frequency.set(word, (frequency.get(word) || 0) + 1);
      }
    });

    return Array.from(frequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
      .map(([word]) => word);
  }

  /**
   * 计算情绪趋势
   */
  private calculateEmotionTrend(emotions: string[]): string {
    if (emotions.length === 0) return 'neutral';

    const positiveEmotions = ['positive', 'excited', 'happy', 'satisfied'];
    const negativeEmotions = ['negative', 'disappointed', 'angry', 'frustrated'];

    const positiveCount = emotions.filter(e => positiveEmotions.includes(e)).length;
    const negativeCount = emotions.filter(e => negativeEmotions.includes(e)).length;

    if (positiveCount > negativeCount * 1.5) return 'positive';
    if (negativeCount > positiveCount * 1.5) return 'negative';
    return 'neutral';
  }
}

export const behaviorAnalyzer = new BehaviorAnalyzer();
export default behaviorAnalyzer;
