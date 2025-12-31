import mysql from 'mysql2/promise';
import { config } from './index';

// 创建数据库连接池
export const pool = mysql.createPool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// 数据库服务类
export class DatabaseService {
  /**
   * 执行查询
   */
  async query<T = any>(sql: string, params?: any[]): Promise<T[]> {
    const [rows] = await pool.execute(sql, params);
    return rows as T[];
  }

  /**
   * 执行查询并返回单条记录
   */
  async queryOne<T = any>(sql: string, params?: any[]): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] || null;
  }

  /**
   * 插入数据
   */
  async insert(table: string, data: Record<string, any>): Promise<number> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => '?').join(', ');

    const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
    const [result] = await pool.execute(sql, values);
    return (result as any).insertId;
  }

  /**
   * 更新数据
   */
  async update(
    table: string,
    data: Record<string, any>,
    where: string,
    whereParams: any[]
  ): Promise<number> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map(key => `${key} = ?`).join(', ');

    const sql = `UPDATE ${table} SET ${setClause} WHERE ${where}`;
    const [result] = await pool.execute(sql, [...values, ...whereParams]);
    return (result as any).affectedRows;
  }

  /**
   * 删除数据
   */
  async delete(table: string, where: string, whereParams: any[]): Promise<number> {
    const sql = `DELETE FROM ${table} WHERE ${where}`;
    const [result] = await pool.execute(sql, whereParams);
    return (result as any).affectedRows;
  }
}

export const db = new DatabaseService();
export default db;
