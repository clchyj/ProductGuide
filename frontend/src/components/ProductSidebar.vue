<template>
  <Teleport to="body">
    <!-- 遮罩层 -->
    <Transition name="fade">
      <div
        v-if="isVisible"
        class="sidebar-overlay"
        @click="closeSidebar"
      ></div>
    </Transition>

    <!-- 侧边栏 -->
    <Transition name="slide">
      <div v-if="isVisible" class="product-sidebar">
        <!-- 头部 -->
        <div class="sidebar-header">
          <h3>产品列表</h3>
          <button class="close-btn" @click="closeSidebar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="loading-state">
          <div class="loading-spinner"></div>
          <span>加载中...</span>
        </div>

        <!-- 空状态 -->
        <div v-else-if="products.length === 0" class="empty-state">
          <div class="empty-icon">📦</div>
          <p>暂无产品数据</p>
          <button class="retry-btn" @click="loadProducts">重新加载</button>
        </div>

        <!-- 产品列表 -->
        <div v-else class="product-list">
          <div
            v-for="product in products"
            :key="product.id"
            class="product-item"
            :class="{ active: currentProductId === product.id }"
            @click="selectProduct(product)"
          >
            <!-- 产品图标/缩略图 -->
            <div class="product-icon">
              <img
                v-if="product.thumbnail"
                :src="product.thumbnail"
                :alt="product.name"
              />
              <span v-else class="default-icon">{{ getProductIcon(product.category) }}</span>
            </div>

            <!-- 产品信息 -->
            <div class="product-info">
              <h4 class="product-name">{{ product.name }}</h4>
              <span class="product-category">{{ product.category || '未分类' }}</span>
              <p class="product-desc">{{ truncateText(product.description, 40) }}</p>
            </div>

            <!-- 选中指示器 -->
            <div v-if="currentProductId === product.id" class="active-indicator"></div>
          </div>
        </div>

        <!-- 底部统计 -->
        <div class="sidebar-footer">
          <span>共 {{ products.length }} 个产品</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAppStore } from '../stores/app'
import type { Product } from '../types'

const store = useAppStore()
const loading = ref(false)

// 计算属性
const isVisible = computed(() => store.state.ui.showProductList)
const products = computed(() => store.state.products)
const currentProductId = computed(() => store.state.currentProduct?.id)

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

// 截断文本
function truncateText(text: string | undefined, maxLen: number): string {
  if (!text) return ''
  return text.length > maxLen ? text.substring(0, maxLen) + '...' : text
}

// 关闭侧边栏
function closeSidebar() {
  store.toggleProductList()
}

// 加载产品列表
async function loadProducts() {
  loading.value = true
  try {
    await store.loadProducts()
  } catch (error) {
    console.error('加载产品失败:', error)
  } finally {
    loading.value = false
  }
}

// 选择产品
function selectProduct(product: Product) {
  store.showProduct(product.id)
  // 选择后关闭侧边栏
  closeSidebar()
}

// 监听显示状态，首次显示时加载数据
watch(isVisible, (visible) => {
  if (visible && products.value.length === 0) {
    loadProducts()
  }
})

// 组件挂载时如果产品列表为空则加载
onMounted(() => {
  if (products.value.length === 0) {
    loadProducts()
  }
})
</script>

<style scoped>
/* 遮罩层 */
.sidebar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
}

/* 侧边栏 */
.product-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  width: 320px;
  height: 100vh;
  background: linear-gradient(180deg, #1a1a2e 0%, #16213e 100%);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  box-shadow: 4px 0 20px rgba(0, 0, 0, 0.5);
}

/* 头部 */
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 0, 0, 0.2);
}

.sidebar-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #fff;
}

.close-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.close-btn:hover {
  background: rgba(255, 68, 68, 0.3);
  color: #ff6666;
}

.close-btn:active {
  transform: scale(0.95);
}

/* 加载状态 */
.loading-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: rgba(255, 255, 255, 0.6);
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #00d9ff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 空状态 */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}

.empty-state .empty-icon {
  font-size: 48px;
}

.empty-state p {
  margin: 0;
  color: rgba(255, 255, 255, 0.6);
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

/* 产品列表 */
.product-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.product-list::-webkit-scrollbar {
  width: 6px;
}

.product-list::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
}

.product-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

.product-list::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* 产品项 */
.product-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px;
  margin-bottom: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.product-item:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.1);
}

.product-item.active {
  background: rgba(0, 217, 255, 0.15);
  border-color: rgba(0, 217, 255, 0.5);
}

/* 产品图标 */
.product-icon {
  width: 56px;
  height: 56px;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.product-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.product-icon .default-icon {
  font-size: 28px;
}

/* 产品信息 */
.product-info {
  flex: 1;
  min-width: 0;
}

.product-name {
  margin: 0 0 6px 0;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.product-category {
  display: inline-block;
  padding: 2px 8px;
  background: rgba(0, 255, 136, 0.15);
  color: #00ff88;
  font-size: 11px;
  border-radius: 4px;
  margin-bottom: 6px;
}

.product-desc {
  margin: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
  line-height: 1.4;
}

/* 选中指示器 */
.active-indicator {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 4px;
  height: 32px;
  background: #00d9ff;
  border-radius: 0 4px 4px 0;
}

/* 底部 */
.sidebar-footer {
  padding: 16px 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 0, 0, 0.2);
  text-align: center;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.5);
}

/* 过渡动画 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-enter-active,
.slide-leave-active {
  transition: transform 0.3s ease;
}

.slide-enter-from,
.slide-leave-to {
  transform: translateX(-100%);
}

/* 响应式 */
@media (max-width: 480px) {
  .product-sidebar {
    width: 100%;
  }
}
</style>
