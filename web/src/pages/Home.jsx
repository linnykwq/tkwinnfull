import React, {useEffect, useState} from 'react'
import axios from 'axios'
const API = 'http://localhost:4000/api'

export default function Home({ token }){
  const [games, setGames] = useState([])
  useEffect(()=>{
    if (!token) return
    axios.get(`${API}/games`, { headers:{ Authorization:`Bearer ${token}`}}).then(r=>setGames(r.data)).catch(()=>{})
  },[token])

  return (
    <div>
      <div className="banner">
        <div style={{fontWeight:700,fontSize:16}}>CASH BACK 200%</div>
        <div style={{fontSize:13,color:'#bfc8d6'}}>Depósito acima de R$ 100 • Ganhe 200% de Bônus</div>
      </div>
      <div className="search">🔍 Procurar</div>

      <div className="section-title"><div>Lobby</div><div style={{fontSize:12}}>▾</div></div>
      <div className="games-row">
        {games.length===0 && <div style={{color:'#99a3b3',padding:12}}>Faça login para ver jogos</div>}
        {games.map(g=>(
          <div key={g.id} className="game-card">
            <img src={g.img} alt={g.name} />
            <div style={{fontWeight:700,marginTop:8}}>{g.name}</div>
            <div style={{fontSize:12,color:'#9aa4b0'}}>{g.provider}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
