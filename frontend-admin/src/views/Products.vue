<template>
  <div class="products-page">
    <!-- 操作栏 -->
    <el-card shadow="hover" class="search-card">
      <el-row :gutter="20">
        <el-col :span="8">
          <el-input
            v-model="searchQuery"
            placeholder="搜索产品..."
            prefix-icon="Search"
            clearable
          />
        </el-col>
        <el-col :span="6">
          <el-select v-model="filterCategory" placeholder="选择分类" clearable>
            <el-option label="机器人" value="robot" />
            <el-option label="AI软件" value="software" />
            <el-option label="解决方案" value="solution" />
          </el-select>
        </el-col>
        <el-col :span="10" class="action-buttons">
          <el-button type="primary" @click="showAddDialog">
            <el-icon><Plus /></el-icon>
            新增产品
          </el-button>
        </el-col>
      </el-row>
    </el-card>

    <!-- 产品列表 -->
    <el-row :gutter="20">
      <el-col
        v-for="product in productList"
        :key="product.id"
        :span="6"
        class="product-col"
      >
        <el-card shadow="hover" class="product-card">
          <div class="product-image">
            <img :src="product.thumbnail || '/placeholder.png'" :alt="product.name" />
          </div>
          <div class="product-info">
            <h3>{{ product.name }}</h3>
            <el-tag size="small">{{ product.category }}</el-tag>
            <p class="product-desc">{{ product.description }}</p>
          </div>
          <div class="product-stats">
            <span><el-icon><View /></el-icon> {{ product.viewCount }}</span>
            <span><el-icon><ChatDotRound /></el-icon> {{ product.inquiryCount }}</span>
          </div>
          <div class="product-actions">
            <el-button type="primary" link @click="editProduct(product)">编辑</el-button>
            <el-button type="primary" link @click="manageMedia(product)">媒体</el-button>
            <el-button type="danger" link @click="deleteProduct(product)">删除</el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 新增/编辑对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑产品' : '新增产品'"
      width="700px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item label="产品名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入产品名称" />
        </el-form-item>

        <el-form-item label="产品分类" prop="category">
          <el-select v-model="form.category" placeholder="选择分类">
            <el-option label="机器人" value="robot" />
            <el-option label="AI软件" value="software" />
            <el-option label="解决方案" value="solution" />
          </el-select>
        </el-form-item>

        <el-form-item label="产品描述" prop="description">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            placeholder="请输入产品描述"
          />
        </el-form-item>

        <el-form-item label="产品特性" prop="features">
          <el-select
            v-model="form.features"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="输入特性后回车"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="缩略图">
          <el-upload
            action="#"
            :auto-upload="false"
            :show-file-list="false"
            :on-change="handleThumbnailChange"
          >
            <img v-if="form.thumbnail" :src="form.thumbnail" class="thumbnail-preview" />
            <el-button v-else type="primary">上传图片</el-button>
          </el-upload>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveProduct" :loading="saving">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 媒体管理对话框 -->
    <el-dialog v-model="mediaDialogVisible" title="媒体管理" width="800px">
      <el-tabs v-model="mediaTab">
        <el-tab-pane label="图片" name="images">
          <el-upload
            action="#"
            :auto-upload="false"
            list-type="picture-card"
            :file-list="mediaImages"
          >
            <el-icon><Plus /></el-icon>
          </el-upload>
        </el-tab-pane>
        <el-tab-pane label="视频" name="videos">
          <el-upload
            action="#"
            :auto-upload="false"
            :file-list="mediaVideos"
          >
            <el-button type="primary">上传视频</el-button>
          </el-upload>
        </el-tab-pane>
        <el-tab-pane label="文档" name="documents">
          <el-upload
            action="#"
            :auto-upload="false"
            :file-list="mediaDocuments"
          >
            <el-button type="primary">上传文档</el-button>
          </el-upload>
        </el-tab-pane>
      </el-tabs>

      <template #footer>
        <el-button @click="mediaDialogVisible = false">关闭</el-button>
        <el-button type="primary">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'

