import { db } from '../../config/database';
import { redis } from '../../config/redis';
import { LLMProviderConfig, ScenarioType, ComplexityLevel } from './types';

/**
 * LLM智能调度器
 * 根据场景、复杂度和供应商状态选择最优供应商
 */
export class LLMScheduler {
  private cachedProviders: LLMProviderConfig[] = [];
  private lastCacheTime: number = 0;
  private cacheValidDuration: number = 60000; // 1分钟缓存

  /**
   * 获取所有激活的供应商
   */
  async getActiveProviders(): Promise<LLMProviderConfig[]> {
    const now = Date.now();

    // 使用缓存
    if (this.cachedProviders.length > 0 && now - this.lastCacheTime < this.cacheValidDuration) {
      return this.cachedProviders;
    }

    const rows = await db.query(`
      SELECT
        id, provider_name as providerName, api_url as apiUrl,
        api_key as apiKey, model_name as modelName, priority,
        scenario_tags as scenarioTags, max_tokens as maxTokens,
        temperature, is_active as isActive,
        cost_per_1k_tokens as costPer1kTokens,
        rate_limit_per_minute as rateLimitPerMinute,
        timeout_seconds as timeoutSeconds
      FROM llm_providers
      WHERE is_active = true
      ORDER BY priority ASC
    `);

    this.cachedProviders = rows.map((row: any) => ({
      ...row,
      scenarioTags: typeof row.scenarioTags === 'string'
        ? JSON.parse(row.scenarioTags)
        : row.scenarioTags || [],
    }));
    this.lastCacheTime = now;

    return this.cachedProviders;
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cachedProviders = [];
    this.lastCacheTime = 0;
  }

  /**
   * 根据场景和复杂度选择最优供应商
   */
  async selectProvider(
    scenario: ScenarioType,
    complexity: ComplexityLevel,
    sessionId: string
  ): Promise<LLMProviderConfig> {
    // 1. 获取所有激活的供应商
    const providers = await this.getActiveProviders();

    if (providers.length === 0) {
      throw new Error('No active LLM providers available');
    }

    // 2. 按场景筛选
    let candidates = providers.filter(p =>
      p.scenarioTags.includes(scenario) || p.scenarioTags.length === 0
    );

    if (candidates.length === 0) {
      candidates = providers;
    }

    // 3. 按复杂度筛选
    candidates = this.filterByComplexity(candidates, complexity);

    // 4. 检查健康状态和限流
    for (const provider of candidates) {
      if (await this.checkAvailability(provider)) {
        console.log(`Selected LLM provider: ${provider.providerName}`);
        return provider;
      }
    }

    // 5. 降级：返回第一个供应商
    console.warn('All providers unavailable, using fallback');
    return providers[0];
  }

  /**
   * 按复杂度筛选供应商
   */
  private filterByComplexity(
    providers: LLMProviderConfig[],
    complexity: ComplexityLevel
  ): LLMProviderConfig[] {
    switch (complexity) {
      case 'simple':
        // 简单问题优先使用低成本模型
        return providers
          .filter(p => p.costPer1kTokens < 0.01)
          .sort((a, b) => a.priority - b.priority);

      case 'complex':
        // 复杂问题使用高性能模型
        const highEndModels = ['gpt-4', 'claude', 'qwen-max', 'glm-4'];
        const filtered = providers.filter(p =>
          highEndModels.some(m => p.modelName.toLowerCase().includes(m))
        );
        return filtered.length > 0
          ? filtered.sort((a, b) => a.priority - b.priority)
          : providers;

      default:
        // 中等复杂度按优先级排序
        return providers.sort((a, b) => a.priority - b.priority);
    }
  }

  /**
   * 检查供应商可用性
   */
  private async checkAvailability(provider: LLMProviderConfig): Promise<boolean> {
    try {
      // 检查健康状态
      const healthKey = `llm:health:${provider.id}`;
      const health = await redis.get(healthKey);
      if (health === 'down') {
        return false;
      }

      // 检查限流
      const currentMinute = Math.floor(Date.now() / 60000);
      const callCountKey = `llm:calls:${provider.id}:${currentMinute}`;
      const callCountStr = await redis.get(callCountKey);
      const callCount = callCountStr ? parseInt(callCountStr, 10) : 0;

      if (callCount >= provider.rateLimitPerMinute) {
        console.warn(`Provider ${provider.providerName} rate limit exceeded`);
        return false;
      }

      return true;
    } catch {
      // Redis错误时默认可用
      return true;
    }
  }

  /**
   * 记录调用计数
   */
  async recordCall(providerId: number): Promise<void> {
    try {
      const currentMinute = Math.floor(Date.now() / 60000);
      const callCountKey = `llm:calls:${providerId}:${currentMinute}`;
      await redis.incr(callCountKey);
      await redis.expire(callCountKey, 120); // 2分钟过期
    } catch (error) {
      console.error('Failed to record call count:', error);
    }
  }

  /**
   * 更新健康状态
   */
  async updateHealth(providerId: number, healthy: boolean): Promise<void> {
    try {
      const healthKey = `llm:health:${providerId}`;
      await redis.set(healthKey, healthy ? 'healthy' : 'down', 30);
    } catch (error) {
      console.error('Failed to update health status:', error);
    }
  }

  /**
   * 分析问题复杂度
   */
  analyzeComplexity(userMessage: string): ComplexityLevel {
    const messageLength = userMessage.length;
    const hasComplexKeywords = /为什么|怎么|如何|原理|对比|分析|方案|设计|实现|架构|解释/.test(userMessage);
    const hasMultipleQuestions = (userMessage.match(/？|\?/g) || []).length > 1;

    if (messageLength > 200 || hasComplexKeywords || hasMultipleQuestions) {
      return 'complex';
    } else if (messageLength > 50) {
      return 'medium';
    } else {
      return 'simple';
    }
  }

  /**
   * 获取默认供应商
   */
  async getDefaultProvider(): Promise<LLMProviderConfig> {
    const providers = await this.getActiveProviders();
    if (providers.length === 0) {
      throw new Error('No active LLM providers available');
    }
    return providers[0];
  }
}

export const llmScheduler = new LLMScheduler();
export default llmScheduler;
