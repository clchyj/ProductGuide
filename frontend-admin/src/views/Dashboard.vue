<template>
  <div class="dashboard">
    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stat-cards">
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon visitors">
            <el-icon><User /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.todayVisitors }}</div>
            <div class="stat-label">今日访客</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon sessions">
            <el-icon><ChatDotRound /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.todaySessions }}</div>
            <div class="stat-label">今日会话</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon llm">
            <el-icon><Cpu /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.llmCalls }}</div>
            <div class="stat-label">LLM调用次数</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon cost">
            <el-icon><Money /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">¥{{ stats.todayCost }}</div>
            <div class="stat-label">今日成本</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表区域 -->
    <el-row :gutter="20" class="chart-row">
      <el-col :span="16">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>访客趋势</span>
              <el-radio-group v-model="visitorRange" size="small">
                <el-radio-button label="7">近7天</el-radio-button>
                <el-radio-button label="30">近30天</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div ref="visitorChartRef" class="chart-container"></div>
        </el-card>
      </el-col>

      <el-col :span="8">
        <el-card shadow="hover">
          <template #header>
            <span>LLM调用分布</span>
          </template>
          <div ref="llmPieChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 实时数据 -->
    <el-row :gutter="20" class="data-row">
      <el-col :span="12">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>活跃会话</span>
              <el-tag type="success" size="small">实时</el-tag>
            </div>
          </template>
          <el-table :data="activeSessions" max-height="300">
            <el-table-column prop="visitorId" label="访客ID" width="120" />
            <el-table-column prop="startTime" label="开始时间" width="160">
              <template #default="{ row }">
                {{ formatTime(row.startTime) }}
              </template>
            </el-table-column>
            <el-table-column prop="messageCount" label="消息数" width="80" />
            <el-table-column prop="status" label="状态">
              <template #default="{ row }">
                <el-tag :type="row.status === 'active' ? 'success' : 'info'" size="small">
                  {{ row.status === 'active' ? '进行中' : '空闲' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>热门产品</span>
              <el-link type="primary">查看全部</el-link>
            </div>
          </template>
          <el-table :data="hotProducts" max-height="300">
            <el-table-column prop="name" label="产品名称" />
            <el-table-column prop="viewCount" label="浏览次数" width="100" />
            <el-table-column prop="inquiryCount" label="咨询次数" width="100" />
            <el-table-column label="转化率" width="100">
              <template #default="{ row }">
                {{ row.conversionRate }}%
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { dashboardApi } from '@/api'

// 统计数据
const stats = reactive({
  todayVisitors: 0,
  todaySessions: 0,
  llmCalls: 0,
  todayCost: '0.00',
})

// 图表相关
const visitorChartRef = ref<HTMLElement>()
const llmPieChartRef = ref<HTMLElement>()
const visitorRange = ref('7')
let visitorChart: echarts.ECharts | null = null
let llmPieChart: echarts.ECharts | null = null

// 活跃会话
const activeSessions = ref([
  { visitorId: 'V001', startTime: Date.now() - 300000, messageCount: 5, status: 'active' },
  { visitorId: 'V002', startTime: Date.now() - 600000, messageCount: 3, status: 'idle' },
  { visitorId: 'V003', startTime: Date.now() - 120000, messageCount: 8, status: 'active' },
])

// 热门产品
const hotProducts = ref([
  { name: '智能机器人A1', viewCount: 156, inquiryCount: 42, conversionRate: 26.9 },
  { name: 'AI助手Pro', viewCount: 128, inquiryCount: 35, conversionRate: 27.3 },
  { name: '工业检测系统', viewCount: 98, inquiryCount: 28, conversionRate: 28.6 },
  { name: '智能客服系统', viewCount: 87, inquiryCount: 22, conversionRate: 25.3 },
])

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm')
}

function initVisitorChart() {
  if (!visitorChartRef.value) return

  visitorChart = echarts.init(visitorChartRef.value)

  const days = parseInt(visitorRange.value)
  const dates = []
  const visitors = []
  const sessions = []

  for (let i = days - 1; i >= 0; i--) {
    dates.push(dayjs().subtract(i, 'day').format('MM-DD'))
    visitors.push(Math.floor(Math.random() * 100) + 50)
    sessions.push(Math.floor(Math.random() * 150) + 80)
  }

  visitorChart.setOption({
    tooltip: {
      trigger: 'axis',
    },
    legend: {
      data: ['访客数', '会话数'],
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates,
    },
    yAxis: {
      type: 'value',
    },
    series: [
      {
        name: '访客数',
        type: 'line',
        smooth: true,
        data: visitors,
        areaStyle: {
          opacity: 0.3,
        },
      },
      {
        name: '会话数',
        type: 'line',
        smooth: true,
        data: sessions,
        areaStyle: {
          opacity: 0.3,
        },
      },
    ],
  })
}

function initLLMPieChart() {
  if (!llmPieChartRef.value) return

  llmPieChart = echarts.init(llmPieChartRef.value)

  llmPieChart.setOption({
    tooltip: {
      trigger: 'item',
      formatter: '{a} <br/>{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      left: 'left',
    },
    series: [
      {
        name: 'LLM调用',
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: false,
          position: 'center',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold',
          },
        },
        labelLine: {
          show: false,
        },
        data: [
          { value: 435, name: '硅基流动' },
          { value: 310, name: '智谱AI' },
          { value: 234, name: 'OpenAI' },
          { value: 135, name: '豆包' },
        ],
      },
    ],
  })
}

async function fetchStats() {
  try {
    // 模拟数据，实际应从API获取
    stats.todayVisitors = Math.floor(Math.random() * 100) + 50
    stats.todaySessions = Math.floor(Math.random() * 150) + 80
    stats.llmCalls = Math.floor(Math.random() * 500) + 200
    stats.todayCost = (Math.random() * 50 + 10).toFixed(2)
  } catch (error) {
    console.error('获取统计数据失败:', error)
  }
}

watch(visitorRange, () => {
  initVisitorChart()
})

onMounted(() => {
  fetchStats()
  initVisitorChart()
  initLLMPieChart()

  // 响应窗口大小变化
  window.addEventListener('resize', () => {
    visitorChart?.resize()
    llmPieChart?.resize()
  })
})

onUnmounted(() => {
  visitorChart?.dispose()
  llmPieChart?.dispose()
})
</script>

<style scoped>
.dashboard {
  min-height: 100%;
}

.stat-cards {
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  align-items: center;
}

.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  padding: 20px;
  width: 100%;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #fff;
  margin-right: 16px;
}

.stat-icon.visitors {
  background: linear-gradient(135deg, #667eea, #764ba2);
}

.stat-icon.sessions {
  background: linear-gradient(135deg, #11998e, #38ef7d);
}

.stat-icon.llm {
  background: linear-gradient(135deg, #fc4a1a, #f7b733);
}

.stat-icon.cost {
  background: linear-gradient(135deg, #4facfe, #00f2fe);
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}

.chart-row,
.data-row {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.chart-container {
  height: 300px;
}
</style>
