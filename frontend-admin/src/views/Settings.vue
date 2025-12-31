<template>
  <div class="settings-page">
    <el-tabs v-model="activeTab" class="settings-tabs">
      <!-- 数字人配置 -->
      <el-tab-pane label="数字人配置" name="avatar">
        <el-card shadow="hover">
          <el-form :model="avatarConfig" label-width="120px">
            <el-form-item label="App ID">
              <el-input v-model="avatarConfig.appId" placeholder="请输入数字人App ID" />
            </el-form-item>
            <el-form-item label="App Secret">
              <el-input
                v-model="avatarConfig.appSecret"
                type="password"
                placeholder="请输入数字人App Secret"
                show-password
              />
            </el-form-item>
            <el-form-item label="默认形象">
              <el-select v-model="avatarConfig.defaultAvatar" placeholder="选择默认形象">
                <el-option label="商务女性" value="business_female" />
                <el-option label="商务男性" value="business_male" />
                <el-option label="休闲女性" value="casual_female" />
                <el-option label="休闲男性" value="casual_male" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveAvatarConfig">保存配置</el-button>
              <el-button @click="testAvatarConnection">测试连接</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- ASR配置 -->
      <el-tab-pane label="语音识别配置" name="asr">
        <el-card shadow="hover">
          <el-form :model="asrConfig" label-width="120px">
            <el-form-item label="服务商">
              <el-select v-model="asrConfig.provider" placeholder="选择服务商">
                <el-option label="腾讯云" value="tencent" />
                <el-option label="阿里云" value="aliyun" disabled />
              </el-select>
            </el-form-item>
            <el-form-item label="App ID">
              <el-input v-model="asrConfig.appId" placeholder="请输入ASR App ID" />
            </el-form-item>
            <el-form-item label="Secret ID">
              <el-input v-model="asrConfig.secretId" placeholder="请输入Secret ID" />
            </el-form-item>
            <el-form-item label="Secret Key">
              <el-input
                v-model="asrConfig.secretKey"
                type="password"
                placeholder="请输入Secret Key"
                show-password
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveAsrConfig">保存配置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 用户管理 -->
      <el-tab-pane label="用户管理" name="users">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>管理员用户</span>
              <el-button type="primary" size="small" @click="showAddUserDialog">
                <el-icon><Plus /></el-icon>
                添加用户
              </el-button>
            </div>
          </template>

          <el-table :data="userList">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="username" label="用户名" width="150" />
            <el-table-column prop="role" label="角色" width="120">
              <template #default="{ row }">
                <el-tag :type="row.role === 'admin' ? 'danger' : 'info'" size="small">
                  {{ row.role === 'admin' ? '管理员' : '普通用户' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="lastLogin" label="最后登录" width="180">
              <template #default="{ row }">
                {{ formatTime(row.lastLogin) }}
              </template>
            </el-table-column>
            <el-table-column prop="isActive" label="状态" width="100">
              <template #default="{ row }">
                <el-switch v-model="row.isActive" @change="toggleUserStatus(row)" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150">
              <template #default="{ row }">
                <el-button type="primary" link @click="editUser(row)">编辑</el-button>
                <el-button type="danger" link @click="deleteUser(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <!-- 系统日志 -->
      <el-tab-pane label="系统日志" name="logs">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span>操作日志</span>
              <el-button text @click="fetchLogs">
                <el-icon><Refresh /></el-icon>
                刷新
              </el-button>
            </div>
          </template>

          <el-table :data="logList" max-height="500">
            <el-table-column prop="timestamp" label="时间" width="180">
              <template #default="{ row }">
                {{ formatTime(row.timestamp) }}
              </template>
            </el-table-column>
            <el-table-column prop="user" label="用户" width="120" />
            <el-table-column prop="action" label="操作" width="150" />
            <el-table-column prop="detail" label="详情" min-width="300" />
            <el-table-column prop="ip" label="IP地址" width="150" />
          </el-table>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 添加/编辑用户对话框 -->
    <el-dialog
      v-model="userDialogVisible"
      :title="isEditUser ? '编辑用户' : '添加用户'"
      width="500px"
    >
      <el-form ref="userFormRef" :model="userForm" :rules="userRules" label-width="100px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="userForm.username" placeholder="请输入用户名" />
        </el-form-item>
        <el-form-item label="密码" prop="password" v-if="!isEditUser">
          <el-input
            v-model="userForm.password"
            type="password"
            placeholder="请输入密码"
            show-password
          />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-select v-model="userForm.role" placeholder="选择角色">
            <el-option label="管理员" value="admin" />
            <el-option label="普通用户" value="user" />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="userDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import dayjs from 'dayjs'

const activeTab = ref('avatar')

// 数字人配置
const avatarConfig = reactive({
  appId: '',
  appSecret: '',
  defaultAvatar: 'business_female',
})

// ASR配置
const asrConfig = reactive({
  provider: 'tencent',
  appId: '',
  secretId: '',
  secretKey: '',
})

// 用户列表
const userList = ref([
  { id: 1, username: 'admin', role: 'admin', lastLogin: Date.now() - 3600000, isActive: true },
  { id: 2, username: 'operator', role: 'user', lastLogin: Date.now() - 86400000, isActive: true },
])

// 日志列表
const logList = ref([
  { timestamp: Date.now() - 3600000, user: 'admin', action: '登录系统', detail: '登录成功', ip: '192.168.1.100' },
  { timestamp: Date.now() - 7200000, user: 'admin', action: '修改配置', detail: '更新LLM供应商配置', ip: '192.168.1.100' },
  { timestamp: Date.now() - 86400000, user: 'operator', action: '添加知识', detail: '添加产品知识：智能机器人A1介绍', ip: '192.168.1.101' },
])

// 用户对话框
const userDialogVisible = ref(false)
const isEditUser = ref(false)
const userFormRef = ref<FormInstance>()

const userForm = reactive({
  id: 0,
  username: '',
  password: '',
  role: 'user',
})

const userRules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
}

function formatTime(timestamp: number) {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')
}

function saveAvatarConfig() {
  ElMessage.success('数字人配置已保存')
}

function testAvatarConnection() {
  ElMessage.info('正在测试连接...')
  setTimeout(() => {
    ElMessage.success('连接成功')
  }, 1000)
}

function saveAsrConfig() {
  ElMessage.success('语音识别配置已保存')
}

function showAddUserDialog() {
  isEditUser.value = false
  Object.assign(userForm, { id: 0, username: '', password: '', role: 'user' })
  userDialogVisible.value = true
}

function editUser(row: any) {
  isEditUser.value = true
  Object.assign(userForm, row)
  userDialogVisible.value = true
}

async function saveUser() {
  if (!userFormRef.value) return

  await userFormRef.value.validate((valid) => {
    if (!valid) return

    if (isEditUser.value) {
      const index = userList.value.findIndex((u) => u.id === userForm.id)
      if (index !== -1) {
        userList.value[index] = { ...userList.value[index], ...userForm }
      }
      ElMessage.success('用户已更新')
    } else {
      userList.value.push({
        ...userForm,
        id: Date.now(),
        lastLogin: Date.now(),
        isActive: true,
      })
      ElMessage.success('用户已添加')
    }
    userDialogVisible.value = false
  })
}

async function deleteUser(row: any) {
  await ElMessageBox.confirm('确定要删除该用户吗？', '提示', { type: 'warning' })
  userList.value = userList.value.filter((u) => u.id !== row.id)
  ElMessage.success('用户已删除')
}

function toggleUserStatus(row: any) {
  ElMessage.success(`用户已${row.isActive ? '启用' : '禁用'}`)
}

function fetchLogs() {
  ElMessage.success('日志已刷新')
}

onMounted(() => {
  // 加载配置
})
</script>

<style scoped>
.settings-page {
  min-height: 100%;
}

.settings-tabs {
  background: #fff;
  padding: 20px;
  border-radius: 4px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
