<template>
  <div class="knowledge-page">
    <!-- 搜索和操作栏 -->
    <el-card shadow="hover" class="search-card">
      <el-row :gutter="20">
        <el-col :span="8">
          <el-input
            v-model="searchQuery"
            placeholder="搜索知识库..."
            prefix-icon="Search"
            clearable
            @keyup.enter="handleSearch"
          />
        </el-col>
        <el-col :span="6">
          <el-select v-model="filterCategory" placeholder="选择分类" clearable>
            <el-option label="产品介绍" value="product" />
            <el-option label="技术参数" value="tech" />
            <el-option label="常见问题" value="faq" />
            <el-option label="使用指南" value="guide" />
          </el-select>
        </el-col>
        <el-col :span="10" class="action-buttons">
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button type="success" @click="showAddDialog">
            <el-icon><Plus /></el-icon>
            新增知识
          </el-button>
          <el-button @click="showImportDialog">
            <el-icon><Upload /></el-icon>
            批量导入
          </el-button>
        </el-col>
      </el-row>
    </el-card>

    <!-- 知识列表 -->
    <el-card shadow="hover">
      <el-table :data="knowledgeList" v-loading="loading">
        <el-table-column type="selection" width="50" />
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="title" label="标题" min-width="200">
          <template #default="{ row }">
            <el-link type="primary" @click="viewDetail(row)">
              {{ row.title }}
            </el-link>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="分类" width="120">
          <template #default="{ row }">
            <el-tag size="small">{{ getCategoryLabel(row.category) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="productName" label="关联产品" width="150" />
        <el-table-column prop="hitCount" label="命中次数" width="100" />
        <el-table-column prop="updatedAt" label="更新时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.updatedAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="editKnowledge(row)">
              编辑
            </el-button>
            <el-button type="danger" link @click="deleteKnowledge(row)">
              删除
            </el-button>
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
          @change="fetchKnowledgeList"
        />
      </div>
    </el-card>

    <!-- 新增/编辑对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑知识' : '新增知识'"
      width="700px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="form.title" placeholder="请输入标题" />
        </el-form-item>

        <el-form-item label="分类" prop="category">
          <el-select v-model="form.category" placeholder="选择分类">
            <el-option label="产品介绍" value="product" />
            <el-option label="技术参数" value="tech" />
            <el-option label="常见问题" value="faq" />
            <el-option label="使用指南" value="guide" />
          </el-select>
        </el-form-item>

        <el-form-item label="关联产品" prop="productId">
          <el-select v-model="form.productId" placeholder="选择关联产品" clearable>
            <el-option
              v-for="product in productList"
              :key="product.id"
              :label="product.name"
              :value="product.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="关键词" prop="keywords">
          <el-select
            v-model="form.keywords"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="输入关键词后回车"
          />
        </el-form-item>

        <el-form-item label="内容" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="8"
            placeholder="请输入知识内容"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveKnowledge" :loading="saving">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 批量导入对话框 -->
    <el-dialog v-model="importDialogVisible" title="批量导入" width="500px">
      <el-upload
        drag
        action="#"
        :auto-upload="false"
        :on-change="handleFileChange"
        accept=".json,.csv,.xlsx"
      >
        <el-icon class="el-icon--upload"><upload-filled /></el-icon>
        <div class="el-upload__text">
          将文件拖到此处，或<em>点击上传</em>
        </div>
        <template #tip>
          <div class="el-upload__tip">
            支持 JSON、CSV、Excel 格式，<el-link type="primary">下载模板</el-link>
          </div>
        </template>
      </el-upload>

      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleImport" :loading="importing">
          导入
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import dayjs from 'dayjs'

// 列表数据
const knowledgeList = ref([
  {
    id: 1,
    title: '智能机器人A1产品介绍',
    category: 'product',
    productId: 'p001',
    productName: '智能机器人A1',
    keywords: ['机器人', 'A1', '智能'],
    content: '智能机器人A1是一款先进的...',
    hitCount: 156,
    updatedAt: Date.now() - 86400000,
  },
  {
    id: 2,
    title: 'A1机器人技术参数',
    category: 'tech',
    productId: 'p001',
    productName: '智能机器人A1',
    keywords: ['参数', '规格', '技术'],
    content: '处理器：ARM Cortex-A72...',
    hitCount: 89,
    updatedAt: Date.now() - 172800000,
  },
  {
    id: 3,
    title: '如何设置机器人自动巡检？',
    category: 'faq',
    productId: 'p001',
    productName: '智能机器人A1',
    keywords: ['巡检', '设置', '自动'],
    content: '1. 打开控制面板...',
    hitCount: 234,
    updatedAt: Date.now() - 259200000,
  },
])

const loading = ref(false)
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(100)
const searchQuery = ref('')
const filterCategory = ref('')

// 产品列表
const productList = ref([
  { id: 'p001', name: '智能机器人A1' },
  { id: 'p002', name: 'AI助手Pro' },
  { id: 'p003', name: '工业检测系统' },
])

// 对话框
const dialogVisible = ref(false)
const importDialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const importing = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: 0,
  title: '',
  category: '',
  productId: '',
  keywords: [] as string[],
  content: '',
})

