import dotenv from 'dotenv';
import path from 'path';

// 加载环境变量
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // 服务配置
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // 数据库配置
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    name: process.env.DB_NAME || 'productguide_ai',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  },

  // Redis配置
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'default_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  // 魔珐配置
  mofa: {
    appId: process.env.MOFA_APP_ID || '',
    appSecret: process.env.MOFA_APP_SECRET || '',
  },

  // LLM供应商配置
  llm: {
    defaultProvider: process.env.DEFAULT_LLM_PROVIDER || 'siliconflow',
    providers: {
      siliconflow: {
        apiKey: process.env.SILICONFLOW_API_KEY || '',
        baseUrl: process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1',
      },
      zhipu: {
        apiKey: process.env.ZHIPU_API_KEY || '',
      },
      doubao: {
        apiKey: process.env.DOUBAO_API_KEY || '',
      },
      openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
      },
    },
  },

  // 腾讯ASR配置
  tencentAsr: {
    appId: process.env.TX_ASR_APP_ID || '',
    secretId: process.env.TX_ASR_SECRET_ID || '',
    secretKey: process.env.TX_ASR_SECRET_KEY || '',
  },

  // 日志配置
  log: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || './logs',
  },
};

export default config;
