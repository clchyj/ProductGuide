// 虚拟人相关类型定义
export interface AvatarConfig {
  appId: string
  appSecret: string
}

export interface AvatarState {
  connected: boolean
  speaking: boolean
  thinking: boolean
}

// ASR相关类型定义
export interface AsrConfig {
  provider: 'tx'
  appId: string | number
  secretId: string
  secretKey: string
  vadSilenceTime?: number
}

export interface AsrCallbacks {
  onFinished: (text: string) => void
  onError: (error: any) => void
}

// LLM相关类型定义
export interface LlmConfig {
  provider: string
  model: string
  apiKey: string
  baseURL?: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

// 会话相关类型
export interface Session {
  sessionId: string
  visitorType?: string
  greeting?: string
}

// 产品相关类型
export interface Product {
  id: string
  name: string
  description: string
  category: string
  thumbnail: string
  features: string[]
  media?: {
    videos: string[]
    images: string[]
    models: string[]
  }
}

// 内容展示类型
export interface ContentItem {
  type: 'video' | 'image' | 'chart' | '3d' | 'text'
  url?: string
  data?: any
  title?: string
}

// Store状态类型定义
export interface AppState {
  // 会话信息
  session: {
    sessionId: string
    visitorType: string
    connected: boolean
  }

  // 虚拟人配置
  avatar: {
    appId: string
    appSecret: string
    connected: boolean
    instance: any
    state: string
  }

  // ASR配置
  asr: {
    provider: string
    appId: string | number
    secretId: string
    secretKey: string
    isListening: boolean
  }

  // LLM配置
  llm: {
    provider: string
    apiKey: string
    baseUrl: string
    model: string
  }

  // UI状态
  ui: {
    text: string
    subTitleText: string
    currentContent: ContentItem | null
    showProductList: boolean
  }

  // 产品信息
  products: Product[]
  currentProduct: Product | null
}

// SDK事件类型定义
export interface SdkEvent {
  type: 'subtitle_on' | 'subtitle_off' | string
  text?: string
  [key: string]: any
}

// 对话历史
export interface DialogueItem {
  role: 'visitor' | 'assistant'
  content: string
  timestamp: number
}

// 全局窗口类型扩展
declare global {
  interface Window {
    XmovAvatar: any
    CryptoJSTest: any
    CryptoJS: any
    WebAudioSpeechRecognizer: any
  }
}
