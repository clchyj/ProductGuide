import { Router, Request, Response } from 'express';
import { db } from '../../config/database';
import bcrypt from 'bcrypt';

const router = Router();

/**
 * 获取系统配置
 * GET /api/admin/settings/config
 */
router.get('/config', async (req: Request, res: Response) => {
  try {
    const configs = await db.query(`
      SELECT
        config_key as key,
        config_value as value,
        config_type as type,
        description
      FROM system_config
    `);

    // 转换为对象格式
    const configMap: Record<string, any> = {};
    for (const config of configs as any[]) {
      let value = config.value;
      if (config.type === 'number') {
        value = parseFloat(value);
      } else if (config.type === 'boolean') {
        value = value === 'true';
      } else if (config.type === 'json') {
        try {
          value = JSON.parse(value);
        } catch {}
      }
      configMap[config.key] = {
        value,
        type: config.type,
        description: config.description,
      };
    }

    res.json({
      success: true,
      data: configMap,
    });
  } catch (error: any) {
    console.error('Get config error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'CONFIG_ERROR' },
    });
  }
});

/**
 * 更新系统配置
 * PUT /api/admin/settings/config
 */
router.put('/config', async (req: Request, res: Response) => {
  try {
    const { configs } = req.body;

    for (const [key, value] of Object.entries(configs)) {
      const existing = await db.queryOne(
        'SELECT id FROM system_config WHERE config_key = ?',
        [key]
      );

      const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);

      if (existing) {
        await db.update(
          'system_config',
          { config_value: stringValue },
          'config_key = ?',
          [key]
        );
      } else {
        await db.insert('system_config', {
          config_key: key,
          config_value: stringValue,
          config_type: typeof value === 'number' ? 'number' : 'string',
        });
      }
    }

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update config error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_CONFIG_ERROR' },
    });
  }
});

/**
 * 获取管理员列表
 * GET /api/admin/settings/users
 */
router.get('/users', async (req: Request, res: Response) => {
  try {
    const users = await db.query(`
      SELECT
        id,
        username,
        real_name as realName,
        email,
        role,
        is_active as isActive,
        last_login as lastLogin,
        created_at as createdAt
      FROM admin_users
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: users,
    });
  } catch (error: any) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'USERS_ERROR' },
    });
  }
});

/**
 * 添加管理员
 * POST /api/admin/settings/users
 */
router.post('/users', async (req: Request, res: Response) => {
  try {
    const { username, password, realName, email, role } = req.body;

    // 检查用户名是否存在
    const existing = await db.queryOne(
      'SELECT id FROM admin_users WHERE username = ?',
      [username]
    );

    if (existing) {
      return res.status(400).json({
        success: false,
        error: { message: 'Username already exists', code: 'USERNAME_EXISTS' },
      });
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(password, 10);

    const id = await db.insert('admin_users', {
      username,
      password_hash: passwordHash,
      real_name: realName,
      email,
      role: role || 'operator',
    });

    res.json({ success: true, data: { id } });
  } catch (error: any) {
    console.error('Add user error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'ADD_USER_ERROR' },
    });
  }
});

/**
 * 更新管理员
 * PUT /api/admin/settings/users/:id
 */
router.put('/users/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { realName, email, role, isActive, password } = req.body;

    const updateData: any = {};
    if (realName !== undefined) updateData.real_name = realName;
    if (email !== undefined) updateData.email = email;
    if (role !== undefined) updateData.role = role;
    if (isActive !== undefined) updateData.is_active = isActive;

    if (password) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    await db.update('admin_users', updateData, 'id = ?', [id]);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_USER_ERROR' },
    });
  }
});

/**
 * 删除管理员
 * DELETE /api/admin/settings/users/:id
 */
router.delete('/users/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 不能删除自己
    // TODO: 添加当前用户检查

    await db.delete('admin_users', 'id = ?', [id]);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'DELETE_USER_ERROR' },
    });
  }
});

/**
 * 获取产品列表(管理)
 * GET /api/admin/settings/products
 */
router.get('/products', async (req: Request, res: Response) => {
  try {
    const products = await db.query(`
      SELECT
        id,
        name,
        description,
        category,
        thumbnail,
        is_active as isActive,
        sort_order as sortOrder,
        created_at as createdAt
      FROM products
      ORDER BY sort_order ASC, created_at DESC
    `);

    res.json({
      success: true,
      data: products,
    });
  } catch (error: any) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'PRODUCTS_ERROR' },
    });
  }
});

/**
 * 添加产品
 * POST /api/admin/settings/products
 */
router.post('/products', async (req: Request, res: Response) => {
  try {
    const { id, name, description, category, thumbnail, features, media, sortOrder } = req.body;

    await db.query(`
      INSERT INTO products (id, name, description, category, thumbnail, features, media, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id,
      name,
      description,
      category,
      thumbnail,
      JSON.stringify(features || []),
      JSON.stringify(media || {}),
      sortOrder || 0,
    ]);

    res.json({ success: true, data: { id } });
  } catch (error: any) {
    console.error('Add product error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'ADD_PRODUCT_ERROR' },
    });
  }
});

/**
 * 更新产品
 * PUT /api/admin/settings/products/:id
 */
router.put('/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData: any = {};

    const allowedFields = ['name', 'description', 'category', 'thumbnail', 'features', 'media', 'isActive', 'sortOrder'];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        let value = req.body[field];
        let dbField = field;

        if (field === 'isActive') dbField = 'is_active';
        if (field === 'sortOrder') dbField = 'sort_order';
        if (field === 'features' || field === 'media') {
          value = JSON.stringify(value);
        }

        updateData[dbField] = value;
      }
    }

    await db.update('products', updateData, 'id = ?', [id]);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message, code: 'UPDATE_PRODUCT_ERROR' },
    });
  }
});

export default router;
