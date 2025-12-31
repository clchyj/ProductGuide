// LLM供应商配置类型
export interface LLMProviderConfig {
  id: number;
  providerName: string;
  apiUrl: string;
  apiKey: string;
  modelName: string;
  priority: number;
  scenarioTags: string[];
  maxTokens: number;
  temperature: number;
  isActive: boolean;
  costPer1kTokens: number;
  rateLimitPerMinute: number;
  timeoutSeconds: number;
}

// LLM请求参数
export interface LLMRequest {
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

// LLM响应结果
export interface LLMResponse {
  content: string;
  tokens: {
    input: number;
    output: number;
    total: number;
  };
  latency: number;
  provider: string;
  model: string;
}

// 场景类型
export type ScenarioType = 'chat' | 'qa' | 'complex';

// 复杂度级别
export type ComplexityLevel = 'simple' | 'medium' | 'complex';

// 调用日志类型
export interface LLMCallLog {
  sessionId: string;
  providerId: number;
  providerName: string;
  modelName: string;
  scenario: ScenarioType;
  inputText: string;
  outputText: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: number;
  latency: number;
  success: boolean;
  errorMessage?: string;
}

// 适配器错误类
export class LLMAdapterError extends Error {
  constructor(
    message: string,
    public provider: string,
    public code?: string
  ) {
    super(message);
    this.name = 'LLMAdapterError';
  }
}
