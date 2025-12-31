import { v4 as uuidv4 } from 'uuid';
import { db } from '../../config/database';
import { redis } from '../../config/redis';
import { llmManager } from '../llm/LLMManager';
import { knowledgeService } from '../knowledge/KnowledgeService';

/**
 * 对话状态枚举
 */
export enum DialogueState {
  GREETING = 'greeting',
  IDENTITY_RECOGNITION = 'identity_recognition',
  PRODUCT_INTRO = 'product_intro',
  QA_SESSION = 'qa_session',
  RECOMMENDATION = 'recommendation',
  CONTACT_COLLECTION = 'contact_collection',
  FAREWELL = 'farewell',
}

/**
 * 会话上下文
 */
interface SessionContext {
  sessionId: string;
  visitorType?: string;
  currentProduct?: string;
  conversationHistory: Array<{
    role: 'visitor' | 'assistant';
    content: string;
    timestamp: number;
  }>;
  currentState: DialogueState;
  turnNumber: number;
  interestedProducts: string[];
}

/**
 * 对话管理器
 */
export class DialogueManager {
  private contextCacheTTL = 7200; // 2小时
  // 内存存储（Redis不可用时的回退）
  private memoryStore = new Map<string, SessionContext>();

  /**
   * 创建新会话
   */
  async createSession(visitorType?: string): Promise<{
    sessionId: string;
    greeting: string;
  }> {
    const sessionId = uuidv4();

    // 初始化会话上下文
    const context: SessionContext = {
      sessionId,
      visitorType,
      conversationHistory: [],
      currentState: DialogueState.GREETING,
      turnNumber: 0,
      interestedProducts: [],
    };

    // 保存到Redis
    await this.saveContext(context);

    // 保存到数据库
    await db.insert('visitor_sessions', {
      session_id: sessionId,
      visitor_type: visitorType || null,
      interested_products: JSON.stringify([]),
      questions_asked: JSON.stringify([]),
    });

    // 获取默认欢迎语
    const greeting = await this.getGreeting(visitorType);

    // 记录助手回复
    context.conversationHistory.push({
      role: 'assistant',
      content: greeting,
      timestamp: Date.now(),
    });
    await this.saveContext(context);

    // 保存对话历史
    await this.saveDialogue(sessionId, 0, 'assistant', greeting);

    return { sessionId, greeting };
  }

  /**
   * 处理用户消息
   */
  async handleMessage(
    sessionId: string,
    userMessage: string
  ): Promise<{
    response: string;
    actions: Array<{ type: string; data: any }>;
    state: DialogueState;
  }> {
    // 获取会话上下文
    const context = await this.getContext(sessionId);
    if (!context) {
      throw new Error('Session not found');
    }

    context.turnNumber++;

    // 记录用户消息
    context.conversationHistory.push({
      role: 'visitor',
      content: userMessage,
      timestamp: Date.now(),
    });

    // 意图识别
    const intent = await this.recognizeIntent(userMessage);

    // 检索相关知识
    const knowledge = await knowledgeService.search(userMessage, 3);

    // 更新感兴趣的产品
    if (knowledge.length > 0) {
      const productIds = [...new Set(knowledge.map(k => k.productId))];
      context.interestedProducts = [
        ...new Set([...context.interestedProducts, ...productIds]),
      ];
    }

    // 状态转移
    context.currentState = this.transitionState(context.currentState, intent);

    // 生成回复
    const response = await this.generateResponse(
      context,
      userMessage,
      intent,
      knowledge
    );

    // 提取动作
    const actions = this.extractActions(response);
    const cleanResponse = this.cleanResponse(response);

    // 记录助手回复
    context.conversationHistory.push({
      role: 'assistant',
      content: cleanResponse,
      timestamp: Date.now(),
    });

    // 保存上下文
    await this.saveContext(context);

    // 保存对话历史到数据库
    await this.saveDialogue(sessionId, context.turnNumber, 'visitor', userMessage, intent.type);
    await this.saveDialogue(sessionId, context.turnNumber, 'assistant', cleanResponse);

    // 更新会话统计
    await db.update(
      'visitor_sessions',
      {
        interaction_count: context.turnNumber,
        interested_products: JSON.stringify(context.interestedProducts),
      },
      'session_id = ?',
      [sessionId]
    );

    return {
      response: cleanResponse,
      actions,
      state: context.currentState,
    };
  }

