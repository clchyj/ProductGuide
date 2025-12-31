import { createClient, RedisClientType } from 'redis';
import { config } from './index';

let redisClient: RedisClientType | null = null;
let isConnected = false;

/**
 * 初始化Redis客户端
 */
export async function initRedis(): Promise<RedisClientType | null> {
  if (redisClient && isConnected) {
    return redisClient;
  }

  try {
    redisClient = createClient({
      socket: {
        host: config.redis.host,
        port: config.redis.port,
        reconnectStrategy: (retries) => {
          if (retries > 3) {
            console.warn('Redis连接失败次数过多，将禁用缓存功能');
            return false;
          }
          return Math.min(retries * 100, 3000);
        },
      },
      password: config.redis.password || undefined,
    });

    redisClient.on('error', (err) => {
      if (isConnected) {
        console.error('Redis Client Error:', err.message);
      }
      isConnected = false;
    });

    redisClient.on('connect', () => {
      console.log('Redis connected');
      isConnected = true;
    });

    redisClient.on('end', () => {
      isConnected = false;
    });

    await redisClient.connect();
    return redisClient;
  } catch (error: any) {
    console.warn('Redis连接失败，将在无缓存模式下运行:', error.message);
    isConnected = false;
    return null;
  }
}

/**
 * 获取Redis客户端
 */
export function getRedisClient(): RedisClientType | null {
  return redisClient;
}

// Redis服务类
export class RedisService {
  private client: RedisClientType | null = null;
  private available = false;

  async init(): Promise<void> {
    this.client = await initRedis();
    this.available = this.client !== null && isConnected;
  }

  isAvailable(): boolean {
    return this.available && isConnected;
  }

  getClient(): RedisClientType | null {
    return this.client;
  }

  /**
   * 设置键值
   */
  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (!this.isAvailable() || !this.client) return;

    try {
      if (ttl) {
        await this.client.setEx(key, ttl, value);
      } else {
        await this.client.set(key, value);
      }
    } catch (error) {
      console.warn('Redis set error:', error);
    }
  }

  /**
   * 获取值
   */
  async get(key: string): Promise<string | null> {
    if (!this.isAvailable() || !this.client) return null;

    try {
      return await this.client.get(key);
    } catch (error) {
      console.warn('Redis get error:', error);
      return null;
    }
  }

  /**
   * 删除键
   */
  async del(key: string): Promise<number> {
    if (!this.isAvailable() || !this.client) return 0;

    try {
      return await this.client.del(key);
    } catch (error) {
      console.warn('Redis del error:', error);
      return 0;
    }
  }

  /**
   * 设置JSON对象
   */
  async setJson(key: string, value: any, ttl?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttl);
  }

  /**
   * 获取JSON对象
   */
  async getJson<T = any>(key: string): Promise<T | null> {
    const value = await this.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  /**
   * 增加计数器
   */
  async incr(key: string): Promise<number> {
    if (!this.isAvailable() || !this.client) return 0;

    try {
      return await this.client.incr(key);
    } catch (error) {
      console.warn('Redis incr error:', error);
      return 0;
    }
  }

  /**
   * 检查键是否存在
   */
  async exists(key: string): Promise<boolean> {
    if (!this.isAvailable() || !this.client) return false;

    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      console.warn('Redis exists error:', error);
      return false;
    }
  }

  /**
   * 设置过期时间
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    if (!this.isAvailable() || !this.client) return false;

    try {
      return await this.client.expire(key, seconds);
    } catch (error) {
      console.warn('Redis expire error:', error);
      return false;
    }
  }
}

export const redis = new RedisService();
export default redis;
