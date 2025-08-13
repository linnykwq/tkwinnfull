import React, {useState} from 'react'
import axios from 'axios'
const API='http://localhost:4000/api'
export default function Withdraw({ token }){
  const [amount,setAmount]=useState(50); const [msg,setMsg]=useState('')
  async function submit(e){ e.preventDefault(); try{ const r=await axios.post(`${API}/withdraw`,{ amount:Number(amount) },{ headers:{ Authorization:`Bearer ${token}`}}); setMsg('Saque solicitado'); }catch(e){ setMsg(e.response?.data?.error||e.message) } }
  return (
    <div style={{maxWidth:520,margin:'18px auto'}} className="card">
      <h3>Saque</h3>
      <form onSubmit={submit}>
        <div style={{marginTop:8}}><input className="input" type="number" value={amount} onChange={e=>setAmount(e.target.value)} /></div>
        <div style={{marginTop:12}}><button className="btn" type="submit">Solicitar saque</button></div>
      </form>
      {msg && <div className="small" style={{marginTop:10}}>{msg}</div>}
    </div>
  )
}
