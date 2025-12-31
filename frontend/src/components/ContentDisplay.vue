<template>
  <div class="content-display">
    <!-- 主内容区域 -->
    <div class="content-main">
      <!-- 空状态 -->
      <div v-if="!store.state.ui.currentContent && !store.state.currentProduct" class="empty-state">
        <div class="empty-icon">🎯</div>
        <h2>欢迎体验智能产品展示</h2>
        <p>与数字导览员对话，了解我们的产品</p>

        <!-- 产品加载中 -->
        <div v-if="loading" class="loading-products">
          <div class="loading-spinner"></div>
          <span>正在加载产品...</span>
        </div>

        <!-- 产品快捷按钮 -->
        <div class="quick-actions" v-else-if="store.state.products.length > 0">
          <p class="quick-title">快速了解产品:</p>
          <div class="quick-btns">
            <button
              v-for="product in store.state.products.slice(0, 3)"
              :key="product.id"
              class="quick-btn"
              @click="selectProduct(product.id)"
            >
              <span class="product-icon">{{ getProductIcon(product.category) }}</span>
              {{ product.name }}
            </button>
          </div>
        </div>

        <!-- 加载失败 -->
        <div v-else class="load-failed">
          <p>暂无产品数据</p>
          <button class="retry-btn" @click="retryLoad">重新加载</button>
        </div>
      </div>

      <!-- 产品详情 -->
      <div v-else-if="store.state.currentProduct" class="product-detail">
        <div class="product-header">
          <div class="header-left">
            <h2>{{ store.state.currentProduct.name }}</h2>
            <span class="product-category">{{ store.state.currentProduct.category }}</span>
          </div>
          <button class="back-btn" @click="clearProduct">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            返回
          </button>
        </div>

        <div class="product-content">
          <!-- 媒体展示 -->
          <div class="media-display" v-if="store.state.ui.currentContent">
            <!-- 视频 -->
            <video
              v-if="store.state.ui.currentContent.type === 'video'"
              :src="store.state.ui.currentContent.url"
              controls
              autoplay
              class="media-video"
            ></video>

            <!-- 图片 -->
            <img
              v-else-if="store.state.ui.currentContent.type === 'image'"
              :src="store.state.ui.currentContent.url"
              :alt="store.state.ui.currentContent.title"
              class="media-image"
            />

            <!-- 图表 -->
            <div
              v-else-if="store.state.ui.currentContent.type === 'chart'"
              class="media-chart"
            >
              <!-- ECharts 图表将在这里渲染 -->
            </div>
          </div>

          <!-- 默认产品展示区 -->
          <div v-else class="media-display default-display">
            <div class="product-icon-large">
              {{ getProductIcon(store.state.currentProduct.category) }}
            </div>
          </div>

          <!-- 产品描述 -->
          <div class="product-description">
            <p>{{ store.state.currentProduct.description }}</p>
          </div>

          <!-- 产品特性 -->
          <div class="product-features" v-if="store.state.currentProduct.features?.length">
            <h3>核心特性</h3>
            <ul>
              <li v-for="(feature, index) in store.state.currentProduct.features" :key="index">
                <span class="feature-icon">✓</span>
                {{ feature }}
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- 对话历史 -->
      <div class="dialogue-panel" :class="{ show: showDialogue }">
        <div class="dialogue-header">
          <h3>对话记录</h3>
          <button class="toggle-btn" @click="showDialogue = !showDialogue">
            {{ showDialogue ? '收起' : '展开' }}
          </button>
        </div>
        <div class="dialogue-list" v-show="showDialogue">
          <div
            v-for="(item, index) in store.dialogueHistory"
            :key="index"
            class="dialogue-item"
            :class="item.role"
          >
            <span class="dialogue-role">{{ item.role === 'visitor' ? '访客' : '助手' }}</span>
            <p class="dialogue-content">{{ item.content }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useAppStore } from '../stores/app'

const store = useAppStore()
const showDialogue = ref(false)
const loading = ref(false)

// 根据分类获取图标
function getProductIcon(category: string | undefined): string {
  const icons: Record<string, string> = {
    '软件产品': '💻',
    '数据服务': '📊',
    '数字人': '🤖',
    '硬件设备': '🖥️',
    '解决方案': '🎯',
    '云服务': '☁️',
  }
  return icons[category || ''] || '📦'
}

function selectProduct(productId: string) {
  store.showProduct(productId)
}

function clearProduct() {
  store.state.currentProduct = null
  store.state.ui.currentContent = null
}

