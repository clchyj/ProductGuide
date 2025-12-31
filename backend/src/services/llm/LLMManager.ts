import { db } from '../../config/database';
import { BaseLLMAdapter } from './adapters/BaseAdapter';
import { SiliconFlowAdapter } from './adapters/SiliconFlowAdapter';
import { ZhipuAdapter } from './adapters/ZhipuAdapter';
import { OpenAIAdapter } from './adapters/OpenAIAdapter';
import { DoubaoAdapter } from './adapters/DoubaoAdapter';
import { LLMScheduler, llmScheduler } from './LLMScheduler';
import {
  LLMProviderConfig,
  LLMRequest,
  LLMResponse,
  ScenarioType,
  LLMCallLog,
} from './types';

/**
 * LLM统一管理器
 * 提供统一的调用入口
 */
export class LLMManager {
  private adapters: Map<string, BaseLLMAdapter> = new Map();
  private scheduler: LLMScheduler;

  constructor() {
    this.scheduler = llmScheduler;
  }

  /**
   * 初始化适配器
   */
  async initialize(): Promise<void> {
    const providers = await this.scheduler.getActiveProviders();

    for (const provider of providers) {
      const adapter = this.createAdapter(provider);
      if (adapter) {
        this.adapters.set(provider.providerName, adapter);
      }
    }

    console.log(`LLM Manager initialized with ${this.adapters.size} adapters`);
  }

  /**
   * 创建适配器实例
   */
  private createAdapter(config: LLMProviderConfig): BaseLLMAdapter | null {
    const providerName = config.providerName.toLowerCase();

    switch (providerName) {
      case 'siliconflow':
        return new SiliconFlowAdapter(config);
      case 'zhipu':
        return new ZhipuAdapter(config);
      case 'openai':
        return new OpenAIAdapter(config);
      case 'doubao':
        return new DoubaoAdapter(config);
      default:
        // 默认使用OpenAI兼容格式
        return new SiliconFlowAdapter(config);
    }
  }

  /**
   * 刷新适配器
   */
  async refreshAdapters(): Promise<void> {
    this.adapters.clear();
    this.scheduler.clearCache();
    await this.initialize();
  }

  /**
   * 统一调用入口
   */
  async chat(
    messages: LLMRequest['messages'],
    scenario: ScenarioType,
    sessionId: string,
    options?: {
      temperature?: number;
      maxTokens?: number;
    }
  ): Promise<LLMResponse> {
    const startTime = Date.now();

    // 1. 分析复杂度
    const lastMessage = messages[messages.length - 1].content;
    const complexity = this.scheduler.analyzeComplexity(lastMessage);

    // 2. 选择供应商
    const provider = await this.scheduler.selectProvider(
      scenario,
      complexity,
      sessionId
    );

    // 3. 获取或创建适配器
    let adapter = this.adapters.get(provider.providerName);
    if (!adapter) {
      adapter = this.createAdapter(provider);
      if (adapter) {
        this.adapters.set(provider.providerName, adapter);
      }
    }

    if (!adapter) {
      throw new Error(`Adapter not found for ${provider.providerName}`);
    }

    // 4. 调用LLM
    let response: LLMResponse;
    let success = true;
    let errorMessage = '';

    try {
      response = await adapter.call({
        messages,
        temperature: options?.temperature,
        maxTokens: options?.maxTokens,
      });

      // 记录调用计数
      await this.scheduler.recordCall(provider.id);
      await this.scheduler.updateHealth(provider.id, true);
    } catch (error: any) {
      success = false;
      errorMessage = error.message;
      console.error(`LLM call failed for ${provider.providerName}:`, error);

      // 更新健康状态
      await this.scheduler.updateHealth(provider.id, false);

      // 尝试降级
      response = await this.fallbackCall(messages, scenario, sessionId);
    }

    // 5. 记录调用日志
    await this.logCall({
      sessionId,
      providerId: provider.id,
      providerName: provider.providerName,
      modelName: provider.modelName,
      scenario,
      inputText: lastMessage,
      outputText: response.content,
      inputTokens: response.tokens.input,
      outputTokens: response.tokens.output,
      totalTokens: response.tokens.total,
      cost: this.calculateCost(response.tokens.total, provider.costPer1kTokens),
      latency: response.latency,
      success,
      errorMessage,
    });

    return response;
  }

  /**
   * 流式调用
   */
  async *chatStream(
    messages: LLMRequest['messages'],
    scenario: ScenarioType,
    sessionId: string,
    options?: {
      temperature?: number;
      maxTokens?: number;
    }
  ): AsyncGenerator<string, void, unknown> {
    // 分析复杂度
    const lastMessage = messages[messages.length - 1].content;
    const complexity = this.scheduler.analyzeComplexity(lastMessage);

    // 选择供应商
    const provider = await this.scheduler.selectProvider(
      scenario,
      complexity,
      sessionId
    );

    // 获取适配器
    let adapter = this.adapters.get(provider.providerName);
    if (!adapter) {
      adapter = this.createAdapter(provider);
      if (adapter) {
        this.adapters.set(provider.providerName, adapter);
      }
    }

    if (!adapter) {
      throw new Error(`Adapter not found for ${provider.providerName}`);
    }

    // 记录调用
    await this.scheduler.recordCall(provider.id);

    // 流式调用
    yield* adapter.callStream({
      messages,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
    });
  }

  /**
   * 降级调用
   */
  private async fallbackCall(
    messages: LLMRequest['messages'],
    scenario: ScenarioType,
    sessionId: string
  ): Promise<LLMResponse> {
    const fallbackProvider = await this.scheduler.getDefaultProvider();
    let adapter = this.adapters.get(fallbackProvider.providerName);

    if (!adapter) {
      adapter = this.createAdapter(fallbackProvider);
      if (!adapter) {
        throw new Error('No fallback provider available');
      }
    }

    return await adapter.call({ messages });
  }

  /**
   * 计算成本
   */
  private calculateCost(totalTokens: number, costPer1k: number): number {
    return (totalTokens / 1000) * costPer1k;
  }

  /**
   * 记录调用日志
   */
  private async logCall(log: LLMCallLog): Promise<void> {
    try {
      await db.insert('llm_call_logs', {
        session_id: log.sessionId,
        provider_id: log.providerId,
        provider_name: log.providerName,
        model_name: log.modelName,
        scenario: log.scenario,
        input_text: log.inputText.substring(0, 10000),
        output_text: log.outputText.substring(0, 10000),
        input_tokens: log.inputTokens,
        output_tokens: log.outputTokens,
        total_tokens: log.totalTokens,
        cost: log.cost,
        latency_ms: log.latency,
        success: log.success,
        error_message: log.errorMessage || null,
      });
    } catch (error) {
      console.error('Failed to log LLM call:', error);
    }
  }

  /**
   * 测试供应商连接
   */
  async testProvider(providerId: number): Promise<{
    success: boolean;
    response?: string;
    latency?: number;
    error?: string;
  }> {
    const providers = await this.scheduler.getActiveProviders();
    const provider = providers.find(p => p.id === providerId);

    if (!provider) {
      return { success: false, error: 'Provider not found' };
    }

    const adapter = this.createAdapter(provider);
    if (!adapter) {
      return { success: false, error: 'Failed to create adapter' };
    }

    try {
      const startTime = Date.now();
      const response = await adapter.call({
        messages: [{ role: 'user', content: '你好，请简单介绍一下你自己' }],
        maxTokens: 100,
      });

      return {
        success: true,
        response: response.content,
        latency: Date.now() - startTime,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

export const llmManager = new LLMManager();
export default llmManager;