  /**
   * 结束会话
   */
  async endSession(sessionId: string): Promise<void> {
    const context = await this.getContext(sessionId);

    // 计算会话时长
    const startTime = context?.conversationHistory[0]?.timestamp || Date.now();
    const durationSeconds = Math.floor((Date.now() - startTime) / 1000);

    // 更新数据库
    await db.update(
      'visitor_sessions',
      {
        end_time: new Date(),
        duration_seconds: durationSeconds,
      },
      'session_id = ?',
      [sessionId]
    );

    // 清理Redis缓存
    await redis.del(`session:${sessionId}:context`);
  }

  /**
   * 意图识别
   */
  private async recognizeIntent(message: string): Promise<{
    type: string;
    confidence: number;
    entities: Record<string, any>;
  }> {
    // 简单的规则匹配
    const intentPatterns: Array<{ pattern: RegExp; type: string }> = [
      { pattern: /^(你好|您好|hi|hello|嗨)/i, type: 'greeting' },
      { pattern: /(再见|拜拜|结束|退出)/i, type: 'farewell' },
      { pattern: /(价格|多少钱|费用|收费|报价)/i, type: 'price_inquiry' },
      { pattern: /(案例|客户|成功案例|应用)/i, type: 'case_request' },
      { pattern: /(功能|特点|优势|能做什么)/i, type: 'feature_inquiry' },
      { pattern: /(怎么|如何|原理|技术)/i, type: 'technical_question' },
      { pattern: /(产品|介绍|是什么|有哪些)/i, type: 'product_inquiry' },
    ];

    for (const { pattern, type } of intentPatterns) {
      if (pattern.test(message)) {
        return { type, confidence: 0.8, entities: {} };
      }
    }

    return { type: 'general_question', confidence: 0.5, entities: {} };
  }

  /**
   * 状态转移
   */
  private transitionState(currentState: DialogueState, intent: any): DialogueState {
    // 状态转移规则
    const transitions: Record<DialogueState, Record<string, DialogueState>> = {
      [DialogueState.GREETING]: {
        greeting: DialogueState.IDENTITY_RECOGNITION,
        product_inquiry: DialogueState.PRODUCT_INTRO,
        default: DialogueState.QA_SESSION,
      },
      [DialogueState.IDENTITY_RECOGNITION]: {
        default: DialogueState.PRODUCT_INTRO,
      },
      [DialogueState.PRODUCT_INTRO]: {
        product_inquiry: DialogueState.PRODUCT_INTRO,
        price_inquiry: DialogueState.QA_SESSION,
        technical_question: DialogueState.QA_SESSION,
        farewell: DialogueState.FAREWELL,
        default: DialogueState.QA_SESSION,
      },
      [DialogueState.QA_SESSION]: {
        farewell: DialogueState.FAREWELL,
        default: DialogueState.QA_SESSION,
      },
      [DialogueState.RECOMMENDATION]: {
        farewell: DialogueState.FAREWELL,
        default: DialogueState.CONTACT_COLLECTION,
      },
      [DialogueState.CONTACT_COLLECTION]: {
        default: DialogueState.FAREWELL,
      },
      [DialogueState.FAREWELL]: {
        default: DialogueState.FAREWELL,
      },
    };

    const stateTransitions = transitions[currentState];
    return stateTransitions[intent.type] || stateTransitions.default || currentState;
  }

