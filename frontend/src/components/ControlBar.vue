<template>
  <div class="control-bar">
    <!-- 左侧功能按钮 -->
    <div class="control-left">
      <button
        class="control-btn"
        :class="{ active: store.state.ui.showProductList }"
        @click="store.toggleProductList"
        title="产品列表"
      >
        <span class="btn-icon">📋</span>
        <span class="btn-text">产品列表</span>
      </button>

      <button
        class="control-btn"
        @click="handleRestart"
        title="重新开始"
      >
        <span class="btn-icon">🔄</span>
        <span class="btn-text">重新开始</span>
      </button>
    </div>

    <!-- 中间输入区域 -->
    <div class="control-center">
      <div class="input-wrapper">
        <input
          v-model="store.state.ui.text"
          type="text"
          class="text-input"
          placeholder="输入您的问题..."
          @keyup.enter="handleSend"
          :disabled="!store.state.session.connected"
        />
        <button
          class="send-btn"
          @click="handleSend"
          :disabled="!store.state.ui.text.trim() || !store.state.session.connected || sending"
        >
          {{ sending ? '发送中...' : '发送' }}
        </button>
      </div>

      <!-- 语音输入按钮 -->
      <button
        class="voice-btn"
        :class="{ recording: isListening }"
        @mousedown="startListening"
        @mouseup="stopListening"
        @mouseleave="stopListening"
        @touchstart.prevent="startListening"
        @touchend.prevent="stopListening"
        :disabled="!store.state.session.connected || !asrConfigured"
        :title="asrConfigured ? '按住说话' : 'ASR未配置'"
      >
        <span class="voice-icon">{{ isListening ? '🔴' : '🎤' }}</span>
      </button>
    </div>

    <!-- 右侧状态 -->
    <div class="control-right">
      <div class="session-info" v-if="store.state.session.connected">
        <span class="session-label">会话ID:</span>
        <span class="session-id">{{ shortSessionId }}</span>
      </div>
      <button
        v-if="!store.state.session.connected"
        class="connect-btn"
        @click="handleConnect"
        :disabled="connecting"
      >
        {{ connecting ? '连接中...' : '开始会话' }}
      </button>
      <button
        v-else
        class="disconnect-btn"
        @click="handleDisconnect"
      >
        结束会话
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAppStore } from '../stores/app'
import { useAsr } from '../composables/useAsr'

const store = useAppStore()
const connecting = ref(false)
const sending = ref(false)

// ASR配置检查
const asrConfigured = computed(() => {
  const { appId, secretId, secretKey } = store.state.asr
  return !!(appId && secretId && secretKey)
})

// 初始化ASR
const { isListening, start: startAsr, stop: stopAsr } = useAsr({
  appId: store.state.asr.appId,
  secretId: store.state.asr.secretId,
  secretKey: store.state.asr.secretKey,
})

// 短会话ID
const shortSessionId = computed(() => {
  const id = store.state.session.sessionId
  return id ? id.substring(0, 8) + '...' : ''
})

// 发送消息
async function handleSend() {
  if (!store.state.ui.text.trim()) {
    return
  }

  if (!store.state.session.connected) {
    alert('请先点击"开始会话"连接后端服务')
    return
  }

  sending.value = true

  try {
    await store.sendMessage()
  } catch (error: any) {
    console.error('发送消息失败:', error)
    alert(`发送失败: ${error.message || '请检查后端服务'}`)
  } finally {
    sending.value = false
  }
}

// 开始录音
function startListening() {
  if (!asrConfigured.value || !store.state.session.connected) return

  store.state.asr.isListening = true
  startAsr({
    onFinished: async (text: string) => {
      if (text) {
        store.state.ui.text = text
        await store.sendMessage(text)
      }
      store.state.asr.isListening = false
    },
    onError: (error: any) => {
      console.error('ASR错误:', error)
      store.state.asr.isListening = false
    }
  })
}

// 停止录音
function stopListening() {
  if (isListening.value) {
    stopAsr()
    store.state.asr.isListening = false
  }
}

// 连接会话
async function handleConnect() {
  connecting.value = true

  try {
    // 先尝试连接虚拟人（如果已配置）
    if (!store.state.avatar.connected && store.state.avatar.appId && store.state.avatar.appSecret) {
      try {
        await store.connectAvatar()
      } catch (err) {
        console.warn('数字人连接失败，将继续创建会话:', err)
      }
    }

    // 创建会话
    await store.createSession()
  } catch (error: any) {
    console.error('连接失败:', error)
    alert(`连接失败: ${error.message || '请检查后端服务是否启动'}`)
  } finally {
    connecting.value = false
  }
}

// 断开连接
function handleDisconnect() {
  store.endSession()
}

// 重新开始
function handleRestart() {
  if (confirm('确定要重新开始吗？当前会话将被清除。')) {
    store.restart()
  }
}
</script>

<style scoped>
.control-bar {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  gap: 24px;
}

/* 左侧按钮组 */
.control-left {
  display: flex;
  gap: 12px;
}

.control-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.05);
  color: #fff;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.control-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.3);
}

.control-btn.active {
  background: rgba(0, 217, 255, 0.2);
  border-color: #00d9ff;
  color: #00d9ff;
}

.btn-icon {
  font-size: 18px;
}

/* 中间输入区 */
.control-center {
  flex: 1;
  max-width: 600px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 24px;
  padding: 4px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 0.2s;
}

.input-wrapper:focus-within {
  border-color: #00d9ff;
}

.text-input {
  flex: 1;
  padding: 10px 16px;
  background: transparent;
  border: none;
  outline: none;
  color: #fff;
  font-size: 14px;
}

.text-input::placeholder {
  color: rgba(255, 255, 255, 0.4);
}

.text-input:disabled {
  cursor: not-allowed;
}

.send-btn {
  padding: 10px 20px;
  background: linear-gradient(135deg, #00d9ff, #00ff88);
  border: none;
  border-radius: 20px;
  color: #000;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s;
}

.send-btn:hover:not(:disabled) {
  opacity: 0.9;
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 语音按钮 */
.voice-btn {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.voice-btn:hover:not(:disabled) {
  border-color: #00d9ff;
  background: rgba(0, 217, 255, 0.1);
}

.voice-btn.recording {
  border-color: #ff4444;
  background: rgba(255, 68, 68, 0.2);
  animation: pulse-recording 1s ease infinite;
}

.voice-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-icon {
  font-size: 24px;
}

@keyframes pulse-recording {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.05);
  }
}

/* 右侧状态 */
.control-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.session-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  font-size: 12px;
}

.session-label {
  color: rgba(255, 255, 255, 0.5);
}

.session-id {
  color: #00d9ff;
  font-family: monospace;
}

.connect-btn,
.disconnect-btn {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.connect-btn {
  background: linear-gradient(135deg, #00d9ff, #00ff88);
  color: #000;
}

.connect-btn:hover:not(:disabled) {
  opacity: 0.9;
}

.connect-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.disconnect-btn {
  background: rgba(255, 68, 68, 0.2);
  color: #ff6666;
  border: 1px solid rgba(255, 68, 68, 0.3);
}

.disconnect-btn:hover {
  background: rgba(255, 68, 68, 0.3);
}

/* 响应式 */
@media (max-width: 768px) {
  .control-bar {
    padding: 0 12px;
    gap: 12px;
  }

  .btn-text {
    display: none;
  }

  .control-btn {
    padding: 10px;
  }

  .session-info {
    display: none;
  }
}
</style>
