import React, {useState} from 'react'
import axios from 'axios'
const API='http://localhost:4000/api'
export default function Settings({ token, language, setLanguage }){
  const [msg,setMsg]=useState('')
  async function save(){ setMsg(''); try{ await axios.post(`${API}/settings/language`,{ language },{ headers:{ Authorization:`Bearer ${token}`}}); setMsg('OK') }catch(e){ setMsg('Erro') } }
  return (
    <div style={{maxWidth:520,margin:'18px auto'}} className="card">
      <h3>Configurações</h3>
      <div style={{marginTop:8}}>
        <select className="input" value={language} onChange={e=>setLanguage(e.target.value)}>
          <option value="pt-BR">Brasil (pt-BR)</option>
          <option value="ar-SA">Arábia Saudita (ar-SA)</option>
        </select>
      </div>
      <div style={{marginTop:12}}><button className="btn" onClick={save}>Salvar</button></div>
      {msg && <div className="small" style={{marginTop:10}}>{msg}</div>}
    </div>
  )
}
