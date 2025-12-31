<template>
  <div class="digital-avatar">
    <!-- SDK 渲染容器 -->
    <div :id="containerId" class="sdk-container"></div>

    <!-- 字幕显示 -->
    <div v-show="store.state.ui.subTitleText" class="subtitle">
      {{ store.state.ui.subTitleText }}
    </div>

    <!-- 语音输入动画 -->
    <div v-show="store.state.asr.isListening" class="voice-animation">
      <div class="pulse-ring"></div>
      <div class="pulse-ring delay-1"></div>
      <div class="pulse-ring delay-2"></div>
      <span class="mic-icon">🎤</span>
    </div>

    <!-- 加载状态 -->
    <div v-if="!store.state.avatar.connected" class="loading-placeholder">
      <div class="loading-spinner"></div>
      <div class="loading-text">正在连接数字人...</div>
    </div>

    <!-- 状态指示 -->
    <div class="avatar-status" v-if="store.state.avatar.connected">
      <span class="status-dot" :class="avatarStatusClass"></span>
      <span class="status-text">{{ avatarStatusText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAppStore } from '../stores/app'
import { avatarService } from '../services/avatar'

const store = useAppStore()

// 获取容器ID
const containerId = computed(() => avatarService.getContainerId())

// 虚拟人状态
const avatarStatusClass = computed(() => ({
  speaking: store.avatarState === 'speak',
  thinking: store.avatarState === 'think',
  idle: store.avatarState === '' || store.avatarState === 'idle',
}))

const avatarStatusText = computed(() => {
  switch (store.avatarState) {
    case 'speak':
      return '正在说话'
    case 'think':
      return '正在思考'
    default:
      return '等待中'
  }
})
</script>

<style scoped>
.digital-avatar {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}

.sdk-container {
  width: 100%;
  height: 100%;
}

.subtitle {
  position: absolute;
  z-index: 100;
  bottom: 120px;
  left: 50%;
  transform: translateX(-50%);
  max-width: 90%;
  padding: 12px 24px;
  font-size: 18px;
  color: #fff;
  background: rgba(0, 0, 0, 0.7);
  border-radius: 12px;
  backdrop-filter: blur(10px);
  text-align: center;
  word-break: break-word;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.voice-animation {
  position: absolute;
  left: 50%;
  bottom: 200px;
  transform: translateX(-50%);
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 101;
}

.pulse-ring {
  position: absolute;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  border: 2px solid #00d9ff;
  animation: pulse 1.5s ease-out infinite;
}

.pulse-ring.delay-1 {
  animation-delay: 0.5s;
}

.pulse-ring.delay-2 {
  animation-delay: 1s;
}

@keyframes pulse {
  0% {
    transform: scale(0.8);
    opacity: 1;
  }
  100% {
    transform: scale(2);
    opacity: 0;
  }
}

.mic-icon {
  font-size: 32px;
  z-index: 1;
}

.loading-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
}

.loading-spinner {
  width: 50px;
  height: 50px;
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-top-color: #00d9ff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-text {
  margin-top: 16px;
  font-size: 16px;
  color: rgba(255, 255, 255, 0.8);
}

.avatar-status {
  position: absolute;
  top: 20px;
  left: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 20px;
  font-size: 14px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #666;
}

.status-dot.speaking {
  background: #00ff88;
  animation: blink 0.5s ease infinite;
}

.status-dot.thinking {
  background: #00d9ff;
  animation: blink 1s ease infinite;
}

.status-dot.idle {
  background: #888;
}

@keyframes blink {
  50% {
    opacity: 0.5;
  }
}

.status-text {
  color: rgba(255, 255, 255, 0.8);
}
</style>
