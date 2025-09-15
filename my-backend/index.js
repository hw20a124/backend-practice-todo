// index.js
const express = require('express'); //Expressを読み込み
const cors = require('cors'); //CORSを読み込み
const { Pool } = require("pg");//PostgreSQLの読み込み
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// JWTの秘密鍵（本番では環境変数にするのが望ましい）
const JWT_SECRET = "your_jwt_secret";

// JWT認証ミドルウェア
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "認証情報が必要です" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { id: decoded.user_id };
    next();
  } catch (err) {
    return res.status(403).json({ error: "トークンが無効です" });
  }
};

const app = express(); // アプリケーションを作成
// JSONを受け取れるようにするミドルウェア
app.use(express.json());
// 別のオリジンからのアクセスを許可
app.use(cors());

// PostgreSQL接続プール
const pool = new Pool({
  user: "todo_user",
  host: "localhost",
  database: "todo_app",
  password: "password123",
  port: 5432,
});

// 接続確認
pool.query("SELECT NOW()", (err, res) => {
  if (err) console.error(err);
  else console.log("PostgreSQL connected:", res.rows[0]);
});

// テーブル作成
const createTableQuery = `
CREATE TABLE IF NOT EXISTS todos (
  id SERIAL PRIMARY KEY,
  task TEXT NOT NULL
)
`;

pool.query(createTableQuery)
  .then(() => console.log("Table created"))
  .catch(err => console.error(err));


// 全タスクを返す
app.get('/api/todos', authenticateJWT, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM todos WHERE user_id = $1 ORDER BY id ASC",
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// 新しいタスクを追加する
app.post('/api/todos', authenticateJWT, async (req, res) => {
  const { task } = req.body;
  if (!task || task.trim() === "") {
    return res.status(400).json({ error: "タスクが空です" });
  }

  try {
    const result = await pool.query(
      "INSERT INTO todos (task, user_id) VALUES ($1, $2) RETURNING *",
      [task, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// タスクを削除するAPI
app.delete('/api/todos/:id', authenticateJWT, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    const result = await pool.query(
      "DELETE FROM todos WHERE id = $1",
      [id]
    );
    if (result.rowCount > 0) {
      res.json({ id });
    } else {
      res.status(404).json({ error: "タスクが見つかりません" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// タスクを更新するAPI
app.put('/api/todos/:id', authenticateJWT, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { task } = req.body;

  if (!task || task.trim() === "") {
    return res.status(400).json({ error: "タスクが空です" });
  }

  try {
    const result = await pool.query(
      "UPDATE todos SET task = $1 WHERE id = $2 RETURNING *",
      [task, id]
    );
    if (result.rowCount > 0) {
      res.json(result.rows[0]);
    } else {
      res.status(404).json({ error: "タスクが見つかりません" });
    }
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// ユーザー登録
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "ユーザー名とパスワードは必須です"});
  }

  try {
    //パスワードをハッシュ化
    const hashedPassword = await bcrypt.hash(password, 10);

    // DBに登録
    const result = await pool.query(
      "INSERT INTO users (username, password) VALUES ($1, $2) RETURNING id, username",
      [username, hashedPassword]
    );

    res.status(201).json({ user: result.rows[0] });
  } catch(err) {
    console.error(err);
    // ユーザー名が重複した場合
    if (err.code == "23505") {
      res.status(400).json({ error: "ユーザー名がすでに存在します" });
    } else {
      res.status(500).json({ error: "サーバーエラー" });
    }
  }
});

// ログイン
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "ユーザー名とパスワードを入力してください" });
  }

  try {
    // 1. ユーザーが存在するか確認
    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );

    if (result.rowCount === 0) {
      return res.status(400).json({ error: "ユーザーが存在しません" });
    }
    
    const user = result.rows[0];

    // 2. パスワード照合
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({ error: "パスワードが間違っています" });
    }

    // 3. JWT 発行
    const token = jwt.sign(
      { user_id: user.id },
      JWT_SECRET,
      {expiresIn: "1h"} // 1時間有効
    );

    res.json({ token, user: { id: user.id, username: user.username } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// ルート("/")にアクセスしたときの処理
app.get('/', (req, res) => {
  res.send('Hello, backend!'); //ブラウザに文字を返す
});

// サーバーを3001番ボートで起動
app.listen(3001, () => {
  console.log('Server is running on http://localhost:3001');
});