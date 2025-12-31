<template>
  <div class="app-container">
    <!-- 顶部导航栏 -->
    <header class="header">
      <div class="logo">ProductGuide AI</div>
      <div class="header-center">
        <span class="time">{{ currentTime }}</span>
        <span class="welcome">欢迎光临智能展厅</span>
      </div>
      <div class="header-right">
        <span class="status" :class="{ connected: store.state.session.connected }">
          {{ store.state.session.connected ? '会话中' : '未连接' }}
        </span>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="main-content">
      <!-- 数字人展示区 -->
      <div class="avatar-section">
        <DigitalAvatar />
      </div>

      <!-- 内容展示区 -->
      <div class="content-section">
        <ContentDisplay />
      </div>
    </main>

    <!-- 底部控制栏 -->
    <footer class="footer">
      <ControlBar />
    </footer>

    <!-- 配置面板（开发模式） -->
    <ConfigPanel v-if="showConfig" @close="showConfig = false" />

    <!-- 产品列表侧边栏 -->
    <ProductSidebar />

    <!-- 配置按钮 -->
    <button class="config-btn" @click="showConfig = true" title="配置">
      ⚙️
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useAppStore } from './stores/app'
import DigitalAvatar from './components/DigitalAvatar.vue'
import ContentDisplay from './components/ContentDisplay.vue'
import ControlBar from './components/ControlBar.vue'
import ConfigPanel from './components/ConfigPanel.vue'
import ProductSidebar from './components/ProductSidebar.vue'

const store = useAppStore()
const showConfig = ref(false)

// 当前时间
const currentTime = ref('')

function updateTime() {
  const now = new Date()
  currentTime.value = now.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

let timeInterval: ReturnType<typeof setInterval>

onMounted(() => {
  updateTime()
  timeInterval = setInterval(updateTime, 1000)

  // 加载产品列表
  store.loadProducts()
})

onUnmounted(() => {
  clearInterval(timeInterval)
})
</script>

<style scoped>
.app-container {
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: #fff;
  overflow: hidden;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  padding: 0 24px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.logo {
  font-size: 24px;
  font-weight: bold;
  background: linear-gradient(90deg, #00d9ff, #00ff88);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.header-center {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.time {
  font-size: 20px;
  font-weight: 500;
}

.welcome {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
}

.header-right .status {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.1);
}

.header-right .status.connected {
  background: rgba(0, 255, 136, 0.2);
  color: #00ff88;
}

.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.avatar-section {
  width: 40%;
  position: relative;
  background: linear-gradient(180deg, #1a1a2e 0%, #0f0f1a 100%);
}

.content-section {
  flex: 1;
  position: relative;
  background: rgba(255, 255, 255, 0.02);
  border-left: 1px solid rgba(255, 255, 255, 0.1);
}

.footer {
  height: 80px;
  background: rgba(255, 255, 255, 0.05);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.config-btn {
  position: fixed;
  bottom: 100px;
  right: 20px;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  font-size: 24px;
  cursor: pointer;
  transition: all 0.3s;
  z-index: 100;
}

.config-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: rotate(90deg);
}
</style>