// 产品列表
const productList = ref([
  {
    id: 'p001',
    name: '智能机器人A1',
    category: 'robot',
    description: '先进的智能服务机器人，适用于展厅接待、导览讲解等场景。',
    thumbnail: '',
    features: ['智能对话', '自主导航', '人脸识别'],
    viewCount: 1256,
    inquiryCount: 342,
  },
  {
    id: 'p002',
    name: 'AI助手Pro',
    category: 'software',
    description: '企业级AI助手解决方案，支持多场景定制。',
    thumbnail: '',
    features: ['多模态交互', '知识库管理', '数据分析'],
    viewCount: 892,
    inquiryCount: 215,
  },
  {
    id: 'p003',
    name: '工业检测系统',
    category: 'solution',
    description: '基于计算机视觉的工业质检解决方案。',
    thumbnail: '',
    features: ['实时检测', '缺陷识别', '数据追溯'],
    viewCount: 567,
    inquiryCount: 128,
  },
])

const searchQuery = ref('')
const filterCategory = ref('')

// 对话框
const dialogVisible = ref(false)
const mediaDialogVisible = ref(false)
const isEdit = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

const form = reactive({
  id: '',
  name: '',
  category: '',
  description: '',
  thumbnail: '',
  features: [] as string[],
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入产品名称', trigger: 'blur' }],
  category: [{ required: true, message: '请选择分类', trigger: 'change' }],
  description: [{ required: true, message: '请输入产品描述', trigger: 'blur' }],
}

// 媒体管理
const mediaTab = ref('images')
const mediaImages = ref<any[]>([])
const mediaVideos = ref<any[]>([])
const mediaDocuments = ref<any[]>([])

function showAddDialog() {
  isEdit.value = false
  Object.assign(form, {
    id: '',
    name: '',
    category: '',
    description: '',
    thumbnail: '',
    features: [],
  })
  dialogVisible.value = true
}

function editProduct(product: any) {
  isEdit.value = true
  Object.assign(form, product)
  dialogVisible.value = true
}

function manageMedia(product: any) {
  mediaDialogVisible.value = true
}

async function saveProduct() {
  if (!formRef.value) return

  await formRef.value.validate(async (valid) => {
    if (!valid) return

    saving.value = true
    try {
      if (isEdit.value) {
        const index = productList.value.findIndex((p) => p.id === form.id)
        if (index !== -1) {
          productList.value[index] = {
            ...form,
            viewCount: productList.value[index].viewCount,
            inquiryCount: productList.value[index].inquiryCount,
          }
        }
        ElMessage.success('更新成功')
      } else {
        productList.value.unshift({
          ...form,
          id: `p${Date.now()}`,
          viewCount: 0,
          inquiryCount: 0,
        })
        ElMessage.success('添加成功')
      }
      dialogVisible.value = false
    } finally {
      saving.value = false
    }
  })
}

async function deleteProduct(product: any) {
  await ElMessageBox.confirm('确定要删除该产品吗？', '提示', {
    type: 'warning',
  })

  productList.value = productList.value.filter((p) => p.id !== product.id)
  ElMessage.success('删除成功')
}

function handleThumbnailChange(file: any) {
  form.thumbnail = URL.createObjectURL(file.raw)
}
</script>

<style scoped>
.products-page {
  min-height: 100%;
}

.search-card {
  margin-bottom: 20px;
}

.action-buttons {
  display: flex;
  justify-content: flex-end;
}

.product-col {
  margin-bottom: 20px;
}

.product-card {
  height: 100%;
}

.product-image {
  height: 150px;
  background: #f5f7fa;
  border-radius: 4px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.product-image img {
  max-width: 100%;
  max-height: 100%;
  object-fit: cover;
}

.product-info {
  padding: 12px 0;
}

.product-info h3 {
  margin: 0 0 8px 0;
  font-size: 16px;
}

.product-desc {
  margin: 8px 0 0 0;
  font-size: 13px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.product-stats {
  display: flex;
  gap: 16px;
  padding: 12px 0;
  border-top: 1px solid #eee;
  font-size: 13px;
  color: #666;
}

.product-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.product-actions {
  display: flex;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid #eee;
}

.thumbnail-preview {
  width: 100px;
  height: 100px;
  object-fit: cover;
  border-radius: 4px;
}
</style>