const rules: FormRules = {
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  category: [{ required: true, message: '请选择分类', trigger: 'change' }],
  content: [{ required: true, message: '请输入内容', trigger: 'blur' }],
}

function getCategoryLabel(category: string) {
  const map: Record<string, string> = {
    product: '产品介绍',
    tech: '技术参数',
    faq: '常见问题',
    guide: '使用指南',
  }
  return map[category] || category
}

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm')
}

function handleSearch() {
  currentPage.value = 1
  fetchKnowledgeList()
}

function fetchKnowledgeList() {
  loading.value = true
  setTimeout(() => {
    loading.value = false
  }, 500)
}

function showAddDialog() {
  isEdit.value = false
  Object.assign(form, {
    id: 0,
    title: '',
    category: '',
    productId: '',
    keywords: [],
    content: '',
  })
  dialogVisible.value = true
}

function editKnowledge(row: any) {
  isEdit.value = true
  Object.assign(form, row)
  dialogVisible.value = true
}

function viewDetail(row: any) {
  editKnowledge(row)
}

async function saveKnowledge() {
  if (!formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    saving.value = true
    try {
      if (isEdit.value) {
        const index = knowledgeList.value.findIndex((k) => k.id === form.id)
        if (index !== -1) {
          knowledgeList.value[index] = {
            ...form,
            productName: productList.value.find((p) => p.id === form.productId)?.name || '',
            hitCount: knowledgeList.value[index].hitCount,
            updatedAt: Date.now(),
          }
        }
        ElMessage.success('更新成功')
      } else {
        knowledgeList.value.unshift({
          ...form,
          id: Date.now(),
          productName: productList.value.find((p) => p.id === form.productId)?.name || '',
          hitCount: 0,
          updatedAt: Date.now(),
        })
        ElMessage.success('添加成功')
      }
      dialogVisible.value = false
    } finally {
      saving.value = false
    }
  })
}

async function deleteKnowledge(row: any) {
  await ElMessageBox.confirm('确定要删除该知识吗？', '提示', {
    type: 'warning',
  })

  knowledgeList.value = knowledgeList.value.filter((k) => k.id !== row.id)
  ElMessage.success('删除成功')
}

function showImportDialog() {
  importDialogVisible.value = true
}

function handleFileChange(file: any) {
  console.log('File selected:', file)
}

async function handleImport() {
  importing.value = true
  try {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    ElMessage.success('导入成功')
    importDialogVisible.value = false
  } finally {
    importing.value = false
  }
}

onMounted(() => {
  fetchKnowledgeList()
})
</script>

<style scoped>
.knowledge-page {
  min-height: 100%;
}

.search-card {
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
</style>