// 加载产品
async function loadProducts() {
  if (store.state.products.length > 0) return

  loading.value = true
  try {
    await store.loadProducts()
    console.log('ContentDisplay: 产品加载完成，数量:', store.state.products.length)
  } catch (error) {
    console.error('ContentDisplay: 加载产品失败:', error)
  } finally {
    loading.value = false
  }
}

// 重新加载
async function retryLoad() {
  loading.value = true
  try {
    await store.loadProducts()
  } catch (error) {
    console.error('重新加载产品失败:', error)
  } finally {
    loading.value = false
  }
}

// 组件挂载时加载产品
onMounted(() => {
  console.log('ContentDisplay mounted, 当前产品数:', store.state.products.length)
  loadProducts()
})

// 监听产品变化
watch(() => store.state.products.length, (newLen) => {
  console.log('产品列表更新，数量:', newLen)
})
</script>

<style scoped>
.content-display {
  width: 100%;
  height: 100%;
  display: flex;
  position: relative;
}

/* 主内容区 */
.content-main {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}

/* 空状态 */
.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.empty-icon {
  font-size: 72px;
  margin-bottom: 24px;
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

.empty-state h2 {
  margin: 0 0 12px 0;
  font-size: 28px;
  background: linear-gradient(90deg, #00d9ff, #00ff88);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.empty-state > p {
  margin: 0 0 32px 0;
  color: rgba(255, 255, 255, 0.6);
  font-size: 16px;
}

/* 加载状态 */
.loading-products {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: rgba(255, 255, 255, 0.6);
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #00d9ff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 加载失败 */
.load-failed {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.load-failed p {
  color: rgba(255, 255, 255, 0.5);
  margin: 0;
}

.retry-btn {
  padding: 10px 24px;
  background: rgba(0, 217, 255, 0.2);
  border: 1px solid #00d9ff;
  color: #00d9ff;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.retry-btn:hover {
  background: rgba(0, 217, 255, 0.3);
}

/* 产品快捷按钮 */
.quick-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.quick-title {
  margin: 0;
  color: rgba(255, 255, 255, 0.7);
  font-size: 14px;
}

.quick-btns {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

.quick-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border: 1px solid rgba(0, 217, 255, 0.5);
  background: rgba(0, 217, 255, 0.1);
  color: #00d9ff;
  border-radius: 24px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.quick-btn:hover {
  background: rgba(0, 217, 255, 0.2);
  transform: translateY(-2px);
}

.quick-btn .product-icon {
  font-size: 18px;
}

/* 产品详情 */
.product-detail {
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.product-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.product-header h2 {
  margin: 0;
  font-size: 28px;
}

.product-category {
  padding: 6px 14px;
  background: rgba(0, 255, 136, 0.1);
  color: #00ff88;
  border-radius: 16px;
  font-size: 14px;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.back-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.media-display {
  width: 100%;
  min-height: 300px;
  max-height: 400px;
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 24px;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.default-display {
  background: linear-gradient(135deg, rgba(0, 217, 255, 0.1), rgba(0, 255, 136, 0.1));
}

.product-icon-large {
  font-size: 96px;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.05); opacity: 0.8; }
}

.media-video,
.media-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.product-description {
  font-size: 16px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 24px;
  padding: 20px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 12px;
}

.product-description p {
  margin: 0;
}

.product-features h3 {
  margin: 0 0 16px 0;
  font-size: 18px;
  color: #00d9ff;
}

.product-features ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 12px;
}

.product-features li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
  border-left: 3px solid #00d9ff;
  transition: all 0.2s;
}

.product-features li:hover {
  background: rgba(255, 255, 255, 0.08);
  transform: translateX(4px);
}

.feature-icon {
  width: 24px;
  height: 24px;
  background: rgba(0, 255, 136, 0.2);
  color: #00ff88;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}

/* 对话面板 */
.dialogue-panel {
  position: fixed;
  bottom: 100px;
  right: 80px;
  width: 360px;
  max-height: 400px;
  background: rgba(0, 0, 0, 0.9);
  border-radius: 12px;
  overflow: hidden;
  z-index: 50;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.dialogue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.dialogue-header h3 {
  margin: 0;
  font-size: 14px;
}

.toggle-btn {
  padding: 4px 12px;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.toggle-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.dialogue-list {
  max-height: 300px;
  overflow-y: auto;
  padding: 12px;
}

.dialogue-item {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
}

.dialogue-item.visitor {
  background: rgba(0, 217, 255, 0.1);
}

.dialogue-item.assistant {
  background: rgba(0, 255, 136, 0.1);
}

.dialogue-role {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
  display: block;
  margin-bottom: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.dialogue-content {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}
</style>