  /**
   * 生成回复
   */
  private async generateResponse(
    context: SessionContext,
    userMessage: string,
    intent: any,
    knowledge: any[]
  ): Promise<string> {
    // 优先检查知识库是否有高质量匹配
    const directAnswer = this.tryDirectKnowledgeAnswer(userMessage, intent, knowledge);
    if (directAnswer) {
      console.log('使用知识库直接回答');
      return directAnswer;
    }

    // 知识库无法直接回答，调用LLM
    const systemPrompt = this.buildSystemPrompt(context, knowledge);

    // 构建消息历史（最近5轮）
    const recentHistory = context.conversationHistory.slice(-10);
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemPrompt },
    ];

    for (const item of recentHistory) {
      messages.push({
        role: item.role === 'visitor' ? 'user' : 'assistant',
        content: item.content,
      });
    }

    // 确保最后一条是用户消息
    if (messages[messages.length - 1].role !== 'user') {
      messages.push({ role: 'user', content: userMessage });
    }

    // 调用LLM（带回退）
    try {
      const response = await llmManager.chat(messages, 'chat', context.sessionId);
      return response.content;
    } catch (error: any) {
      console.error('LLM调用失败，使用默认回复:', error.message);
      // 如果LLM调用失败，返回基于知识库的回复或默认回复
      return this.getFallbackResponse(userMessage, intent, knowledge);
    }
  }

  /**
   * 尝试使用知识库直接回答
   */
  private tryDirectKnowledgeAnswer(
    userMessage: string,
    intent: any,
    knowledge: any[]
  ): string | null {
    // 如果没有匹配的知识，返回null让LLM处理
    if (knowledge.length === 0) {
      return null;
    }

    // 检查知识匹配度
    const topKnowledge = knowledge[0];
    const matchScore = topKnowledge.score || 0;

    // 高匹配度（全文检索分数 > 0）直接使用知识库回答
    if (matchScore > 0) {
      // 根据内容类型格式化回答
      const contentType = topKnowledge.contentType;
      const productName = topKnowledge.productName || '我们的产品';

      switch (contentType) {
        case 'intro':
          return `关于${productName}，${topKnowledge.content}`;
        case 'feature':
          return `${productName}的核心功能如下：\n\n${topKnowledge.content}`;
        case 'case':
          return `这是${productName}的应用案例：\n\n${topKnowledge.content}`;
        case 'faq':
          return topKnowledge.content;
        case 'technical':
          return `关于技术方面：${topKnowledge.content}`;
        case 'price':
          return `关于价格方面：${topKnowledge.content}`;
        default:
          return `${topKnowledge.content}`;
      }
    }

    // 关键词匹配（score=1是LIKE查询结果），需要更谨慎
    // 检查问题是否明确关于产品
    const productKeywords = ['产品', '介绍', '功能', '特点', '优势', '案例', '价格', '技术', '服务'];
    const isProductQuestion = productKeywords.some(kw => userMessage.includes(kw));

    if (isProductQuestion && knowledge.length > 0) {
      return `关于您提到的问题，${topKnowledge.content}\n\n如果您想了解更多细节，请随时告诉我。`;
    }

    // 匹配度不够，返回null交给LLM处理
    return null;
  }

  /**
   * 获取回退回复（当LLM不可用时）
   */
  private getFallbackResponse(userMessage: string, intent: any, knowledge: any[]): string {
    // 如果有知识库匹配，返回知识库内容
    if (knowledge.length > 0) {
      const topKnowledge = knowledge[0];
      const productName = topKnowledge.productName || '我们的产品';
      return `关于${productName}，${topKnowledge.content}\n\n还有其他想了解的吗？`;
    }

    // 基于意图返回默认回复
    const defaultResponses: Record<string, string> = {
      greeting: '您好！我是小智，您的智能产品展示小助手。很高兴为您服务，请问想了解哪款产品呢？',
      farewell: '感谢您的来访！如有任何问题，欢迎随时再来咨询。祝您生活愉快！',
      price_inquiry: '关于产品价格，我们提供灵活的定价方案。您可以告诉我具体感兴趣的产品，我来为您介绍详情。',
      feature_inquiry: '我们的产品具有多种先进功能。请问您对哪款产品感兴趣？我可以为您详细介绍。',
      product_inquiry: '我们有多款优质产品可供选择。您可以通过产品列表浏览，或告诉我您的需求，我来为您推荐。',
      case_request: '我们有丰富的成功案例。请告诉我您关注的行业或场景，我来为您推荐相关案例。',
      technical_question: '关于技术问题，我可以为您提供基础解答。如需深入了解，可以联系我们的技术团队。',
      default: '感谢您的提问！您可以浏览产品列表了解我们的产品，或者直接告诉我您的需求，我来为您推荐合适的解决方案。',
    };

    return defaultResponses[intent.type] || defaultResponses.default;
  }

  /**
   * 构建系统提示词
   */
  private buildSystemPrompt(context: SessionContext, knowledge: any[]): string {
    const knowledgeText = knowledge.length > 0
      ? knowledge.map(k => `【${k.productName} - ${k.title}】\n${k.content}`).join('\n\n')
      : '';

    return `你是"小智"，一位专业的企业智能产品展示小助手。你正在企业展厅为访客提供产品咨询和导览服务。

## 你的角色定位
- 名称：小智
- 身份：企业智能产品展示小助手
- 职责：为访客介绍企业产品、解答产品相关问题、提供专业的产品咨询服务

## 当前访客信息
- 访客类型：${context.visitorType || '普通访客'}
- 对话轮数：第${context.turnNumber}轮
- 感兴趣的产品：${context.interestedProducts.length > 0 ? context.interestedProducts.join('、') : '尚未明确'}

${knowledge.length > 0 ? `## 相关产品知识库（请优先参考以下信息回答）
${knowledgeText}` : ''}

## 回复原则
1. **专业友好**：保持专业、热情、亲切的服务态度
2. **简洁明了**：回答控制在100字以内，重点突出
3. **基于事实**：优先使用上述产品知识库中的信息回答
4. **主动引导**：适时推荐相关产品，引导访客深入了解
5. **诚实可靠**：对于不了解的问题，诚实告知并提供替代方案

## 回复格式要求
- 直接回答问题，不要有多余的开场白
- 不要重复访客的问题
- 语言自然流畅，像真人对话一样

## 特殊指令（仅在适当时使用，添加在回复末尾）
- [ACTION:SHOW_PRODUCT:产品ID] - 展示产品详情
- [ACTION:GESTURE:wave] - 打招呼手势
- [ACTION:GESTURE:point] - 指向手势
- [ACTION:GESTURE:thumbsup] - 点赞手势`;
  }

  /**
   * 提取动作
   */
  private extractActions(content: string): Array<{ type: string; data: any }> {
    const actionPattern = /\[ACTION:(\w+)(?::([^\]]+))?\]/g;
    const actions: Array<{ type: string; data: any }> = [];

    let match;
    while ((match = actionPattern.exec(content)) !== null) {
      actions.push({
        type: match[1],
        data: match[2] || null,
      });
    }

    return actions;
  }

  /**
   * 清理回复（移除动作标记）
   */
  private cleanResponse(content: string): string {
    return content.replace(/\[ACTION:[^\]]+\]/g, '').trim();
  }

  /**
   * 获取欢迎语
   */
  private async getGreeting(visitorType?: string): Promise<string> {
    const configResult = await db.queryOne(
      'SELECT config_value FROM system_config WHERE config_key = ?',
      ['default_greeting']
    );

    if (configResult && configResult.config_value) {
      return configResult.config_value;
    }

    // 默认欢迎语 - 小智形象
    const greetings: Record<string, string> = {
      customer: '您好！我是小智，您的智能产品展示小助手。很高兴为您服务！请问您对哪类产品感兴趣呢？我可以为您详细介绍。',
      partner: '您好！欢迎合作伙伴莅临！我是小智，很荣幸为您服务。我可以为您介绍我们的最新产品和合作方案。',
      jobseeker: '您好！欢迎来到我们公司！我是小智，可以为您介绍公司的业务方向和企业文化。',
      media: '您好！欢迎媒体朋友！我是小智，可以为您介绍我们的产品和最新动态。',
      default: '您好！我是小智，您的智能产品展示小助手。很高兴为您服务！请问有什么可以帮您的吗？',
    };

    return greetings[visitorType || 'default'] || greetings.default;
  }

  /**
   * 保存上下文到Redis（带内存回退）
   */
  private async saveContext(context: SessionContext): Promise<void> {
    // 始终保存到内存
    this.memoryStore.set(context.sessionId, context);

    // 尝试保存到Redis
    if (redis.isAvailable()) {
      await redis.setJson(
        `session:${context.sessionId}:context`,
        context,
        this.contextCacheTTL
      );
    }
  }

  /**
   * 获取上下文（优先Redis，回退内存）
   */
  private async getContext(sessionId: string): Promise<SessionContext | null> {
    // 优先从Redis获取
    if (redis.isAvailable()) {
      const context = await redis.getJson<SessionContext>(`session:${sessionId}:context`);
      if (context) {
        // 同步到内存
        this.memoryStore.set(sessionId, context);
        return context;
      }
    }

    // 回退到内存存储
    return this.memoryStore.get(sessionId) || null;
  }

  /**
   * 保存对话历史到数据库
   */
  private async saveDialogue(
    sessionId: string,
    turnNumber: number,
    speaker: 'visitor' | 'assistant',
    content: string,
    intent?: string
  ): Promise<void> {
    await db.insert('dialogue_history', {
      session_id: sessionId,
      turn_number: turnNumber,
      speaker,
      message_type: 'text',
      content,
      intent: intent || null,
    });
  }
}

export const dialogueManager = new DialogueManager();
export default dialogueManager;
