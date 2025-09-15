import { useState, useEffect } from "react";

export default function App() {
  const [todos, setTodos] = useState([]);
  const [input, setInput] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [token, setToken] = useState(""); // ← JWTを保存

  const API_URL = "http://localhost:3001/api/todos";
  const REG_URL = "http://localhost:3001/api/register";
  const LOGIN_URL = "http://localhost:3001/api/login";

  // タスク一覧取得（JWT必須）
  const fetchTodos = async () => {
    if (!token) return; //未ログインなら取得しない
    try {
      const res = await fetch(API_URL, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setTodos(data);
    } catch (err) {
      console.error(err);
      setMessage("タスク取得エラー");
    }
  };

  // 1. 初回レンダリングでタスク一覧を取得
  useEffect(() => {
    fetchTodos();
  }, [token]);

  // 2. タスク追加
  const addTask = async () => {
    if (!input) return;
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
       },
      body: JSON.stringify({ task: input })
    });
    const newTodo = await res.json();
    setTodos(prev => [...prev, newTodo]);
    setInput("");
  };

  // 3. タスク削除
  const deleteTask = async (id) => {
    await fetch(`${API_URL}/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    });
    setTodos(prev => prev.filter(todo => todo.id !== id));
  };

  // 4. タスク編集
  const updateTask = async (id) => {
    const newTask = prompt("新しいタスク内容を入力してください");
    if (!newTask) return;
    const res = await fetch(`${API_URL}/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
       },
      body: JSON.stringify({ task: newTask })
    });
    const updatedTodo = await res.json();
    setTodos(prev => prev.map(todo => todo.id === id ? updatedTodo : todo));
  };

  //ユーザー登録関数
  const handleRegister = async () => {
    if (!username || !password) {
      setMessage("ユーザー名とパスワードを入力してください");
      return;
    }

    try {
      const res = await fetch(REG_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();

      if (res.ok) {
        setMessage(`登録成功！ユーザーID：${data.user.id}`);
        setUsername("");
        setPassword("");
      } else {
        setMessage(`エラー：${data.error}`);
      }
    } catch (err) {
      console.error(err);
      setMessage("通信エラー");
    }
  };

  //ログイン関数
  const handleLogin = async () => {
    if (!username || !password) {
      setMessage("ユーザー名とパスワードを入力してください");
      return;
    }

    try {
      const res = await fetch(LOGIN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({username, password})
      });

      const data = await res.json();

      if (res.ok) {
        setToken(data.token); //JWTを保存
        setMessage(`ログイン成功！ユーザーID：${data.user.id}`);
      } else {
        setMessage(`エラー：${data.error}`);
      }
    } catch (err) {
      console.error(err);
      setMessage("通信エラー");
    }
  };

  return (
    <div style={{ padding: 20 }}>
      {token && (
        <>
        <h1>Todo App</h1>

      {/* タスク入力 */}
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        placeholder="新しいタスク"
      />
      <button onClick={addTask}>追加</button>

      {/* タスク一覧 */}
      <ul>
        {todos.map(todo => (
          <li key={todo.id}>
            {todo.task}{" "}
            <button onClick={() => updateTask(todo.id)}>編集</button>{" "}
            <button onClick={() => deleteTask(todo.id)}>削除</button>
          </li>
        ))}
          </ul>
          </>
      )}

      <h1>ユーザー操作</h1>
      <input
        placeholder="ユーザー名"
        value={username}
        onChange={e => setUsername(e.target.value)}
      /><br />
      <input
        placeholder="パスワード"
        type="password"
        value={password}
        onChange={e => setPassword(e.target.value)} 
      /><br />
      <button onClick={handleRegister}>登録</button>
      <button onClick={handleLogin}>ログイン</button>
      <p>{message}</p>
      {token && <p>取得したJWT:{token}</p>}
    </div>
  );
}