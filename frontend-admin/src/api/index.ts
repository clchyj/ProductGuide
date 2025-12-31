import axios from 'axios'
import { ElMessage } from 'element-plus'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('admin_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error) => {
    const message = error.response?.data?.message || '请求失败'
    ElMessage.error(message)

    if (error.response?.status === 401) {
      localStorage.removeItem('admin_token')
      window.location.href = '/login'
    }

    return Promise.reject(error)
  }
)

// 认证相关
export const authApi = {
  login: (data: { username: string; password: string }) =>
    api.post('/admin/auth/login', data),
  logout: () => api.post('/admin/auth/logout'),
  getProfile: () => api.get('/admin/auth/profile'),
}

// 仪表盘
export const dashboardApi = {
  getStats: () => api.get('/admin/dashboard/stats'),
  getRealtimeData: () => api.get('/admin/dashboard/realtime'),
  getVisitorTrend: (params: { startDate: string; endDate: string }) =>
    api.get('/admin/dashboard/visitor-trend', { params }),
  getLLMUsage: (params: { startDate: string; endDate: string }) =>
    api.get('/admin/dashboard/llm-usage', { params }),
}

// LLM配置
export const llmApi = {
  getProviders: () => api.get('/admin/llm/providers'),
  createProvider: (data: any) => api.post('/admin/llm/providers', data),
  updateProvider: (id: number, data: any) => api.put(`/admin/llm/providers/${id}`, data),
  deleteProvider: (id: number) => api.delete(`/admin/llm/providers/${id}`),
  testProvider: (id: number) => api.post(`/admin/llm/providers/${id}/test`),
  getCallLogs: (params: any) => api.get('/admin/llm/call-logs', { params }),
  getCostAnalysis: (params: any) => api.get('/admin/llm/cost-analysis', { params }),
}

// 知识库
export const knowledgeApi = {
  getList: (params: any) => api.get('/admin/knowledge', { params }),
  create: (data: any) => api.post('/admin/knowledge', data),
  update: (id: number, data: any) => api.put(`/admin/knowledge/${id}`, data),
  delete: (id: number) => api.delete(`/admin/knowledge/${id}`),
  batchImport: (data: any) => api.post('/admin/knowledge/batch-import', data),
  search: (query: string) => api.get('/admin/knowledge/search', { params: { query } }),
}

// 产品管理
export const productApi = {
  getList: (params?: any) => api.get('/products', { params }),
  getDetail: (id: string) => api.get(`/products/${id}`),
  create: (data: any) => api.post('/products', data),
  update: (id: string, data: any) => api.put(`/products/${id}`, data),
  delete: (id: string) => api.delete(`/products/${id}`),
}

// 访客管理
export const visitorApi = {
  getList: (params: any) => api.get('/admin/visitors', { params }),
  getDetail: (id: string) => api.get(`/admin/visitors/${id}`),
  getSessions: (id: string) => api.get(`/admin/visitors/${id}/sessions`),
  getLeads: (params: any) => api.get('/admin/visitors/leads', { params }),
  exportData: (params: any) => api.get('/admin/visitors/export', { params, responseType: 'blob' }),
}

// 会话管理
export const sessionApi = {
  getList: (params: any) => api.get('/admin/sessions', { params }),
  getDetail: (id: string) => api.get(`/admin/sessions/${id}`),
  getDialogueHistory: (id: string) => api.get(`/admin/sessions/${id}/dialogue`),
}

// 系统设置
export const settingsApi = {
  getConfig: () => api.get('/admin/settings/config'),
  updateConfig: (data: any) => api.put('/admin/settings/config', data),
  getUsers: () => api.get('/admin/settings/users'),
  createUser: (data: any) => api.post('/admin/settings/users', data),
  updateUser: (id: number, data: any) => api.put(`/admin/settings/users/${id}`, data),
  deleteUser: (id: number) => api.delete(`/admin/settings/users/${id}`),
  getLogs: (params: any) => api.get('/admin/settings/logs', { params }),
}

export default api
