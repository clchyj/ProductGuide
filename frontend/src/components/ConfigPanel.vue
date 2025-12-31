<template>
  <div class="config-overlay" @click.self="$emit('close')">
    <div class="config-panel">
      <div class="panel-header">
        <h2>系统配置</h2>
        <button class="close-btn" @click="$emit('close')">×</button>
      </div>

      <div class="panel-body">
        <!-- 标签页 -->
        <div class="tabs">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            class="tab-btn"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- 数字人配置 -->
        <div v-show="activeTab === 'avatar'" class="tab-content">
          <div class="form-group">
            <label>App ID</label>
            <input
              v-model="avatarConfig.appId"
              type="text"
              placeholder="请输入数字人 App ID"
            />
          </div>
          <div class="form-group">
            <label>App Secret</label>
            <input
              v-model="avatarConfig.appSecret"
              type="password"
              placeholder="请输入数字人 App Secret"
            />
          </div>
          <div class="form-actions">
            <button class="btn-primary" @click="saveAvatarConfig">
              保存配置
            </button>
            <button
              class="btn-secondary"
              @click="testAvatarConnection"
              :disabled="testing"
            >
              {{ testing ? '测试中...' : '测试连接' }}
            </button>
          </div>
          <div v-if="avatarStatus" class="status-msg" :class="avatarStatus.type">
            {{ avatarStatus.message }}
          </div>
        </div>

        <!-- ASR配置 -->
        <div v-show="activeTab === 'asr'" class="tab-content">
          <div class="form-group">
            <label>服务商</label>
            <select v-model="asrConfig.provider">
              <option value="tx">腾讯云</option>
              <option value="ali" disabled>阿里云 (暂不支持)</option>
            </select>
          </div>
          <div class="form-group">
            <label>App ID</label>
            <input
              v-model="asrConfig.appId"
              type="text"
              placeholder="请输入 ASR App ID"
            />
          </div>
          <div class="form-group">
            <label>Secret ID</label>
            <input
              v-model="asrConfig.secretId"
              type="text"
              placeholder="请输入 Secret ID"
            />
          </div>
          <div class="form-group">
            <label>Secret Key</label>
            <input
              v-model="asrConfig.secretKey"
              type="password"
              placeholder="请输入 Secret Key"
            />
          </div>
          <div class="form-actions">
            <button class="btn-primary" @click="saveAsrConfig">
              保存配置
            </button>
          </div>
        </div>

        <!-- 大模型配置 -->
        <div v-show="activeTab === 'llm'" class="tab-content">
          <div class="form-group">
            <label>供应商</label>
            <select v-model="llmConfig.provider" @change="onLlmProviderChange">
              <option v-for="p in llmProviders" :key="p.value" :value="p.value">
                {{ p.label }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input
              v-model="llmConfig.apiKey"
              type="password"
              placeholder="请输入 API Key"
            />
          </div>
          <div class="form-group">
            <label>API 地址</label>
            <input
              v-model="llmConfig.baseUrl"
              type="text"
              placeholder="https://api.example.com/v1"
              :disabled="llmConfig.provider !== 'custom'"
            />
          </div>
          <div class="form-group">
            <label>模型</label>
            <select v-model="llmConfig.model" v-if="getCurrentProviderModels().length > 0">
              <option v-for="m in getCurrentProviderModels()" :key="m" :value="m">
                {{ m }}
              </option>
            </select>
            <input
              v-else
              v-model="llmConfig.model"
              type="text"
              placeholder="请输入模型名称"
            />
          </div>
          <div class="form-actions">
            <button class="btn-primary" @click="saveLlmConfig">
              保存配置
            </button>
            <button
              class="btn-secondary"
              @click="testLlmConnection"
              :disabled="testingLlm"
            >
              {{ testingLlm ? '测试中...' : '测试连接' }}
            </button>
          </div>
          <div v-if="llmStatus" class="status-msg" :class="llmStatus.type">
            {{ llmStatus.message }}
          </div>
        </div>

        <!-- 后端配置 -->
        <div v-show="activeTab === 'backend'" class="tab-content">
          <div class="form-group">
            <label>后端地址</label>
            <input
              v-model="backendConfig.baseUrl"
              type="text"
              placeholder="http://localhost:3000"
            />
          </div>
          <div class="form-group">
            <label>WebSocket 地址</label>
            <input
              v-model="backendConfig.wsUrl"
              type="text"
              placeholder="ws://localhost:3000"
            />
          </div>
          <div class="form-actions">
            <button class="btn-primary" @click="saveBackendConfig">
              保存配置
            </button>
            <button class="btn-secondary" @click="testBackendConnection">
              测试连接
            </button>
          </div>
          <div v-if="backendStatus" class="status-msg" :class="backendStatus.type">
            {{ backendStatus.message }}
          </div>
        </div>

        <!-- 调试信息 -->
        <div v-show="activeTab === 'debug'" class="tab-content">
          <div class="debug-section">
            <h4>状态信息</h4>
            <div class="debug-info">
              <div class="debug-item">
                <span class="debug-label">会话连接:</span>
                <span :class="store.state.session.connected ? 'status-ok' : 'status-error'">
                  {{ store.state.session.connected ? '已连接' : '未连接' }}
                </span>
              </div>
              <div class="debug-item">
                <span class="debug-label">数字人连接:</span>
                <span :class="store.state.avatar.connected ? 'status-ok' : 'status-error'">
                  {{ store.state.avatar.connected ? '已连接' : '未连接' }}
                </span>
              </div>
              <div class="debug-item">
                <span class="debug-label">数字人状态:</span>
                <span>{{ store.avatarState || '空闲' }}</span>
              </div>
              <div class="debug-item">
                <span class="debug-label">会话ID:</span>
                <span class="mono">{{ store.state.session.sessionId || '无' }}</span>
              </div>
            </div>
          </div>

          <div class="debug-section">
            <h4>对话历史</h4>
            <div class="dialogue-debug">
              <div
                v-for="(item, index) in store.dialogueHistory"
                :key="index"
                class="dialogue-debug-item"
              >
                <span class="dialogue-role-tag" :class="item.role">
                  {{ item.role === 'visitor' ? '用户' : '助手' }}
                </span>
                <span class="dialogue-text">{{ item.content }}</span>
              </div>
              <div v-if="!store.dialogueHistory.length" class="no-data">
                暂无对话记录
              </div>
            </div>
          </div>

          <div class="debug-section">
            <h4>操作</h4>
            <div class="debug-actions">
              <button class="btn-danger" @click="clearDialogueHistory">
                清空对话历史
              </button>
              <button class="btn-secondary" @click="exportLogs">
                导出日志
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useAppStore } from '../stores/app'

