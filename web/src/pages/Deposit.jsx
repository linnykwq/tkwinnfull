import React, {useEffect, useState} from 'react'
import axios from 'axios'
const API='http://localhost:4000/api'
export default function Deposit({ token }){
  const [amount,setAmount]=useState(30); const [msg,setMsg]=useState(''); const [charge,setCharge]=useState(null)
  useEffect(()=>{},[token])
  async function createPixCharge(){ setMsg('Criando cobrança...'); try{ const r=await axios.post(`${API}/pixup/create-charge`,{ amount:Number(amount), description:'Depósito tkwinn' }, { headers:{ Authorization:`Bearer ${token}`}}); setCharge(r.data.charge); setMsg('Cobrança criada'); }catch(e){ setMsg(e.response?.data?.error||e.message) } }
  return (
    <div style={{maxWidth:520,margin:'18px auto'}} className="card">
      <h3>Depósito</h3>
      <div style={{marginTop:8}}><input className="input" type="number" value={amount} onChange={e=>setAmount(e.target.value)} /></div>
      <div style={{display:'flex',gap:8,marginTop:12}}>
        <button className="btn" onClick={createPixCharge}>Gerar cobrança Pix</button>
      </div>
      {msg && <div style={{marginTop:12}} className="small">{msg}</div>}
      {charge && <pre style={{background:'#081018',padding:10,borderRadius:8,marginTop:8}}>{JSON.stringify(charge,null,2)}</pre>}
    </div>
  )
}
