import { LLMProviderConfig, LLMRequest, LLMResponse, LLMAdapterError } from '../types';

/**
 * LLM适配器基类
 * 所有供应商适配器都应继承此类
 */
export abstract class BaseLLMAdapter {
  constructor(protected config: LLMProviderConfig) {}

  /**
   * 格式化请求 - 子类必须实现
   */
  abstract formatRequest(request: LLMRequest): any;

  /**
   * 解析响应 - 子类必须实现
   */
  abstract parseResponse(response: any): LLMResponse;

  /**
   * 验证配置 - 子类必须实现
   */
  abstract validateConfig(): Promise<boolean>;

  /**
   * 获取请求头
   */
  protected getHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.config.apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * 通用调用方法
   */
  async call(request: LLMRequest): Promise<LLMResponse> {
    const startTime = Date.now();

    try {
      const apiRequest = this.formatRequest(request);
      const response = await this.makeHttpRequest(apiRequest);
      const result = this.parseResponse(response);

      result.latency = Date.now() - startTime;
      result.provider = this.config.providerName;
      result.model = this.config.modelName;

      return result;
    } catch (error: any) {
      throw new LLMAdapterError(
        error.message || 'Unknown error',
        this.config.providerName,
        error.code
      );
    }
  }

  /**
   * 流式调用方法
   */
  async *callStream(request: LLMRequest): AsyncGenerator<string, void, unknown> {
    const apiRequest = this.formatRequest({ ...request, stream: true });

    const response = await fetch(this.config.apiUrl, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(apiRequest),
    });

    if (!response.ok) {
      throw new LLMAdapterError(
        `HTTP ${response.status}: ${response.statusText}`,
        this.config.providerName
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new LLMAdapterError('No response body', this.config.providerName);
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            const content = this.extractStreamContent(parsed);
            if (content) {
              yield content;
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    }
  }

  /**
   * 从流式响应中提取内容 - 可被子类重写
   */
  protected extractStreamContent(parsed: any): string | null {
    return parsed.choices?.[0]?.delta?.content || null;
  }

  /**
   * 发起HTTP请求
   */
  protected async makeHttpRequest(data: any): Promise<any> {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      this.config.timeoutSeconds * 1000
    );

    try {
      const response = await fetch(this.config.apiUrl, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(data),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorBody}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
