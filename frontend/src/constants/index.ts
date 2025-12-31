// 应用常量
export const APP_CONFIG = {
  CONTAINER_PREFIX: 'CONTAINER_',
  DEFAULT_VAD_SILENCE_TIME: 300,
  AVATAR_INIT_TIMEOUT: 3000,
  SPEAK_INTERRUPT_DELAY: 2000,
  API_BASE_URL: '/api',
} as const

// LLM配置（前端不直接调用LLM，通过后端API）
export const LLM_CONFIG = {
  BASE_URL: '/api',
  SYSTEM_PROMPT: '你是人工智能助手',
} as const

// ASR配置
export const ASR_CONFIG = {
  ENGINE_MODEL_TYPE: '16k_zh',
  VOICE_FORMAT: 1,
  FILTER_DIRTY: 1,
  FILTER_MODAL: 1,
  FILTER_PUNC: 1,
  CONVERT_NUM_MODE: 1,
  WORD_INFO: 2,
  NEEDVAD: 1,
} as const

// SDK配置
export const SDK_CONFIG = {
  GATEWAY_URL: 'https://nebula-agent.xingyun3d.com/user/v1/ttsa/session',
  DATA_SOURCE: '2',
  CUSTOM_ID: 'productguide',
} as const

// 访客类型
export const VISITOR_TYPES = [
  { value: 'customer', label: '客户' },
  { value: 'partner', label: '合作伙伴' },
  { value: 'jobseeker', label: '求职者' },
  { value: 'media', label: '媒体' },
] as const
