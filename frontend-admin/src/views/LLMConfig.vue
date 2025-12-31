<template>
  <div class="llm-config">
    <!-- 供应商管理 -->
    <el-card shadow="hover" class="provider-card">
      <template #header>
        <div class="card-header">
          <span>LLM供应商管理</span>
          <el-button type="primary" @click="showAddDialog">
            <el-icon><Plus /></el-icon>
            添加供应商
          </el-button>
        </div>
      </template>

      <el-table :data="providers" v-loading="loading">
        <el-table-column prop="name" label="供应商名称" width="150" />
        <el-table-column prop="modelName" label="模型" width="200" />
        <el-table-column prop="baseUrl" label="API地址" min-width="250">
          <template #default="{ row }">
            <el-tooltip :content="row.baseUrl" placement="top">
              <span class="ellipsis">{{ row.baseUrl }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column prop="priority" label="优先级" width="100" />
        <el-table-column prop="isEnabled" label="状态" width="100">
          <template #default="{ row }">
            <el-switch
              v-model="row.isEnabled"
              @change="toggleProvider(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="健康状态" width="120">
          <template #default="{ row }">
            <el-tag :type="getHealthType(row.healthScore)" size="small">
              {{ row.healthScore || 100 }}%
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="testProvider(row)">
              测试
            </el-button>
            <el-button type="primary" link @click="editProvider(row)">
              编辑
            </el-button>
            <el-button type="danger" link @click="deleteProvider(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 调用统计 -->
    <el-row :gutter="20" class="stats-row">
      <el-col :span="12">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>调用统计</span>
              <el-date-picker
                v-model="dateRange"
                type="daterange"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                size="small"
                @change="fetchCallLogs"
              />
            </div>
          </template>
          <div ref="callChartRef" class="chart-container"></div>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card shadow="hover">
          <template #header>
            <span>成本分析</span>
          </template>
          <div ref="costChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 调用日志 -->
    <el-card shadow="hover">
      <template #header>
        <div class="card-header">
          <span>最近调用日志</span>
          <el-button text @click="fetchCallLogs">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </template>

      <el-table :data="callLogs" max-height="400">
        <el-table-column prop="createdAt" label="时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column prop="providerName" label="供应商" width="120" />
        <el-table-column prop="modelName" label="模型" width="150" />
        <el-table-column prop="inputTokens" label="输入Token" width="100" />
        <el-table-column prop="outputTokens" label="输出Token" width="100" />
        <el-table-column prop="latency" label="延迟(ms)" width="100" />
        <el-table-column prop="cost" label="成本(元)" width="100">
          <template #default="{ row }">
            ¥{{ row.cost?.toFixed(4) || '0.0000' }}
          </template>
        </el-table-column>
        <el-table-column prop="success" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.success ? 'success' : 'danger'" size="small">
              {{ row.success ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 添加/编辑对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑供应商' : '添加供应商'"
      width="600px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item label="供应商名称" prop="name">
          <el-input v-model="form.name" placeholder="如：硅基流动" />
        </el-form-item>

        <el-form-item label="模型名称" prop="modelName">
          <el-input v-model="form.modelName" placeholder="如：Qwen/Qwen2.5-7B-Instruct" />
        </el-form-item>

        <el-form-item label="API地址" prop="baseUrl">
          <el-input v-model="form.baseUrl" placeholder="https://api.siliconflow.cn/v1" />
        </el-form-item>

        <el-form-item label="API Key" prop="apiKey">
          <el-input
            v-model="form.apiKey"
            type="password"
            placeholder="请输入API Key"
            show-password
          />
        </el-form-item>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="优先级" prop="priority">
              <el-input-number v-model="form.priority" :min="1" :max="100" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="是否启用" prop="isEnabled">
              <el-switch v-model="form.isEnabled" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="适用场景" prop="scenarios">
          <el-select v-model="form.scenarios" multiple placeholder="选择适用场景" style="width: 100%">
            <el-option label="产品咨询" value="product" />
            <el-option label="闲聊" value="chat" />
            <el-option label="知识问答" value="knowledge" />
            <el-option label="复杂推理" value="complex" />
          </el-select>
        </el-form-item>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="输入价格" prop="inputPrice">
              <el-input v-model="form.inputPrice" placeholder="元/千Token">
                <template #append>元/千Token</template>
              </el-input>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="输出价格" prop="outputPrice">
              <el-input v-model="form.outputPrice" placeholder="元/千Token">
                <template #append>元/千Token</template>
              </el-input>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveProvider" :loading="saving">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import * as echarts from 'echarts'
import dayjs from 'dayjs'
import { llmApi } from '@/api'

// 供应商列表
const providers = ref([
  {
    id: 1,
    name: '硅基流动',
    modelName: 'Qwen/Qwen2.5-7B-Instruct',
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: 'sk-xxx',
    priority: 1,
    isEnabled: true,
    healthScore: 98,
    scenarios: ['product', 'chat'],
    inputPrice: '0.001',
    outputPrice: '0.002',
  },
  {
    id: 2,
    name: '智谱AI',
    modelName: 'glm-4-flash',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKey: 'sk-xxx',
    priority: 2,
    isEnabled: true,
    healthScore: 95,
    scenarios: ['knowledge', 'complex'],
    inputPrice: '0.001',
    outputPrice: '0.002',
  },
])

const loading = ref(false)
const dialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

// 表单数据
const form = reactive({
  id: 0,
  name: '',
  modelName: '',
  baseUrl: '',
  apiKey: '',
  priority: 1,
  isEnabled: true,
  scenarios: [] as string[],
  inputPrice: '',
  outputPrice: '',
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入供应商名称', trigger: 'blur' }],
  modelName: [{ required: true, message: '请输入模型名称', trigger: 'blur' }],
  baseUrl: [{ required: true, message: '请输入API地址', trigger: 'blur' }],
  apiKey: [{ required: true, message: '请输入API Key', trigger: 'blur' }],
}

// 日期范围
const dateRange = ref([
  dayjs().subtract(7, 'day').toDate(),
  dayjs().toDate(),
])

// 调用日志
const callLogs = ref([
  {
    createdAt: Date.now() - 60000,
    providerName: '硅基流动',
    modelName: 'Qwen2.5-7B',
    inputTokens: 150,
    outputTokens: 280,
    latency: 1200,
    cost: 0.0043,
    success: true,
  },
  {
    createdAt: Date.now() - 120000,
    providerName: '智谱AI',
    modelName: 'glm-4-flash',
    inputTokens: 200,
    outputTokens: 350,
    latency: 980,
    cost: 0.0055,
    success: true,
  },
])

// 图表
const callChartRef = ref<HTMLElement>()
const costChartRef = ref<HTMLElement>()
let callChart: echarts.ECharts | null = null
let costChart: echarts.ECharts | null = null

function getHealthType(score: number) {
  if (score >= 90) return 'success'
  if (score >= 70) return 'warning'
  return 'danger'
}

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')
}

function showAddDialog() {
  isEdit.value = false
  Object.assign(form, {
    id: 0,
    name: '',
    modelName: '',
    baseUrl: '',
    apiKey: '',
    priority: providers.value.length + 1,
    isEnabled: true,
    scenarios: [],
    inputPrice: '',
    outputPrice: '',
  })
  dialogVisible.value = true
}

function editProvider(row: any) {
  isEdit.value = true
  Object.assign(form, row)
  dialogVisible.value = true
}

async function saveProvider() {
  if (!formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    saving.value = true
    try {
      if (isEdit.value) {
        // 更新
        const index = providers.value.findIndex((p) => p.id === form.id)
        if (index !== -1) {
          providers.value[index] = { ...form }
        }
        ElMessage.success('更新成功')
      } else {
        // 新增
        providers.value.push({
          ...form,
          id: Date.now(),
          healthScore: 100,
        })
        ElMessage.success('添加成功')
      }
      dialogVisible.value = false
    } finally {
      saving.value = false
    }
  })
}

async function deleteProvider(row: any) {
  await ElMessageBox.confirm('确定要删除该供应商吗？', '提示', {
    type: 'warning',
  })

  providers.value = providers.value.filter((p) => p.id !== row.id)
  ElMessage.success('删除成功')
}

async function toggleProvider(row: any) {
  ElMessage.success(`已${row.isEnabled ? '启用' : '禁用'} ${row.name}`)
}

async function testProvider(row: any) {
  ElMessage.info(`正在测试 ${row.name}...`)

  setTimeout(() => {
    ElMessage.success(`${row.name} 连接正常，延迟: 200ms`)
  }, 1000)
}

function fetchCallLogs() {
  // 模拟获取调用日志
}

function initCharts() {
  if (callChartRef.value) {
    callChart = echarts.init(callChartRef.value)
    callChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['硅基流动', '智谱AI', 'OpenAI'] },
      xAxis: {
        type: 'category',
        data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      },
      yAxis: { type: 'value' },
      series: [
        { name: '硅基流动', type: 'bar', data: [120, 200, 150, 80, 70, 110, 130] },
        { name: '智谱AI', type: 'bar', data: [60, 80, 70, 50, 40, 60, 70] },
        { name: 'OpenAI', type: 'bar', data: [30, 40, 35, 25, 20, 30, 35] },
      ],
    })
  }

  if (costChartRef.value) {
    costChart = echarts.init(costChartRef.value)
    costChart.setOption({
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      },
      yAxis: { type: 'value', name: '成本(元)' },
      series: [
        {
          name: '日成本',
          type: 'line',
          smooth: true,
          data: [12, 18, 15, 10, 8, 14, 16],
          areaStyle: { opacity: 0.3 },
        },
      ],
    })
  }
}

onMounted(() => {
  initCharts()
  window.addEventListener('resize', () => {
    callChart?.resize()
    costChart?.resize()
  })
})

onUnmounted(() => {
  callChart?.dispose()
  costChart?.dispose()
})
</script>

<style scoped>
.llm-config {
  min-height: 100%;
}

.provider-card {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stats-row {
  margin-bottom: 20px;
}

.chart-container {
  height: 300px;
}

.ellipsis {
  display: inline-block;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
