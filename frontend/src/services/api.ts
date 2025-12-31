import axios from 'axios'
import { io, Socket } from 'socket.io-client'
import { APP_CONFIG } from '../constants'
import type { Session, Product, ContentItem } from '../types'

const api = axios.create({
  baseURL: APP_CONFIG.API_BASE_URL,
  timeout: 30000,
})

// 响应拦截器
api.interceptors.response.use(
  response => response.data,
  error => {
    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

// Socket.IO 客户端
let socket: Socket | null = null

export function initSocket(sessionId: string): Socket {
  if (socket) {
    socket.disconnect()
  }

  socket = io('/', {
    transports: ['websocket', 'polling'],
  })

  socket.on('connect', () => {
    console.log('Socket connected')
    socket?.emit('join-session', sessionId)
  })

  socket.on('disconnect', () => {
    console.log('Socket disconnected')
  })

  return socket
}

export function getSocket(): Socket | null {
  return socket
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}

// 会话相关API
export const sessionApi = {
  // 创建会话
  async create(visitorType?: string): Promise<{ success: boolean; data: Session }> {
    return api.post('/sessions', { visitorType })
  },

  // 发送消息
  async sendMessage(
    sessionId: string,
    message: string
  ): Promise<{
    success: boolean
    data: {
      response: string
      actions: Array<{ type: string; data: any }>
      state: string
    }
  }> {
    return api.post(`/sessions/${sessionId}/message`, { message })
  },

  // 获取推荐
  async getRecommendations(
    sessionId: string,
    limit?: number
  ): Promise<{
    success: boolean
    data: Array<{
      productId: string
      productName: string
      reason: string
      score: number
    }>
  }> {
    return api.get(`/sessions/${sessionId}/recommendations`, {
      params: { limit },
    })
  },

  // 记录行为
  async trackBehavior(
    sessionId: string,
    action: {
      type: 'view' | 'ask' | 'stay' | 'interact'
      productId?: string
      detail: any
      duration?: number
    }
  ): Promise<{ success: boolean }> {
    return api.post(`/sessions/${sessionId}/behavior`, action)
  },

  // 结束会话
  async end(
    sessionId: string,
    feedback?: { rating: number; comment: string }
  ): Promise<{ success: boolean; data: { leadScore: any } }> {
    return api.delete(`/sessions/${sessionId}`, { data: { feedback } })
  },
}

// 产品相关API
export const productApi = {
  // 获取产品列表
  async getList(category?: string): Promise<{ success: boolean; data: Product[] }> {
    return api.get('/products', { params: { category } })
  },

  // 获取产品详情
  async getDetail(productId: string): Promise<{ success: boolean; data: Product }> {
    return api.get(`/products/${productId}`)
  },

  // 搜索知识
  async searchKnowledge(
    query: string,
    productId?: string,
    limit?: number
  ): Promise<{
    success: boolean
    data: Array<{
      id: number
      title: string
      content: string
      productId: string
      score: number
    }>
  }> {
    return api.get('/products/knowledge/search', {
      params: { query, productId, limit },
    })
  },

  // 获取分类列表
  async getCategories(): Promise<{ success: boolean; data: string[] }> {
    return api.get('/products/meta/categories')
  },
}

export default api
