<template>
  <div class="sessions-page">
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
          <el-input
            v-model="searchQuery"
            placeholder="搜索会话ID..."
            prefix-icon="Search"
            clearable
          />
        </el-col>
        <el-col :span="14" class="action-buttons">
          <el-button type="primary" @click="handleSearch">搜索</el-button>
        </el-col>
      </el-row>
    </el-card>

    <!-- 会话列表 -->
    <el-card shadow="hover">
      <el-table :data="sessionList" v-loading="loading" @row-click="viewDetail">
        <el-table-column prop="sessionId" label="会话ID" width="200">
          <template #default="{ row }">
            <el-link type="primary">{{ row.sessionId.substring(0, 16) }}...</el-link>
          </template>
        </el-table-column>
        <el-table-column prop="visitorId" label="访客ID" width="120" />
        <el-table-column prop="startTime" label="开始时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.startTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="endTime" label="结束时间" width="180">
          <template #default="{ row }">
            {{ row.endTime ? formatTime(row.endTime) : '进行中' }}
          </template>
        </el-table-column>
        <el-table-column prop="messageCount" label="消息数" width="100" />
        <el-table-column prop="duration" label="时长" width="100">
          <template #default="{ row }">
            {{ row.duration }}分钟
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.endTime ? 'info' : 'success'" size="small">
              {{ row.endTime ? '已结束' : '进行中' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="满意度" width="120">
          <template #default="{ row }">
            <el-rate v-model="row.satisfaction" disabled size="small" />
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
          @change="fetchSessionList"
        />
      </div>
    </el-card>

    <!-- 会话详情抽屉 -->
    <el-drawer v-model="drawerVisible" title="会话详情" size="700px">
      <div v-if="currentSession" class="session-detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="会话ID" :span="2">
            {{ currentSession.sessionId }}
          </el-descriptions-item>
          <el-descriptions-item label="访客ID">
            {{ currentSession.visitorId }}
          </el-descriptions-item>
          <el-descriptions-item label="消息数">
            {{ currentSession.messageCount }}
          </el-descriptions-item>
          <el-descriptions-item label="开始时间">
            {{ formatTime(currentSession.startTime) }}
          </el-descriptions-item>
          <el-descriptions-item label="结束时间">
            {{ currentSession.endTime ? formatTime(currentSession.endTime) : '进行中' }}
          </el-descriptions-item>
        </el-descriptions>

        <h4>对话记录</h4>
        <div class="dialogue-list">
          <div
            v-for="(msg, index) in currentSession.dialogues"
            :key="index"
            class="dialogue-item"
            :class="msg.role"
          >
            <div class="dialogue-header">
              <span class="dialogue-role">{{ msg.role === 'visitor' ? '访客' : '助手' }}</span>
              <span class="dialogue-time">{{ formatTime(msg.timestamp) }}</span>
            </div>
            <div class="dialogue-content">{{ msg.content }}</div>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import dayjs from 'dayjs'

// 会话列表
const sessionList = ref([
  {
    sessionId: 'sess_abc123def456',
    visitorId: 'V001',
    startTime: Date.now() - 3600000,
    endTime: Date.now() - 2400000,
    messageCount: 15,
    duration: 20,
    satisfaction: 4,
    dialogues: [
      { role: 'assistant', content: '您好，欢迎光临智能展厅！', timestamp: Date.now() - 3600000 },
      { role: 'visitor', content: '我想了解一下你们的机器人产品', timestamp: Date.now() - 3540000 },
      { role: 'assistant', content: '我们有多款智能机器人产品...', timestamp: Date.now() - 3480000 },
    ],
  },
  {
    sessionId: 'sess_xyz789ghi012',
    visitorId: 'V002',
    startTime: Date.now() - 7200000,
    endTime: null,
    messageCount: 8,
    duration: 15,
    satisfaction: 5,
    dialogues: [
      { role: 'assistant', content: '您好，有什么可以帮助您的？', timestamp: Date.now() - 7200000 },
      { role: 'visitor', content: 'AI助手能做什么？', timestamp: Date.now() - 7140000 },
    ],
  },
])

const loading = ref(false)
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(50)
const dateRange = ref<Date[]>([])
const searchQuery = ref('')

// 详情抽屉
const drawerVisible = ref(false)
const currentSession = ref<any>(null)

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')
}

function handleSearch() {
  currentPage.value = 1
  fetchSessionList()
}

function fetchSessionList() {
  loading.value = true
  setTimeout(() => {
    loading.value = false
  }, 500)
}

function viewDetail(row: any) {
  currentSession.value = row
  drawerVisible.value = true
}

onMounted(() => {
  fetchSessionList()
})
</script>

<style scoped>
.sessions-page {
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

.session-detail h4 {
  margin: 20px 0 10px 0;
  font-size: 14px;
  color: #333;
}

.dialogue-list {
  max-height: 500px;
  overflow-y: auto;
}

.dialogue-item {
  margin-bottom: 16px;
  padding: 12px;
  border-radius: 8px;
}

.dialogue-item.visitor {
  background: #ecf5ff;
  margin-left: 40px;
}

.dialogue-item.assistant {
  background: #f0f9eb;
  margin-right: 40px;
}

.dialogue-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}

.dialogue-role {
  font-weight: bold;
}

.dialogue-time {
  color: #999;
}

.dialogue-content {
  font-size: 14px;
  line-height: 1.6;
}
</style>
