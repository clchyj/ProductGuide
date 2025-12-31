import { BaseLLMAdapter } from './BaseAdapter';
import { LLMRequest, LLMResponse } from '../types';

/**
 * 硅基流动适配器
 * 支持OpenAI兼容API格式
 */
export class SiliconFlowAdapter extends BaseLLMAdapter {
  formatRequest(request: LLMRequest): any {
    return {
      model: this.config.modelName,
      messages: request.messages,
      temperature: request.temperature ?? this.config.temperature,
      max_tokens: request.maxTokens ?? this.config.maxTokens,
      stream: request.stream ?? false,
    };
  }

  parseResponse(response: any): LLMResponse {
    const usage = response.usage || {};
    return {
      content: response.choices?.[0]?.message?.content || '',
      tokens: {
        input: usage.prompt_tokens || 0,
        output: usage.completion_tokens || 0,
        total: usage.total_tokens || 0,
      },
      latency: 0,
      provider: this.config.providerName,
      model: this.config.modelName,
    };
  }

  async validateConfig(): Promise<boolean> {
    try {
      const testRequest: LLMRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
        maxTokens: 10,
      };
      await this.call(testRequest);
      return true;
    } catch {
      return false;
    }
  }
}
