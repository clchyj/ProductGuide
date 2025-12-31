<template>
  <div class="visitors-page">
    <!-- 筛选栏 -->
    <el-card shadow="hover" class="filter-card">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
        </el-col>
        <el-col :span="4">
          <el-select v-model="filterType" placeholder="访客类型" clearable>
            <el-option label="新访客" value="new" />
            <el-option label="回访客" value="returning" />
            <el-option label="高意向" value="high_intent" />
          </el-select>
        </el-col>
        <el-col :span="4">
          <el-input
            v-model="searchQuery"
            placeholder="搜索访客ID..."
            prefix-icon="Search"
            clearable
          />
        </el-col>
        <el-col :span="10" class="action-buttons">
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="exportData">
            <el-icon><Download /></el-icon>
            导出数据
          </el-button>
        </el-col>
      </el-row>
    </el-card>

    <!-- 访客列表 -->
    <el-card shadow="hover">
      <el-table :data="visitorList" v-loading="loading" @row-click="viewDetail">
        <el-table-column prop="visitorId" label="访客ID" width="120" />
        <el-table-column prop="firstVisit" label="首次访问" width="180">
          <template #default="{ row }">
            {{ formatTime(row.firstVisit) }}
          </template>
        </el-table-column>
        <el-table-column prop="lastVisit" label="最近访问" width="180">
          <template #default="{ row }">
            {{ formatTime(row.lastVisit) }}
          </template>
        </el-table-column>
        <el-table-column prop="sessionCount" label="会话次数" width="100" />
        <el-table-column prop="messageCount" label="消息数" width="100" />
        <el-table-column label="浏览产品" min-width="200">
          <template #default="{ row }">
            <el-tag
              v-for="product in row.viewedProducts?.slice(0, 3)"
              :key="product"
              size="small"
              class="product-tag"
            >
              {{ product }}
            </el-tag>
            <span v-if="row.viewedProducts?.length > 3" class="more-count">
              +{{ row.viewedProducts.length - 3 }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="intentScore" label="意向评分" width="120">
          <template #default="{ row }">
            <el-progress
              :percentage="row.intentScore"
              :color="getIntentColor(row.intentScore)"
              :stroke-width="10"
            />
          </template>
        </el-table-column>
        <el-table-column label="标签" width="150">
          <template #default="{ row }">
            <el-tag
              v-for="tag in row.tags"
              :key="tag"
              size="small"
              :type="getTagType(tag)"
              class="visitor-tag"
            >
              {{ tag }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @change="fetchVisitorList"
        />
      </div>
    </el-card>

    <!-- 访客详情抽屉 -->
    <el-drawer v-model="drawerVisible" title="访客详情" size="600px">
      <div v-if="currentVisitor" class="visitor-detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="访客ID">
            {{ currentVisitor.visitorId }}
          </el-descriptions-item>
          <el-descriptions-item label="访问次数">
            {{ currentVisitor.sessionCount }}
          </el-descriptions-item>
          <el-descriptions-item label="首次访问">
            {{ formatTime(currentVisitor.firstVisit) }}
          </el-descriptions-item>
          <el-descriptions-item label="最近访问">
            {{ formatTime(currentVisitor.lastVisit) }}
          </el-descriptions-item>
          <el-descriptions-item label="意向评分" :span="2">
            <el-progress
              :percentage="currentVisitor.intentScore"
              :color="getIntentColor(currentVisitor.intentScore)"
              style="width: 200px"
            />
          </el-descriptions-item>
        </el-descriptions>

        <h4>浏览产品</h4>
        <el-tag
          v-for="product in currentVisitor.viewedProducts"
          :key="product"
          size="small"
          class="product-tag"
        >
          {{ product }}
        </el-tag>

        <h4>会话历史</h4>
        <el-timeline>
          <el-timeline-item
            v-for="session in currentVisitor.sessions"
            :key="session.id"
            :timestamp="formatTime(session.startTime)"
            placement="top"
          >
            <el-card shadow="hover">
              <p>消息数: {{ session.messageCount }}</p>
              <p>时长: {{ session.duration }}分钟</p>
            </el-card>
          </el-timeline-item>
        </el-timeline>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'

// 访客列表
const visitorList = ref([
  {
    visitorId: 'V001',
    firstVisit: Date.now() - 7 * 86400000,
    lastVisit: Date.now() - 3600000,
    sessionCount: 5,
    messageCount: 45,
    viewedProducts: ['智能机器人A1', 'AI助手Pro', '工业检测系统'],
    intentScore: 85,
    tags: ['高意向', '回访客'],
    sessions: [
      { id: 1, startTime: Date.now() - 3600000, messageCount: 12, duration: 15 },
      { id: 2, startTime: Date.now() - 86400000, messageCount: 8, duration: 10 },
    ],
  },
  {
    visitorId: 'V002',
    firstVisit: Date.now() - 2 * 86400000,
    lastVisit: Date.now() - 7200000,
    sessionCount: 2,
    messageCount: 18,
    viewedProducts: ['AI助手Pro'],
    intentScore: 60,
    tags: ['新访客'],
    sessions: [
      { id: 1, startTime: Date.now() - 7200000, messageCount: 10, duration: 8 },
    ],
  },
  {
    visitorId: 'V003',
    firstVisit: Date.now() - 14 * 86400000,
    lastVisit: Date.now() - 86400000,
    sessionCount: 8,
    messageCount: 72,
    viewedProducts: ['智能机器人A1', 'AI助手Pro', '工业检测系统', '智能客服系统'],
    intentScore: 92,
    tags: ['高意向', 'VIP'],
    sessions: [
      { id: 1, startTime: Date.now() - 86400000, messageCount: 15, duration: 20 },
    ],
  },
])

const loading = ref(false)
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(100)
const dateRange = ref<Date[]>([])
const filterType = ref('')
const searchQuery = ref('')

// 详情抽屉
const drawerVisible = ref(false)
const currentVisitor = ref<any>(null)

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm')
}

function getIntentColor(score: number) {
  if (score >= 80) return '#67C23A'
  if (score >= 60) return '#E6A23C'
  return '#909399'
}

function getTagType(tag: string): any {
  const map: Record<string, string> = {
    高意向: 'success',
    新访客: 'info',
    回访客: 'warning',
    VIP: 'danger',
  }
  return map[tag] || 'info'
}

function handleSearch() {
  currentPage.value = 1
  fetchVisitorList()
}

function fetchVisitorList() {
  loading.value = true
  setTimeout(() => {
    loading.value = false
  }, 500)
}

function viewDetail(row: any) {
  currentVisitor.value = row
  drawerVisible.value = true
}

function exportData() {
  ElMessage.success('正在导出数据...')
}

onMounted(() => {
  fetchVisitorList()
})
</script>

<style scoped>
.visitors-page {
  min-height: 100%;
}

.filter-card {
  margin-bottom: 20px;
}

.action-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.product-tag {
  margin-right: 4px;
  margin-bottom: 4px;
}

.visitor-tag {
  margin-right: 4px;
}

.more-count {
  font-size: 12px;
  color: #999;
}

.visitor-detail h4 {
  margin: 20px 0 10px 0;
  font-size: 14px;
  color: #333;
}
</style>
