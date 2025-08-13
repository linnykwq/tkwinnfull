import React, {useState} from 'react'
import axios from 'axios'
const API = 'http://localhost:4000/api'
export default function Signup({ onLogin }){
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [err,setErr]=useState('')
  async function submit(e){ e.preventDefault(); setErr(''); try{ const r=await axios.post(`${API}/signup`,{email,password}); onLogin(r.data.token) }catch(e){ setErr(e.response?.data?.error||'Erro') } }
  return (
    <div style={{maxWidth:420,margin:'18px auto'}} className="card">
      <h3>Cadastro</h3>
      {err && <div style={{background:'#2b1b1b',padding:10,borderRadius:8}}>{err}</div>}
      <form onSubmit={submit}>
        <div style={{marginTop:8}}><input className="input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="email" /></div>
        <div style={{marginTop:8}}><input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="senha" /></div>
        <div style={{marginTop:12}}><button className="btn" type="submit">Criar conta</button></div>
      </form>
    </div>
  )
}