const emit = defineEmits(['close'])
const store = useAppStore()

// 标签页
const tabs = [
  { key: 'avatar', label: '数字人' },
  { key: 'asr', label: '语音识别' },
  { key: 'llm', label: '大模型' },
  { key: 'backend', label: '后端服务' },
  { key: 'debug', label: '调试' },
]
const activeTab = ref('avatar')

// 配置数据
const avatarConfig = reactive({
  appId: '',
  appSecret: '',
})

const asrConfig = reactive({
  provider: 'tx',
  appId: '',
  secretId: '',
  secretKey: '',
})

const llmConfig = reactive({
  provider: 'siliconflow',
  apiKey: '',
  baseUrl: '',
  model: '',
})

// LLM供应商列表
const llmProviders = [
  { value: 'siliconflow', label: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1', models: ['Qwen/Qwen2.5-7B-Instruct', 'Qwen/Qwen2.5-14B-Instruct', 'deepseek-ai/DeepSeek-V2.5'] },
  { value: 'zhipu', label: '智谱AI', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', models: ['glm-4-flash', 'glm-4', 'glm-4-plus'] },
  { value: 'doubao', label: '豆包', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', models: ['doubao-lite-4k', 'doubao-pro-4k'] },
  { value: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo'] },
  { value: 'custom', label: '自定义', baseUrl: '', models: [] },
]

const backendConfig = reactive({
  baseUrl: 'http://localhost:3100',
  wsUrl: 'ws://localhost:3100',
})

// 状态
const testing = ref(false)
const testingLlm = ref(false)
const avatarStatus = ref<{ type: string; message: string } | null>(null)
const backendStatus = ref<{ type: string; message: string } | null>(null)
const llmStatus = ref<{ type: string; message: string } | null>(null)

// 初始化配置
onMounted(() => {
  // 从localStorage加载配置
  const savedAvatar = localStorage.getItem('avatar_config')
  if (savedAvatar) {
    const parsed = JSON.parse(savedAvatar)
    avatarConfig.appId = parsed.appId || ''
    avatarConfig.appSecret = parsed.appSecret || ''
    // 同步到store
    store.state.avatar.appId = avatarConfig.appId
    store.state.avatar.appSecret = avatarConfig.appSecret
  } else {
    // 从store加载
    avatarConfig.appId = store.state.avatar.appId
    avatarConfig.appSecret = store.state.avatar.appSecret
  }

  const savedAsr = localStorage.getItem('asr_config')
  if (savedAsr) {
    const parsed = JSON.parse(savedAsr)
    asrConfig.provider = parsed.provider || 'tx'
    asrConfig.appId = parsed.appId || ''
    asrConfig.secretId = parsed.secretId || ''
    asrConfig.secretKey = parsed.secretKey || ''
    // 同步到store
    store.state.asr.provider = asrConfig.provider
    store.state.asr.appId = asrConfig.appId
    store.state.asr.secretId = asrConfig.secretId
    store.state.asr.secretKey = asrConfig.secretKey
  } else {
    asrConfig.provider = store.state.asr.provider
    asrConfig.appId = store.state.asr.appId
    asrConfig.secretId = store.state.asr.secretId
    asrConfig.secretKey = store.state.asr.secretKey
  }

  const savedLlm = localStorage.getItem('llm_config')
  if (savedLlm) {
    const parsed = JSON.parse(savedLlm)
    llmConfig.provider = parsed.provider || 'siliconflow'
    llmConfig.apiKey = parsed.apiKey || ''
    llmConfig.baseUrl = parsed.baseUrl || ''
    llmConfig.model = parsed.model || ''
    // 同步到store
    store.state.llm.provider = llmConfig.provider
    store.state.llm.apiKey = llmConfig.apiKey
    store.state.llm.baseUrl = llmConfig.baseUrl
    store.state.llm.model = llmConfig.model
  }

  // 如果没有保存的 baseUrl，使用默认值
  if (!llmConfig.baseUrl) {
    const provider = llmProviders.find(p => p.value === llmConfig.provider)
    if (provider) {
      llmConfig.baseUrl = provider.baseUrl
      llmConfig.model = provider.models[0] || ''
    }
  }

  const savedBackend = localStorage.getItem('backend_config')
  if (savedBackend) {
    const parsed = JSON.parse(savedBackend)
    backendConfig.baseUrl = parsed.baseUrl || 'http://localhost:3100'
    backendConfig.wsUrl = parsed.wsUrl || 'ws://localhost:3100'
  }
})

// 保存数字人配置
function saveAvatarConfig() {
  store.state.avatar.appId = avatarConfig.appId
  store.state.avatar.appSecret = avatarConfig.appSecret

  localStorage.setItem('avatar_config', JSON.stringify({
    appId: avatarConfig.appId,
    appSecret: avatarConfig.appSecret,
  }))

  avatarStatus.value = { type: 'success', message: '配置已保存' }
  setTimeout(() => { avatarStatus.value = null }, 3000)
}

// 测试数字人连接
async function testAvatarConnection() {
  if (!avatarConfig.appId || !avatarConfig.appSecret) {
    avatarStatus.value = { type: 'error', message: '请先填写完整配置' }
    return
  }

  testing.value = true
  avatarStatus.value = { type: 'info', message: '正在测试连接...' }

  try {
    // 先保存配置
    saveAvatarConfig()

    // 尝试连接
    await store.connectAvatar()
    avatarStatus.value = { type: 'success', message: '连接成功！' }
  } catch (error: any) {
    avatarStatus.value = { type: 'error', message: `连接失败: ${error.message}` }
  } finally {
    testing.value = false
  }
}

// 保存ASR配置
function saveAsrConfig() {
  store.state.asr.provider = asrConfig.provider
  store.state.asr.appId = asrConfig.appId
  store.state.asr.secretId = asrConfig.secretId
  store.state.asr.secretKey = asrConfig.secretKey

  localStorage.setItem('asr_config', JSON.stringify({
    provider: asrConfig.provider,
    appId: asrConfig.appId,
    secretId: asrConfig.secretId,
    secretKey: asrConfig.secretKey,
  }))

  alert('ASR配置已保存')
}

// LLM供应商切换
function onLlmProviderChange() {
  const provider = llmProviders.find(p => p.value === llmConfig.provider)
  if (provider && provider.value !== 'custom') {
    llmConfig.baseUrl = provider.baseUrl
    llmConfig.model = provider.models[0] || ''
  }
}

// 获取当前供应商的模型列表
function getCurrentProviderModels(): string[] {
  const provider = llmProviders.find(p => p.value === llmConfig.provider)
  return provider?.models || []
}

// 保存LLM配置
function saveLlmConfig() {
  store.state.llm.provider = llmConfig.provider
  store.state.llm.apiKey = llmConfig.apiKey
  store.state.llm.baseUrl = llmConfig.baseUrl
  store.state.llm.model = llmConfig.model

  localStorage.setItem('llm_config', JSON.stringify({
    provider: llmConfig.provider,
    apiKey: llmConfig.apiKey,
    baseUrl: llmConfig.baseUrl,
    model: llmConfig.model,
  }))

  llmStatus.value = { type: 'success', message: '配置已保存' }
  setTimeout(() => { llmStatus.value = null }, 3000)
}

// 测试LLM连接
async function testLlmConnection() {
  if (!llmConfig.apiKey) {
    llmStatus.value = { type: 'error', message: '请先填写 API Key' }
    return
  }

  testingLlm.value = true
  llmStatus.value = { type: 'info', message: '正在测试连接...' }

  try {
    // 先保存配置
    saveLlmConfig()

    // 调用后端测试接口
    const response = await fetch(`${backendConfig.baseUrl}/api/admin/llm/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: llmConfig.provider,
        apiKey: llmConfig.apiKey,
        baseUrl: llmConfig.baseUrl,
        model: llmConfig.model,
      }),
    })

    const result = await response.json()
    if (result.success) {
      llmStatus.value = { type: 'success', message: '连接成功！模型响应正常' }
    } else {
      llmStatus.value = { type: 'error', message: `测试失败: ${result.message}` }
    }
  } catch (error: any) {
    llmStatus.value = { type: 'error', message: `连接失败: ${error.message}` }
  } finally {
    testingLlm.value = false
  }
}

// 保存后端配置
function saveBackendConfig() {
  localStorage.setItem('backend_config', JSON.stringify({
    baseUrl: backendConfig.baseUrl,
    wsUrl: backendConfig.wsUrl,
  }))

  backendStatus.value = { type: 'success', message: '配置已保存' }
  setTimeout(() => { backendStatus.value = null }, 3000)
}

// 测试后端连接
async function testBackendConnection() {
  backendStatus.value = { type: 'info', message: '正在测试连接...' }

  try {
    const response = await fetch('/api/health')
    if (response.ok) {
      backendStatus.value = { type: 'success', message: '后端服务正常' }
    } else {
      backendStatus.value = { type: 'error', message: `服务异常: ${response.status}` }
    }
  } catch (error) {
    backendStatus.value = { type: 'error', message: '无法连接到后端服务' }
  }
}

// 清空对话历史
function clearDialogueHistory() {
  if (confirm('确定要清空对话历史吗？')) {
    store.dialogueHistory.length = 0
  }
}

// 导出日志
function exportLogs() {
  const logs = {
    timestamp: new Date().toISOString(),
    session: store.state.session,
    avatar: {
      connected: store.state.avatar.connected,
      state: store.avatarState,
    },
    dialogueHistory: store.dialogueHistory,
  }

  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `productguide-logs-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<style scoped>
.config-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(5px);
}

.config-panel {
  width: 500px;
  max-width: 90vw;
  max-height: 80vh;
  background: #1a1a2e;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.panel-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
}

.close-btn {
  width: 32px;
  height: 32px;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 20px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.panel-body {
  padding: 20px;
  overflow-y: auto;
  max-height: calc(80vh - 60px);
}

/* 标签页 */
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 12px;
}

.tab-btn {
  padding: 8px 16px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s;
}

.tab-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.05);
}

.tab-btn.active {
  color: #00d9ff;
  background: rgba(0, 217, 255, 0.1);
}

/* 表单 */
.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #fff;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  border-color: #00d9ff;
}

.form-group input::placeholder {
  color: rgba(255, 255, 255, 0.3);
}

.form-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

.btn-primary,
.btn-secondary,
.btn-danger {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: linear-gradient(135deg, #00d9ff, #00ff88);
  color: #000;
}

.btn-primary:hover {
  opacity: 0.9;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.15);
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-danger {
  background: rgba(255, 68, 68, 0.2);
  color: #ff6666;
  border: 1px solid rgba(255, 68, 68, 0.3);
}

.btn-danger:hover {
  background: rgba(255, 68, 68, 0.3);
}

/* 状态消息 */
.status-msg {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 14px;
}

.status-msg.success {
  background: rgba(0, 255, 136, 0.1);
  color: #00ff88;
  border: 1px solid rgba(0, 255, 136, 0.3);
}

.status-msg.error {
  background: rgba(255, 68, 68, 0.1);
  color: #ff6666;
  border: 1px solid rgba(255, 68, 68, 0.3);
}

.status-msg.info {
  background: rgba(0, 217, 255, 0.1);
  color: #00d9ff;
  border: 1px solid rgba(0, 217, 255, 0.3);
}

/* 调试面板 */
.debug-section {
  margin-bottom: 20px;
}

.debug-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
}

.debug-info {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.debug-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.debug-item:last-child {
  border-bottom: none;
}

.debug-label {
  color: rgba(255, 255, 255, 0.5);
  font-size: 13px;
}

.status-ok {
  color: #00ff88;
}

.status-error {
  color: #ff6666;
}

.mono {
  font-family: monospace;
  font-size: 12px;
}

/* 对话调试 */
.dialogue-debug {
  max-height: 200px;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.dialogue-debug-item {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
}

.dialogue-role-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  flex-shrink: 0;
}

.dialogue-role-tag.visitor {
  background: rgba(0, 217, 255, 0.2);
  color: #00d9ff;
}

.dialogue-role-tag.assistant {
  background: rgba(0, 255, 136, 0.2);
  color: #00ff88;
}

.dialogue-text {
  color: rgba(255, 255, 255, 0.8);
  word-break: break-word;
}

.no-data {
  color: rgba(255, 255, 255, 0.4);
  text-align: center;
  padding: 20px;
  font-size: 13px;
}

.debug-actions {
  display: flex;
  gap: 12px;
}
</style>
