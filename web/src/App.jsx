import React, {useState, useEffect} from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Deposit from './pages/Deposit.jsx'
import Withdraw from './pages/Withdraw.jsx'
import Settings from './pages/Settings.jsx'
import axios from 'axios'
const API = 'http://localhost:4000/api'

export default function App(){
  const [token, setToken] = useState(localStorage.getItem('token')||'')
  const [language, setLanguage] = useState('pt-BR')
  const nav = useNavigate()

  useEffect(()=>{ if (token){ axios.get(`${API}/me`, { headers:{ Authorization:`Bearer ${token}`}}).then(r=>{ setLanguage(r.data.language||'pt-BR' }) .catch(()=>{ setToken(''); localStorage.removeItem('token') }) ) } },[token])

  const onLogin = (tok)=>{ setToken(tok); localStorage.setItem('token', tok); nav('/') }
  const onLogout = ()=>{ setToken(''); localStorage.removeItem('token'); nav('/login') }

  return (
    <div>
      <div className="app-header">
        <div className="brand"><div className="logo"></div><div style={{marginLeft:6}}>tkwinn</div></div>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <div className="balance">R$ <span>0,00</span></div>
          {token ? <button className="wallet-btn" onClick={()=>nav('/deposit')}>Carteira</button> : <Link to="/login" className="wallet-btn">Entrar</Link>}
        </div>
      </div>

      <div className="container">
        <Routes>
          <Route path="/" element={<Home token={token}/>}/>
          <Route path="/login" element={<Login onLogin={onLogin}/>}/>
          <Route path="/signup" element={<Signup onLogin={onLogin}/>}/>
          <Route path="/deposit" element={<Deposit token={token}/>}/>
          <Route path="/withdraw" element={<Withdraw token={token}/>}/>
          <Route path="/settings" element={<Settings token={token} language={language} setLanguage={setLanguage}/>}/>
        </Routes>
      </div>

      <div style={{height:90}}></div>
      <div className="bottom-nav">
        <Link to="/" className="nav-item"><div>🎮</div><div>Jogos</div></Link>
        <Link to="/deposit" className="nav-item"><div>💳</div><div>Depósito</div></Link>
        <Link to="/settings" className="nav-item"><div>⚙️</div><div>Meu</div></Link>
      </div>
    </div>
  )
}
