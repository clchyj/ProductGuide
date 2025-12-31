-- ProductGuide AI 数据库初始化脚本
-- 创建数据库
CREATE DATABASE IF NOT EXISTS productguide_ai DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE productguide_ai;

-- 表1: llm_providers (大模型配置表)
CREATE TABLE IF NOT EXISTS llm_providers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    provider_name VARCHAR(50) NOT NULL COMMENT '供应商名称',
    api_url VARCHAR(255) NOT NULL COMMENT 'API地址',
    api_key VARCHAR(255) NOT NULL COMMENT 'API密钥(AES加密)',
    model_name VARCHAR(100) NOT NULL COMMENT '模型名称',
    priority INT DEFAULT 5 COMMENT '优先级1-10，数字越小优先级越高',
    scenario_tags JSON COMMENT '适用场景: ["chat","qa","complex"]',
    max_tokens INT DEFAULT 2000,
    temperature FLOAT DEFAULT 0.7,
    is_active BOOLEAN DEFAULT TRUE,
    cost_per_1k_tokens DECIMAL(10,4) COMMENT '每1K tokens成本(元)',
    rate_limit_per_minute INT DEFAULT 60,
    timeout_seconds INT DEFAULT 30,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_provider_name (provider_name),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='大模型供应商配置';

-- 表2: llm_call_logs (模型调用日志表)
CREATE TABLE IF NOT EXISTS llm_call_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(50) NOT NULL,
    provider_id INT NOT NULL,
    provider_name VARCHAR(50),
    model_name VARCHAR(100),
    scenario VARCHAR(20) COMMENT 'chat/qa/complex',
    input_text TEXT,
    output_text TEXT,
    input_tokens INT,
    output_tokens INT,
    total_tokens INT,
    cost DECIMAL(10,4) COMMENT '本次调用成本(元)',
    latency_ms INT COMMENT '响应延迟(毫秒)',
    success BOOLEAN,
    error_code VARCHAR(50),
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_session_id (session_id),
    INDEX idx_created_at (created_at),
    INDEX idx_provider_id (provider_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='大模型调用日志';

-- 表3: product_knowledge (产品知识库表)
CREATE TABLE IF NOT EXISTS product_knowledge (
    id INT PRIMARY KEY AUTO_INCREMENT,
    product_id VARCHAR(50) NOT NULL,
    product_name VARCHAR(200),
    content_type ENUM('intro','feature','case','faq','technical','price') NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    keywords VARCHAR(500),
    embedding_vector JSON COMMENT '向量化表示(可选)',
    priority INT DEFAULT 5 COMMENT '检索优先级',
    view_count INT DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_product_id (product_id),
    INDEX idx_content_type (content_type),
    INDEX idx_keywords (keywords(255)),
    FULLTEXT INDEX ft_content (content, title, keywords)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='产品知识库';

-- 表4: visitor_sessions (访客会话表)
CREATE TABLE IF NOT EXISTS visitor_sessions (
    session_id VARCHAR(50) PRIMARY KEY,
    visitor_type VARCHAR(20) COMMENT 'customer/partner/jobseeker/media',
    visitor_name VARCHAR(100),
    visitor_company VARCHAR(200),
    contact_phone VARCHAR(20),
    contact_email VARCHAR(100),
    contact_wechat VARCHAR(100),
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP NULL,
    duration_seconds INT,
    interaction_count INT DEFAULT 0,
    interested_products JSON COMMENT '["product_id1", "product_id2"]',
    questions_asked JSON COMMENT '访客提问记录',
    emotion_trend VARCHAR(50) COMMENT 'positive/neutral/negative',
    lead_score INT DEFAULT 0 COMMENT '商机评分0-100',
    lead_level ENUM('A','B','C','D') COMMENT 'A:高意向 B:中意向 C:低意向 D:无意向',
    conversion_status ENUM('pending','contacted','converted','lost') DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_visitor_type (visitor_type),
    INDEX idx_lead_level (lead_level),
    INDEX idx_start_time (start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访客会话记录';

-- 表5: dialogue_history (对话历史表)
CREATE TABLE IF NOT EXISTS dialogue_history (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(50) NOT NULL,
    turn_number INT NOT NULL,
    speaker ENUM('visitor','assistant') NOT NULL,
    message_type ENUM('text','audio','action') DEFAULT 'text',
    content TEXT NOT NULL,
    emotion VARCHAR(20),
    intent VARCHAR(50) COMMENT '意图分类',
    related_product_id VARCHAR(50),
    asr_confidence FLOAT COMMENT 'ASR识别置信度',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_session_id (session_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='对话历史记录';

-- 表6: behavior_analytics (访客行为分析表)
CREATE TABLE IF NOT EXISTS behavior_analytics (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(50) NOT NULL,
    product_id VARCHAR(50),
    action_type VARCHAR(50) COMMENT 'view/ask/stay/interact',
    action_detail JSON,
    duration_seconds INT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_session_id (session_id),
    INDEX idx_product_id (product_id),
    INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访客行为数据';

-- 表7: admin_users (管理员用户表)
CREATE TABLE IF NOT EXISTS admin_users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    real_name VARCHAR(100),
    email VARCHAR(100),
    role ENUM('admin','operator','viewer') DEFAULT 'operator',
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='管理员账号';

-- 表8: system_config (系统配置表)
CREATE TABLE IF NOT EXISTS system_config (
    id INT PRIMARY KEY AUTO_INCREMENT,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT,
    config_type VARCHAR(20) COMMENT 'string/number/json/boolean',
    description VARCHAR(500),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    updated_by INT,
    INDEX idx_config_key (config_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统配置';

-- 表9: products (产品表)
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    thumbnail VARCHAR(500),
    media JSON COMMENT '{"videos":[],"images":[],"models":[]}',
    features JSON COMMENT '产品特性',
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='产品信息表';

-- 插入默认管理员账号 (密码: admin123)
INSERT INTO admin_users (username, password_hash, real_name, role) VALUES
('admin', '$2b$10$qKgi1QuaA.SX.7nFcnai9.EIldN6mIZrici3fc2JTCDQNzf4agMJa', '系统管理员', 'admin');

-- 插入默认系统配置
INSERT INTO system_config (config_key, config_value, config_type, description) VALUES
('avatar_app_id', '', 'string', '魔珐数字人应用ID'),
('avatar_app_secret', '', 'string', '魔珐数字人应用密钥'),
('default_greeting', '您好！我是小智，您的智能产品展示小助手。很高兴为您服务！请问有什么可以帮您的吗？', 'string', '默认欢迎语'),
('session_timeout_minutes', '30', 'number', '会话超时时间(分钟)'),
('max_conversation_turns', '50', 'number', '单次会话最大对话轮数');

-- 插入示例LLM供应商配置
INSERT INTO llm_providers (provider_name, api_url, api_key, model_name, priority, scenario_tags, cost_per_1k_tokens) VALUES
('siliconflow', 'https://api.siliconflow.cn/v1/chat/completions', '', 'Qwen/Qwen2.5-7B-Instruct', 1, '["chat","qa"]', 0.0005),
('zhipu', 'https://open.bigmodel.cn/api/paas/v4/chat/completions', '', 'glm-4-flash', 2, '["chat","qa","complex"]', 0.001),
('doubao', 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', '', 'doubao-1-5-pro-32k-250115', 3, '["chat","qa","complex"]', 0.0008),
('openai', 'https://api.openai.com/v1/chat/completions', '', 'gpt-4o-mini', 4, '["chat","qa","complex"]', 0.015);

-- 插入示例产品数据
INSERT INTO products (id, name, description, category, features, is_active) VALUES
('product_001', '智能客服系统', '基于AI的智能客服解决方案，支持多渠道接入', '软件产品', '["7x24小时服务","多语言支持","智能路由"]', TRUE),
('product_002', '数据分析平台', '企业级大数据分析平台，提供实时数据洞察', '数据服务', '["实时分析","可视化报表","预测模型"]', TRUE),
('product_003', '数字人解决方案', '虚拟数字人技术，打造沉浸式交互体验', '数字人', '["实时驱动","多场景适配","自然交互"]', TRUE);

-- 插入示例产品知识
INSERT INTO product_knowledge (product_id, product_name, content_type, title, content, keywords) VALUES
('product_001', '智能客服系统', 'intro', '产品介绍', '智能客服系统是一款基于先进AI技术的客户服务解决方案，能够自动处理80%以上的常见客户咨询，大幅提升服务效率。', '智能客服,AI,自动回复,客户服务'),
('product_001', '智能客服系统', 'feature', '核心功能', '1. 多渠道统一接入：支持网页、微信、APP等多渠道\n2. 智能对话引擎：基于大模型的自然语言理解\n3. 知识库管理：可视化知识管理和维护\n4. 人工协作：无缝转接人工客服', '功能,多渠道,知识库,人工协作'),
('product_002', '数据分析平台', 'intro', '产品介绍', '数据分析平台为企业提供一站式数据处理和分析能力，从数据采集到可视化呈现，全流程覆盖。', '数据分析,大数据,可视化,报表'),
('product_003', '数字人解决方案', 'intro', '产品介绍', '数字人解决方案采用业界领先的AI驱动技术，为企业打造逼真的虚拟数字人形象，广泛应用于客服、直播、展厅等场景。', '数字人,虚拟人,AI驱动,展厅');
