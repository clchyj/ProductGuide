import { defineStore } from 'pinia'
import { ref, reactive } from 'vue'
import { avatarService } from '../services/avatar'
import { sessionApi, productApi, initSocket, disconnectSocket, getSocket } from '../services/api'
import { generateSSML, delay } from '../utils'
import { APP_CONFIG } from '../constants'
import type { AppState, Product, ContentItem, DialogueItem } from '../types'

// 句子切分函数
const MIN_SPLIT_LENGTH = 2
const MAX_SPLIT_LENGTH = 20

function splitSentence(text: string): string[] {
  if (!text) return []

  const chinesePunctuations = new Set(['、', '，', '：', '；', '。', '？', '！', '…', '\n'])
  const englishPunctuations = new Set([',', ':', ';', '.', '?', '!'])

  let count = 0
  let firstValidPunctAfterMin = -1
  let forceBreakIndex = -1
  let i = 0
  const n = text.length

  while (i < n && count < MAX_SPLIT_LENGTH) {
    const char = text[i]

    if (char >= '\u4e00' && char <= '\u9fff') {
      count++
      if (count === MAX_SPLIT_LENGTH) {
        forceBreakIndex = i + 1
      }
      i++
    } else if (char >= '0' && char <= '9') {
      count++
      if (count === MAX_SPLIT_LENGTH) {
        forceBreakIndex = i + 1
      }
      i++
    } else if ((char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z')) {
      i++
      while (i < n && ((text[i] >= 'a' && text[i] <= 'z') || (text[i] >= 'A' && text[i] <= 'Z'))) {
        i++
      }
      count++
      if (count === MAX_SPLIT_LENGTH) {
        forceBreakIndex = i
      }
    } else {
      if (chinesePunctuations.has(char)) {
        if (count >= MIN_SPLIT_LENGTH && firstValidPunctAfterMin === -1) {
          firstValidPunctAfterMin = i
        }
        i++
      } else if (englishPunctuations.has(char)) {
        if (i + 1 >= n || text[i + 1] === ' ') {
          if (count >= MIN_SPLIT_LENGTH && firstValidPunctAfterMin === -1) {
            firstValidPunctAfterMin = i
          }
        }
        i++
      } else {
        i++
      }
    }
  }

  let splitIndex = -1
  if (firstValidPunctAfterMin !== -1) {
    splitIndex = firstValidPunctAfterMin + 1
  } else if (forceBreakIndex !== -1) {
    splitIndex = forceBreakIndex
  }

  if (splitIndex > 0 && splitIndex < text.length) {
    return [text.substring(0, splitIndex), text.substring(splitIndex)]
  }

  return [text]
}

export const useAppStore = defineStore('app', () => {
  // 状态
  const state = reactive<AppState>({
    session: {
      sessionId: '',
      visitorType: '',
      connected: false,
    },
    avatar: {
      appId: '',
      appSecret: '',
      connected: false,
      instance: null,
      state: '',
    },
    asr: {
      provider: 'tx',
      appId: '',
      secretId: '',
      secretKey: '',
      isListening: false,
    },
    llm: {
      provider: 'siliconflow',
      apiKey: '',
      baseUrl: '',
      model: '',
    },
    ui: {
      text: '',
      subTitleText: '',
      currentContent: null,
      showProductList: false,
    },
    products: [],
    currentProduct: null,
  })

  // 对话历史
  const dialogueHistory = ref<DialogueItem[]>([])

  // 虚拟人状态
  const avatarState = ref('')

  // 连接虚拟人
  async function connectAvatar(): Promise<void> {
    const { appId, appSecret } = state.avatar

    if (!appId || !appSecret) {
      throw new Error('appId 或 appSecret 为空')
    }

    try {
      const avatar = await avatarService.connect(
        { appId, appSecret },
        {
          onSubtitleOn: (text: string) => {
            state.ui.subTitleText = text
          },
          onSubtitleOff: () => {
            state.ui.subTitleText = ''
          },
          onStateChange: (newState: string) => {
            avatarState.value = newState
            state.avatar.state = newState
          },
        }
      )

      state.avatar.instance = avatar
      state.avatar.connected = true
    } catch (error) {
      state.avatar.connected = false
      throw error
    }
  }

  // 断开虚拟人连接
  function disconnectAvatar(): void {
    if (state.avatar.instance) {
      avatarService.disconnect(state.avatar.instance)
      state.avatar.instance = null
      state.avatar.connected = false
      avatarState.value = ''
    }
  }

  // 创建会话
  async function createSession(visitorType?: string): Promise<void> {
    try {
      const result = await sessionApi.create(visitorType)
      if (result.success) {
        state.session.sessionId = result.data.sessionId
        state.session.visitorType = visitorType || ''
        state.session.connected = true

        // 初始化Socket
        initSocket(result.data.sessionId)

        // 监听助手回复
        const socket = getSocket()
        if (socket) {
          socket.on('assistant-response', (data: any) => {
            console.log('收到助手回复:', data)
          })
        }

        // 记录欢迎语到对话历史
        if (result.data.greeting) {
          dialogueHistory.value.push({
            role: 'assistant',
            content: result.data.greeting,
            timestamp: Date.now(),
          })

          // 如果有数字人实例，播报欢迎语
          if (state.avatar.instance) {
            await speakText(result.data.greeting)
          }
        }
      } else {
        throw new Error('创建会话返回失败')
      }
    } catch (error) {
      console.error('创建会话失败:', error)
      throw error
    }
  }

  // 发送消息
  async function sendMessage(message?: string): Promise<void> {
    const text = message || state.ui.text

    if (!text) {
      console.warn('消息内容为空')
      return
    }

    if (!state.session.sessionId) {
      console.warn('会话未建立')
      return
    }

    // 记录用户消息
    dialogueHistory.value.push({
      role: 'visitor',
      content: text,
      timestamp: Date.now(),
    })

    try {
      const result = await sessionApi.sendMessage(state.session.sessionId, text)

      if (result.success && result.data.response) {
        // 记录助手回复
        dialogueHistory.value.push({
          role: 'assistant',
          content: result.data.response,
          timestamp: Date.now(),
        })

        // 处理动作
        handleActions(result.data.actions)

        // 播报回复
        if (state.avatar.instance) {
          await speakText(result.data.response)
        }
      }

      // 清空输入框
      state.ui.text = ''
    } catch (error) {
      console.error('发送消息失败:', error)
      throw error
    }
  }

  // 播报文本
  async function speakText(text: string): Promise<void> {
    if (!state.avatar.instance) return

    // 等待虚拟人准备就绪
    if (avatarState.value === 'speak') {
      state.avatar.instance.think()
      await delay(APP_CONFIG.SPEAK_INTERRUPT_DELAY)
    }

    // 流式播报
    let buffer = text
    let isFirstChunk = true

    while (buffer.length > 0) {
      const arr = splitSentence(buffer)

      if (arr.length > 1) {
        const ssml = generateSSML(arr[0])
        if (isFirstChunk) {
          state.avatar.instance.speak(ssml, true, false)
          isFirstChunk = false
        } else {
          state.avatar.instance.speak(ssml, false, false)
        }
        buffer = arr[1] || ''
      } else {
        // 最后一段
        const ssml = generateSSML(buffer)
        if (isFirstChunk) {
          state.avatar.instance.speak(ssml, true, true)
        } else {
          state.avatar.instance.speak(ssml, false, true)
        }
        break
      }
    }
  }

  // 处理动作
  function handleActions(actions: Array<{ type: string; data: any }>): void {
    for (const action of actions) {
      switch (action.type) {
        case 'SHOW_PRODUCT':
          showProduct(action.data)
          break
        case 'PLAY_VIDEO':
          setContent({ type: 'video', url: action.data })
          break
        case 'SHOW_CHART':
          setContent({ type: 'chart', data: action.data })
          break
        case 'GESTURE':
          // 数字人手势
          if (state.avatar.instance) {
            state.avatar.instance.gesture(action.data)
          }
          break
      }
    }
  }

  // 加载产品列表
  async function loadProducts(): Promise<void> {
    try {
      console.log('开始加载产品列表...')
      const result = await productApi.getList()
      console.log('产品列表API响应:', result)
      if (result.success) {
        state.products = result.data
        console.log('产品列表加载成功，数量:', result.data.length)
      } else {
        console.error('产品列表API返回失败:', result)
      }
    } catch (error) {
      console.error('加载产品列表失败:', error)
    }
  }

  // 显示产品详情
  async function showProduct(productId: string): Promise<void> {
    try {
      const result = await productApi.getDetail(productId)
      if (result.success) {
        state.currentProduct = result.data

        // 记录行为
        if (state.session.sessionId) {
          sessionApi.trackBehavior(state.session.sessionId, {
            type: 'view',
            productId,
            detail: { productName: result.data.name },
          })
        }

        // 显示产品介绍
        if (result.data.media?.images?.[0]) {
          setContent({
            type: 'image',
            url: result.data.media.images[0],
            title: result.data.name,
          })
        }
      }
    } catch (error) {
      console.error('加载产品详情失败:', error)
    }
  }

  // 设置内容展示
  function setContent(content: ContentItem | null): void {
    state.ui.currentContent = content
  }

  // 切换产品列表显示
  function toggleProductList(): void {
    state.ui.showProductList = !state.ui.showProductList
  }

  // 结束会话
  async function endSession(): Promise<void> {
    try {
      if (state.session.sessionId) {
        await sessionApi.end(state.session.sessionId)
      }
    } catch (error) {
      console.error('结束会话失败:', error)
    } finally {
      disconnectSocket()
      state.session.sessionId = ''
      state.session.connected = false
      dialogueHistory.value = []
    }
  }

  // 重新开始
  function restart(): void {
    endSession()
    state.ui.text = ''
    state.ui.currentContent = null
    state.currentProduct = null
  }

  return {
    state,
    avatarState,
    dialogueHistory,
    connectAvatar,
    disconnectAvatar,
    createSession,
    sendMessage,
    speakText,
    loadProducts,
    showProduct,
    setContent,
    toggleProductList,
    endSession,
    restart,
  }
})
