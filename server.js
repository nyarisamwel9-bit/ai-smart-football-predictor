require("dotenv").config();
const express=require("express");
const path=require("path");
const app=express();
const PORT=process.env.PORT||3000;
const TOKEN=process.env.FOOTBALL_DATA_TOKEN;
app.use(express.static(path.join(__dirname,"public")));
app.get("/api/health",(req,res)=>res.json({ok:true,tokenConfigured:!!TOKEN}));
app.get("/api/competitions",async(req,res)=>{
 if(!TOKEN)return res.status(503).json({error:"API token is not configured"});
 try{
  const r=await fetch("https://api.football-data.org/v4/competitions",{headers:{"X-Auth-Token":TOKEN}});
  const data=await r.json(); if(!r.ok)return res.status(r.status).json({error:data.message||"Football data request failed"});
  res.json(data.competitions||[]);
 }catch(e){res.status(502).json({error:"Could not reach football data provider"});}
});
app.get("/api/matches",async(req,res)=>{
 if(!TOKEN)return res.status(503).json({error:"API token is not configured"});
 const from=req.query.from||new Date().toISOString().slice(0,10);
 const to=req.query.to||from;
 const comp=req.query.competition;
 const params=new URLSearchParams({dateFrom:from,dateTo:to});
 if(comp)params.set("competitions",comp);
 try{
  const r=await fetch("https://api.football-data.org/v4/matches?"+params,{headers:{"X-Auth-Token":TOKEN}});
  const data=await r.json();if(!r.ok)return res.status(r.status).json({error:data.message||"Football data request failed"});
  res.json(data.matches||[]);
 }catch(e){res.status(502).json({error:"Could not reach football data provider"});}
});
function poisson(l,k){let p=Math.exp(-l),v=p;for(let i=1;i<=k;i++){p*=l/i;v+=p;}return v;}
function predict(home,away){
 // Transparent baseline only: no fabricated injury, lineup, or form data.
 const h=1.42,a=1.08, max=7;let H=0,D=0,A=0,btts=0,over25=0,best={score:"0-0",p:0};
 for(let i=0;i<=max;i++)for(let j=0;j<=max;j++){
  const p=poisson(h,i)*poisson(a,j);
  if(i>j)H+=p;else if(i===j)D+=p;else A+=p;
  if(i>0&&j>0)btts+=p;if(i+j>=3)over25+=p;
  if(p>best.p)best={score:`${i}-${j}`,p};
 }
 const pct=x=>Math.round(x*100);
 const markets=[
  {name:"Home win",probability:pct(H)},{name:"Draw",probability:pct(D)},{name:"Away win",probability:pct(A)},
  {name:"Over 2.5 goals",probability:pct(over25)},{name:"Under 2.5 goals",probability:pct(1-over25)},
  {name:"Both teams to score",probability:pct(btts)},{name:"Both teams NOT to score",probability:pct(1-btts)}
 ].sort((x,y)=>y.probability-x.probability);
 return {home,away,expectedGoals:{home:h,away:a},markets,mostLikelyScore:best.score,scoreProbability:pct(best.p),
  confidence:"Low",method:"Poisson baseline with generic goal-rate assumptions",
  disclaimer:"Preliminary estimate only. Not trained on current team form, lineups, injuries, odds, or venue-specific data."};
}
app.get("/api/predict",(req,res)=>{
 const home=String(req.query.home||"Home").slice(0,80),away=String(req.query.away||"Away").slice(0,80);
 res.json(predict(home,away));
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`AI Smart Football Predictor running on ${PORT}`));