import { useState, useCallback, useEffect } from "react";
import * as XLSX from "xlsx";

/* ═══════════ TOKENS ═══════════ */
const C={
  bg:"#0b0d0b",surface:"#111311",surface2:"#171b17",surface3:"#1e231e",
  border:"#222722",gold:"#c8943a",goldL:"#e8b55a",goldD:"#9a6e28",
  goldDim:"rgba(200,148,58,0.12)",green:"#4caf7d",greenDim:"rgba(76,175,125,0.10)",
  red:"#c0392b",redDim:"rgba(192,57,43,0.10)",blue:"#4a9ebb",blueDim:"rgba(74,158,187,0.10)",
  white:"#f0ede6",muted:"#636860",muted2:"#363b36",
};
const F={sans:"system-ui,-apple-system,sans-serif",mono:"'Courier New',monospace",serif:"Georgia,'Times New Roman',serif"};
const row=(gap=0,j="flex-start",a="center",wrap=false)=>({display:"flex",flexDirection:"row",alignItems:a,justifyContent:j,gap,flexWrap:wrap?"wrap":"nowrap"});
const col=(gap=0)=>({display:"flex",flexDirection:"column",gap});

/* ═══════════ LIMITS & HELPERS ═══════════ */
const LIMITS={demo:3,free:10};
const isPaid=(u)=>u&&(u.plan==="starter"||u.plan==="growth"||u.plan==="enterprise");
const isGuestDemo=(u)=>!u||u.email==="demo@datanaija.ng";

/* ═══════════ STORAGE ═══════════ */
const DB={
  async get(key){try{const r=await window.storage.get(key);return r?JSON.parse(r.value):null;}catch{return null;}},
  async set(key,val){try{await window.storage.set(key,JSON.stringify(val));}catch{}},
  async del(key){try{await window.storage.delete(key);}catch{}},
  async getSession(){return DB.get("dn:session");},
  async saveSession(u){await DB.set("dn:session",{email:u.email,name:u.name,plan:u.plan,isGuest:u.isGuest||false});},
  async clearSession(){await DB.del("dn:session");},
  async getUser(email){return DB.get("dn:user:"+email);},
  async saveUser(u){await DB.set("dn:user:"+u.email,u);},
  async getHistory(email){const h=await DB.get("dn:hist:"+email);return h||[];},
  async addReport(email,report){
    const h=await DB.getHistory(email);
    h.unshift({...report,id:Date.now(),date:new Date().toLocaleDateString("en-NG")});
    if(h.length>20)h.pop();
    await DB.set("dn:hist:"+email,h);
    return h;
  },
  async getUsage(key){const v=await DB.get("dn:usage:"+key);return typeof v==="number"?v:0;},
  async incUsage(key){const v=await DB.getUsage(key);await DB.set("dn:usage:"+key,v+1);return v+1;},
};

/* ═══════════ SHARED UI ═══════════ */
function Btn({children,onClick,v="gold",disabled=false,small=false,full=false,sx={}}){
  const [h,sH]=useState(false);
  const base={fontFamily:F.sans,fontWeight:600,letterSpacing:.3,cursor:disabled?"not-allowed":"pointer",
    border:"none",transition:"all .18s",opacity:disabled?.45:1,
    fontSize:small?11:13,padding:small?"6px 13px":"11px 24px",width:full?"100%":"auto"};
  const variants={
    gold:{background:h&&!disabled?C.goldL:C.gold,color:C.bg},
    outline:{background:"transparent",color:h?C.goldL:C.muted,border:"1px solid "+(h?C.gold:C.border)},
    ghost:{background:h?C.surface2:"transparent",color:h?C.white:C.muted,border:"1px solid "+C.border},
    danger:{background:h?C.redDim:"transparent",color:h?C.red:C.muted,border:"1px solid "+(h?C.red:C.border)},
    green:{background:h&&!disabled?"#3d9a6a":C.green,color:"#fff"},
    wa:{background:h&&!disabled?"#1ebe5a":"#25d366",color:"#fff",border:"none"},
  };
  return(
    <button onMouseOver={()=>sH(true)} onMouseOut={()=>sH(false)} onClick={disabled?undefined:onClick}
      style={{...base,...variants[v],...sx}}>{children}</button>
  );
}

const Tag=({c,children})=>(
  <span style={{fontFamily:F.mono,fontSize:10,letterSpacing:2,textTransform:"uppercase",
    color:c||C.gold,background:(c||C.gold)+"18",padding:"3px 8px",display:"inline-block"}}>{children}</span>
);

function Field({label,type="text",value,onChange,placeholder,hint,required,error,sx={}}){
  const [f,sF]=useState(false);
  return(
    <div style={{marginBottom:16}}>
      {label&&<div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:5}}>
        {label}{required&&<span style={{color:C.gold}}> *</span>}
      </div>}
      <input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder||""}
        onFocus={()=>sF(true)} onBlur={()=>sF(false)}
        style={{width:"100%",background:C.surface3,border:"1px solid "+(error?C.red:f?C.gold:C.border),
          color:C.white,padding:"10px 12px",fontSize:13,fontFamily:F.sans,outline:"none",boxSizing:"border-box",...sx}}/>
      {hint&&!error&&<div style={{fontSize:11,color:C.muted2,marginTop:3}}>{hint}</div>}
      {error&&<div style={{fontSize:11,color:C.red,marginTop:3}}>⚠ {error}</div>}
    </div>
  );
}

function useTyping(text,speed=9){
  const [shown,setShown]=useState("");const [done,setDone]=useState(false);
  useEffect(()=>{
    if(!text){setShown("");setDone(false);return;}
    setShown("");setDone(false);let i=0;
    const id=setInterval(()=>{i++;setShown(text.slice(0,i));if(i>=text.length){clearInterval(id);setDone(true);}},speed);
    return()=>clearInterval(id);
  },[text]);
  return{shown,done};
}

/* ═══════════ DATA ENGINE ═══════════ */
const SAMPLE=[
  {date:"2024-01-03",product:"Indomie Chicken 70g",quantity:120,unit_price:150,customer:"Alhaji Store - Kano",category:"Noodles"},
  {date:"2024-01-03",product:"Peak Milk 400g",quantity:45,unit_price:850,customer:"Mama Titi - Lagos",category:"Dairy"},
  {date:"2024-01-04",product:"Indomie Chicken 70g",quantity:200,unit_price:150,customer:"Alhaji Store - Kano",category:"Noodles"},
  {date:"2024-01-04",product:"Close-Up Toothpaste",quantity:30,unit_price:600,customer:"Chioma Supermart",category:"Household"},
  {date:"2024-01-05",product:"Peak Milk 400g",quantity:20,unit_price:850,customer:"Chioma Supermart",category:"Dairy"},
  {date:"2024-01-05",product:"Dangote Sugar 1kg",quantity:80,unit_price:700,customer:"Mama Titi - Lagos",category:"Staples"},
  {date:"2024-01-06",product:"Indomie Chicken 70g",quantity:150,unit_price:150,customer:"Bello Distributors",category:"Noodles"},
  {date:"2024-01-06",product:"Milo 400g",quantity:25,unit_price:1800,customer:"Chioma Supermart",category:"Beverages"},
  {date:"2024-01-07",product:"Dangote Sugar 1kg",quantity:60,unit_price:700,customer:"Alhaji Store - Kano",category:"Staples"},
  {date:"2024-01-07",product:"Close-Up Toothpaste",quantity:10,unit_price:600,customer:"Bello Distributors",category:"Household"},
  {date:"2024-01-08",product:"Peak Milk 400g",quantity:60,unit_price:850,customer:"Alhaji Store - Kano",category:"Dairy"},
  {date:"2024-01-08",product:"Milo 400g",quantity:40,unit_price:1800,customer:"Mama Titi - Lagos",category:"Beverages"},
  {date:"2024-01-09",product:"Indomie Chicken 70g",quantity:90,unit_price:150,customer:"Chioma Supermart",category:"Noodles"},
  {date:"2024-01-09",product:"Dangote Sugar 1kg",quantity:100,unit_price:700,customer:"Bello Distributors",category:"Staples"},
  {date:"2024-01-10",product:"Milo 400g",quantity:15,unit_price:1800,customer:"Alhaji Store - Kano",category:"Beverages"},
  {date:"2024-01-10",product:"Close-Up Toothpaste",quantity:50,unit_price:600,customer:"Mama Titi - Lagos",category:"Household"},
  {date:"2024-01-11",product:"Peak Milk 400g",quantity:30,unit_price:850,customer:"Bello Distributors",category:"Dairy"},
  {date:"2024-01-11",product:"Indomie Chicken 70g",quantity:180,unit_price:150,customer:"Mama Titi - Lagos",category:"Noodles"},
  {date:"2024-01-12",product:"Dangote Sugar 1kg",quantity:45,unit_price:700,customer:"Chioma Supermart",category:"Staples"},
  {date:"2024-01-12",product:"Milo 400g",quantity:55,unit_price:1800,customer:"Bello Distributors",category:"Beverages"},
];

/* ═══════════ DATA CLEANING ENGINE ═══════════ */
// Normalize a raw field name to canonical key
function normField(row,keys){
  for(const k of keys){
    const val=row[k]??row[k.toLowerCase()]??row[k.toUpperCase()]??row[k.charAt(0).toUpperCase()+k.slice(1)];
    if(val!==undefined&&val!==null&&String(val).trim()!=="")return String(val).trim();
  }
  return null;
}

// Canonical text: lowercase, trim, collapse spaces
const canon=s=>String(s||"").toLowerCase().replace(/\s+/g," ").trim();

// Title-case a string
const titleCase=s=>s.replace(/\b\w/g,c=>c.toUpperCase());

// IQR-based outlier detection for an array of numbers
function iqrBounds(arr){
  if(arr.length<4)return{lo:-Infinity,hi:Infinity};
  const sorted=[...arr].sort((a,b)=>a-b);
  const q1=sorted[Math.floor(sorted.length*0.25)];
  const q3=sorted[Math.floor(sorted.length*0.75)];
  const iqr=q3-q1;
  return{lo:q1-3*iqr, hi:q3+3*iqr}; // 3×IQR = extreme outlier threshold
}

// Levenshtein distance for fuzzy product/customer name matching
function levenshtein(a,b){
  const m=a.length,n=b.length;
  const d=Array.from({length:m+1},(_,i)=>Array.from({length:n+1},(_,j)=>i===0?j:j===0?i:0));
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)
    d[i][j]=a[i-1]===b[j-1]?d[i-1][j-1]:1+Math.min(d[i-1][j],d[i][j-1],d[i-1][j-1]);
  return d[m][n];
}

function cleanData(rawRows){
  const issues=[];   // each: {row, type, field, original, fixed, action}
  const raw=rawRows.length;

  // ── PASS 1: Normalize fields ─────────────────────────────────────────────
  const normalized=rawRows.map((r,idx)=>{
    const dateRaw=normField(r,["date","Date","DATE","sale_date","Sale Date","transaction_date"]);
    const productRaw=normField(r,["product","Product","PRODUCT","item","Item","product_name","Product Name","goods"]);
    const qtyRaw=normField(r,["quantity","Quantity","QTY","qty","units","Units","amount","Amount"]);
    const priceRaw=normField(r,["unit_price","Unit_Price","price","Price","unit price","PRICE","rate","Rate","cost","Cost"]);
    const customerRaw=normField(r,["customer","Customer","CUSTOMER","client","Client","route","Route","buyer","Buyer","shop"]);
    const categoryRaw=normField(r,["category","Category","CATEGORY","type","Type","group","Group","dept"]);

    const qty=parseFloat(String(qtyRaw||"0").replace(/[^0-9.-]/g,""));
    const price=parseFloat(String(priceRaw||"0").replace(/[^0-9.-]/g,""));

    // Null/missing product → flag, skip
    if(!productRaw){
      issues.push({row:idx+1,type:"null",field:"product",original:"(empty)",fixed:"—",action:"dropped"});
      return null;
    }

    // Missing qty → flag, set 0 (will be dropped later)
    if(!qtyRaw||isNaN(qty)||qty<=0){
      issues.push({row:idx+1,type:"null",field:"quantity",original:qtyRaw||"(empty)",fixed:"0",action:"dropped"});
      return null;
    }

    // Negative price → flag, treat as 0
    let finalPrice=price;
    if(price<0){
      issues.push({row:idx+1,type:"inconsistency",field:"unit_price",original:String(price),fixed:"0",action:"corrected"});
      finalPrice=0;
    }

    // Null price → flag but keep (some entries may be barters/samples)
    if(!priceRaw||isNaN(price)){
      issues.push({row:idx+1,type:"null",field:"unit_price",original:priceRaw||"(empty)",fixed:"0",action:"defaulted"});
      finalPrice=0;
    }

    // Null customer → default
    let customer=customerRaw?titleCase(customerRaw.trim()):"Walk-in";
    if(!customerRaw){
      issues.push({row:idx+1,type:"null",field:"customer",original:"(empty)",fixed:"Walk-in",action:"defaulted"});
    }

    // Clean product name: trim, title-case
    const product=titleCase(productRaw.trim());

    // Null/invalid date → use today
    let date=dateRaw||"";
    if(!date||!/\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(date)){
      const today=new Date().toISOString().split("T")[0];
      if(date){issues.push({row:idx+1,type:"inconsistency",field:"date",original:date,fixed:today,action:"corrected"});}
      else{issues.push({row:idx+1,type:"null",field:"date",original:"(empty)",fixed:today,action:"defaulted"});}
      date=today;
    }

    const category=categoryRaw?titleCase(categoryRaw.trim()):"General";

    return{_row:idx+1,date,product,qty,price:finalPrice,customer,category};
  }).filter(Boolean);

  // ── PASS 2: Fix inconsistencies — fuzzy product/customer name matching ────
  // Build canonical name → canonical form mapping
  // If two products are within edit-distance 2 of each other (case-insensitive), merge them
  const productNames=[...new Set(normalized.map(r=>r.product))];
  const productMap={};
  productNames.forEach(name=>{
    productMap[name]=name; // default: map to itself
  });
  // Fuzzy merge: for each pair, if canon distance <= 2 and shorter than 20 chars
  for(let i=0;i<productNames.length;i++){
    for(let j=i+1;j<productNames.length;j++){
      const a=productNames[i],b=productNames[j];
      const ca=canon(a),cb=canon(b);
      if(ca===cb&&a!==b){
        // Exact canon match, different case/spacing → merge to longer/more specific
        const winner=a.length>=b.length?a:b;
        productMap[a]=winner;productMap[b]=winner;
        issues.push({row:"multiple",type:"inconsistency",field:"product",original:`"${a}" vs "${b}"`,fixed:winner,action:"merged"});
      } else if(ca.length<=25&&cb.length<=25&&Math.abs(ca.length-cb.length)<=2){
        const dist=levenshtein(ca,cb);
        if(dist===1){
          // 1-char typo — merge to the one that appears more often
          const aCount=normalized.filter(r=>r.product===a).length;
          const bCount=normalized.filter(r=>r.product===b).length;
          const winner=aCount>=bCount?a:b;
          productMap[a]=winner;productMap[b]=winner;
          issues.push({row:"multiple",type:"inconsistency",field:"product",original:`"${a}" / "${b}" (typo)`,fixed:winner,action:"merged"});
        }
      }
    }
  }
  // Apply product map
  normalized.forEach(r=>{
    const mapped=productMap[r.product];
    if(mapped&&mapped!==r.product){r.product=mapped;}
  });

  // Same fuzzy merge for customer names
  const customerNames=[...new Set(normalized.map(r=>r.customer))];
  const customerMap={};
  customerNames.forEach(n=>{customerMap[n]=n;});
  for(let i=0;i<customerNames.length;i++){
    for(let j=i+1;j<customerNames.length;j++){
      const a=customerNames[i],b=customerNames[j];
      const ca=canon(a),cb=canon(b);
      if(ca===cb&&a!==b){
        const winner=a.length>=b.length?a:b;
        customerMap[a]=winner;customerMap[b]=winner;
        issues.push({row:"multiple",type:"inconsistency",field:"customer",original:`"${a}" vs "${b}"`,fixed:winner,action:"merged"});
      }
    }
  }
  normalized.forEach(r=>{const m=customerMap[r.customer];if(m&&m!==r.customer)r.customer=m;});

  // ── PASS 3: Remove duplicates ─────────────────────────────────────────────
  // A duplicate = same date + product + customer + qty + price
  const seen=new Set();
  const deduped=[];
  normalized.forEach(r=>{
    const key=[r.date,canon(r.product),canon(r.customer),r.qty,r.price].join("|");
    if(seen.has(key)){
      issues.push({row:r._row,type:"duplicate",field:"all",original:"Identical record",fixed:"—",action:"removed"});
    } else {
      seen.add(key);
      deduped.push(r);
    }
  });

  // ── PASS 4: Detect outliers ───────────────────────────────────────────────
  // Per-product: if a single transaction qty or revenue is an extreme outlier, flag it
  const productGroups={};
  deduped.forEach(r=>{
    if(!productGroups[r.product])productGroups[r.product]=[];
    productGroups[r.product].push(r);
  });

  const outlierFlags=new Set();
  Object.entries(productGroups).forEach(([prod,recs])=>{
    if(recs.length<3)return; // need min 3 records to detect outliers
    const qtys=recs.map(r=>r.qty);
    const revs=recs.map(r=>r.qty*r.price);
    const qtyBounds=iqrBounds(qtys);
    const revBounds=iqrBounds(revs);
    recs.forEach(r=>{
      const rev=r.qty*r.price;
      if(r.qty>qtyBounds.hi||r.qty<qtyBounds.lo){
        issues.push({row:r._row,type:"outlier",field:"quantity",
          original:String(r.qty),fixed:"flagged",
          action:`${r.product} qty ${r.qty} is far outside normal range (${Math.round(qtyBounds.lo)}–${Math.round(qtyBounds.hi)}). Kept but flagged.`});
        outlierFlags.add(r._row);
      } else if(rev>revBounds.hi){
        issues.push({row:r._row,type:"outlier",field:"revenue",
          original:"₦"+rev.toLocaleString(),fixed:"flagged",
          action:`${r.product} revenue ₦${rev.toLocaleString()} is unusually high. Verify this transaction.`});
        outlierFlags.add(r._row);
      }
    });
  });

  // ── SUMMARY ───────────────────────────────────────────────────────────────
  const nullsFixed=issues.filter(i=>i.type==="null").length;
  const dupsRemoved=issues.filter(i=>i.type==="duplicate").length;
  const inconsistenciesFixed=issues.filter(i=>i.type==="inconsistency").length;
  const outliersFound=issues.filter(i=>i.type==="outlier").length;

  const cleanReport={
    rawCount:raw,
    cleanCount:deduped.length,
    nullsFixed,
    dupsRemoved,
    inconsistenciesFixed,
    outliersFound,
    droppedCount:raw-deduped.length,
    issues,       // full audit log
    score:Math.max(0,100-Math.round((issues.length/Math.max(raw,1))*100)), // data quality score
  };

  return{clean:deduped,report:cleanReport};
}

function crunch(rows){
  const pM={},cM={},catM={};
  let totalRev=0,totalUnits=0;
  rows.forEach(r=>{
    const rev=r.qty*r.price;totalRev+=rev;totalUnits+=r.qty;
    if(!pM[r.product])pM[r.product]={rev:0,units:0};
    pM[r.product].rev+=rev;pM[r.product].units+=r.qty;
    if(!cM[r.customer])cM[r.customer]={rev:0,orders:0};
    cM[r.customer].rev+=rev;cM[r.customer].orders++;
    if(!catM[r.category])catM[r.category]={rev:0,units:0};
    catM[r.category].rev+=rev;catM[r.category].units+=r.qty;
  });
  const products=Object.entries(pM).map(([n,v])=>({name:n,...v})).sort((a,b)=>b.rev-a.rev);
  const customers=Object.entries(cM).map(([n,v])=>({name:n,...v})).sort((a,b)=>b.rev-a.rev);
  const categories=Object.entries(catM).map(([n,v])=>({name:n,...v})).sort((a,b)=>b.rev-a.rev);
  const mid=Math.floor(rows.length/2);
  const rP={},oP={};
  rows.slice(mid).forEach(r=>{rP[r.product]=(rP[r.product]||0)+r.qty;});
  rows.slice(0,mid).forEach(r=>{oP[r.product]=(oP[r.product]||0)+r.qty;});
  const forecasts=products.map(p=>{
    const rc=rP[p.name]||0,ol=oP[p.name]||1;
    const pct=((rc-ol)/ol)*100;
    return{name:p.name,units:p.units,next:Math.round(p.units*(1+(pct/100)*0.5)),pct:+pct.toFixed(1)};
  });
  const alerts=[];
  forecasts.forEach(f=>{
    if(f.pct>20)alerts.push({type:"good",icon:"📈",title:f.name+" — trending up",sub:"+"+f.pct+"% growth. Stock up before you run out."});
    else if(f.pct<-20)alerts.push({type:"urgent",icon:"⚠️",title:f.name+" — dropping",sub:f.pct+"% decline. Check pricing or demand shifts."});
  });
  if(!alerts.length)alerts.push({type:"info",icon:"📊",title:"Sales stable across all products",sub:"No extreme swings detected. Keep monitoring weekly."});
  return{products,customers,categories,forecasts,alerts,totalRev,totalUnits,count:rows.length};
}

/* ═══════════ AI ═══════════ */
async function callClaude(messages,system){
  try{
    // In development (Claude artifact): call Anthropic directly (no key needed)
    // In production (Netlify): route through serverless proxy that holds the API key
    const isDev=typeof window!=="undefined"&&window.location.hostname==="claude.ai";
    const endpoint=isDev
      ?"https://api.anthropic.com/v1/messages"
      :"/api/claude";
    const res=await fetch(endpoint,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1200,system,messages}),
    });
    const d=await res.json();
    if(d.error)return"AI error: "+(d.error.message||JSON.stringify(d.error));
    return d.content?.map(c=>c.text||"").join("")||"Could not generate response.";
  }catch(e){return"Connection error — "+e.message;}
}

function buildCtx(st){
  return`You are DataNaija, an expert business analyst for Nigerian FMCG distributors and retailers.
BUSINESS DATA:
- Total Revenue: ₦${st.totalRev.toLocaleString()} | Units Sold: ${st.totalUnits.toLocaleString()} | Records: ${st.count}
- Top Products: ${st.products.slice(0,5).map(p=>`${p.name} (₦${p.rev.toLocaleString()})`).join(", ")}
- Top Customers: ${st.customers.slice(0,4).map(c=>`${c.name} (₦${c.rev.toLocaleString()}, ${c.orders} orders)`).join(", ")}
- Categories: ${st.categories.map(c=>`${c.name} ₦${c.rev.toLocaleString()}`).join(", ")}
- Forecast trends: ${st.forecasts.slice(0,4).map(f=>`${f.name} ${f.pct>0?"+":""}${f.pct}%`).join(", ")}`;
}

const LANG={
  english:"Write in clear professional Nigerian English. Be direct and specific with naira figures.",
  pidgin:"Write entirely in Nigerian Pidgin English throughout — real Lagos pidgin like 'e don do', 'how e take dey go', 'na so e be'. Sound like a sharp business person breaking down numbers for their oga. Stay in pidgin from start to finish.",
  yoruba:`Write this ENTIRE report in proper fluent Yoruba language. Not English with Yoruba words — genuine complete Yoruba sentences and paragraphs throughout, with correct grammar and tonal context. Use business vocabulary a Yoruba-speaking distributor in southwestern Nigeria would fully understand. Include all naira figures. Example phrases: "Ọjà rẹ ń lọ dáadáa", "Ẹ jẹ́ ká wo àwọn ọjà tó ń tà jùlọ", "Ó ṣe pàtàkì pé ẹ mú ọjà pọ̀ sí i".`,
  igbo:`Write this ENTIRE report in proper fluent Igbo language. Not English with Igbo words — genuine complete Igbo sentences and paragraphs throughout, with correct Igbo grammar. Use business vocabulary an Igbo-speaking trader in southeastern Nigeria would fully understand. Include all naira figures. Example phrases: "Ahịa gị na-aga nke ọma", "Ngwongwo kacha ere nke ọma bụ", "Ọ dị mkpa ka ị were ihe ndị a mee".`,
  hausa:`Rubuta wannan rahoton GABA DAYA da harshen Hausa na ainihi. Ba Turanci da kalmomin Hausa — jimloli da sakin layi na Hausa ta gaske a duk faɗin rahoton, da nahawu mai kyau. Yi amfani da kalmomi na kasuwanci da dan kasuwa Bahaushe a Arewacin Nijeriya zai fahimta sosai. Ka haɗa duk adadin kuɗi. Misalai: "Kasuwancin ka na tafiya sosai", "Kayayyakin da suka fi siyarwa su ne", "Yana da matukar muhimmanci ka".`,
};

/* ═══════════ PLANS ═══════════ */
const PLANS=[
  {id:"starter",name:"Starter",price:4900,color:C.muted,
   features:["500 records / upload","AI report (English only)","Product & customer analysis","2 users","Email support"],whatsapp:false},
  {id:"growth",name:"Growth",price:9900,color:C.gold,featured:true,
   features:["Unlimited records","All 5 languages","Forecasting + AI Chat","Restock alerts","Report history","WhatsApp delivery","5 users","Priority support"],whatsapp:true},
  {id:"enterprise",name:"Enterprise",price:null,color:C.blue,
   features:["Multiple branches","POS / ERP integration","WhatsApp reports","Unlimited users","Dedicated analyst"],whatsapp:true},
];

/* ═══════════ LANG PILLS ═══════════ */
const LANGS=[["english","English"],["pidgin","Pidgin"],["yoruba","Yorùbá"],["igbo","Igbo"],["hausa","Hausa"]];
function LangPills({lang,setLang,size="sm"}){
  return(
    <div style={{...row(6,undefined,undefined,true)}}>
      {LANGS.map(([k,v])=>(
        <button key={k} onClick={()=>setLang(k)}
          style={{background:lang===k?C.goldDim:"transparent",border:"1px solid "+(lang===k?C.gold:C.border),
            color:lang===k?C.gold:C.muted,padding:size==="sm"?"4px 10px":"5px 14px",
            fontFamily:F.mono,fontSize:size==="sm"?9:10,cursor:"pointer",letterSpacing:1,transition:"all .15s"}}>
          {v}
        </button>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   LANDING PAGE
══════════════════════════════════════════════════════════ */
function Landing({onAuth,onDemo}){
  const [scrollY,setScrollY]=useState(0);
  const [menuOpen,setMenuOpen]=useState(false);
  const [activeQ,setActiveQ]=useState(null);

  useEffect(()=>{
    const onScroll=()=>setScrollY(window.scrollY||0);
    window.addEventListener("scroll",onScroll,{passive:true});
    return()=>window.removeEventListener("scroll",onScroll);
  },[]);

  const navScrolled=scrollY>40;

  /* ── Audience cards ── */
  const audiences=[
    {icon:"🏪",title:"FMCG Distributors",sub:"You move goods across multiple routes and need to know which products and which customers are actually making you money — not just volume.",stat:"₦5M–₦50M/mo"},
    {icon:"🛒",title:"Supermarkets & Retail",sub:"Your POS prints receipts but you can't see trends. You need to know what to reorder, what's dying, and which shelf is your goldmine.",stat:"50–500 SKUs"},
    {icon:"📦",title:"Wholesale Merchants",sub:"You manage high volume, thin margins. A single bad product can eat your profit for the month. You need data to cut fast and stock smart.",stat:"Multi-category"},
    {icon:"💊",title:"Pharmacies & Specialty",sub:"Expiry dates, seasonal demand, supplier terms. You need a system that flags risk before it becomes loss.",stat:"High-stakes"},
  ];

  /* ── Features ── */
  const features=[
    {icon:"🤖",label:"AI Analyst Report",desc:"Plain-language business memo written by AI — not charts, not tables. Just decisions. In your language.",accent:C.gold},
    {icon:"🧹",label:"Auto Data Cleaning",desc:"Removes duplicates, fills blanks, fixes typos, detects outliers. Your messy Excel becomes clean insight.",accent:C.green},
    {icon:"💬",label:"Ask Your Data Anything",desc:"'Which customer should I call first?' — type the question, get the answer. No SQL, no pivot tables.",accent:C.blue},
    {icon:"📈",label:"Demand Forecasting",desc:"Next-period stock prediction per product based on your real sales trend. Know what to order before you run out.",accent:C.goldL},
    {icon:"🌍",label:"5 Nigerian Languages",desc:"Reports in English, Pidgin, Yorùbá, Igbo, or Hausa. Speak to every member of your team in their language.",accent:C.green},
    {icon:"📲",label:"WhatsApp Delivery",desc:"Send your full business report directly to WhatsApp. Share with your partner, accountant, or team in one tap.",accent:"#25d366"},
    {icon:"⚠️",label:"Restock Alerts",desc:"Automatic flags when a product is trending down or running low. Stop losing sales to stockouts.",accent:C.red},
    {icon:"📂",label:"Report History",desc:"Every analysis you run is saved. Compare this month to last month. Track your business over time.",accent:C.muted},
  ];

  /* ── Testimonials ── */
  const testimonials=[
    {name:"Alhaji Musa B.",role:"FMCG Distributor · Kano",text:"I dey run this business 12 years. First time I know which customer dey carry my money and which one dey waste my time. DataNaija show me everything for 2 minutes.",avatar:"AB"},
    {name:"Chioma Okafor",role:"Supermarket Owner · Onitsha",text:"My accountant wan charge me ₦80,000 for report wey DataNaija do for free. The Igbo version surprised me — my staff can read and understand everything.",avatar:"CO"},
    {name:"Babatunde A.",role:"Wholesale Merchant · Lagos",text:"The outlier detection caught a ₦420,000 entry error in my upload. That alone paid for 3 years of subscription.",avatar:"BA"},
  ];

  /* ── FAQ ── */
  const faqs=[
    {q:"Do I need to know data analysis or Excel formulas?",a:"No. You upload your file or type in your numbers. DataNaija does everything else — cleaning, analysis, and writing the report — automatically."},
    {q:"What file formats do you accept?",a:"Excel (.xlsx, .xls) and CSV. If your POS exports any of these, you're ready. You can also enter data manually using our guided sheet builder."},
    {q:"How accurate are the AI reports?",a:"The AI reads your exact figures and writes based on them. The data cleaning engine first removes duplicates, fixes typos, and flags outliers — so the report is only as wrong as your source data, and we actively help you fix that too."},
    {q:"Is my business data safe?",a:"Your data is processed in your browser session only. We do not store your raw sales data on any server. Report summaries saved to history stay in your account storage only."},
    {q:"Can I use it in Yoruba or Hausa?",a:"Yes. All 5 Nigerian languages are supported — English, Pidgin, Yorùbá, Igbo, and Hausa. Switch language and regenerate any report in seconds."},
    {q:"What's the difference between Free and Growth?",a:"Free gives you 10 full AI analyses. Growth (₦9,900/mo) gives you unlimited analyses, WhatsApp delivery, all 5 languages, report history, and priority support."},
  ];

  return(
    <div style={{background:C.bg,color:C.white,fontFamily:F.sans,overflowX:"hidden"}}>
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes pulse{0%,100%{opacity:.4}50%{opacity:1}}
        @keyframes scanline{0%{top:-4px}100%{top:100%}}
        @keyframes floatA{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-12px) rotate(1deg)}}
        @keyframes floatB{0%,100%{transform:translateY(0) rotate(1deg)}50%{transform:translateY(-8px) rotate(-1deg)}}
        @keyframes ticker{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}
        .dn-fadein{animation:fadeUp .7s ease both}
        .dn-fadein-d1{animation:fadeUp .7s .1s ease both}
        .dn-fadein-d2{animation:fadeUp .7s .2s ease both}
        .dn-fadein-d3{animation:fadeUp .7s .3s ease both}
        .dn-fadein-d4{animation:fadeUp .7s .4s ease both}
        .feat-card:hover{background:${C.surface2}!important;transform:translateY(-3px);border-color:${C.gold}!important;}
        .aud-card:hover .aud-icon{transform:scale(1.12);}
        .aud-card:hover{border-color:${C.gold}!important;}
        .faq-item{border-bottom:1px solid ${C.border};transition:background .15s;}
        .faq-item:hover{background:${C.surface};}
        .test-card:hover{border-color:${C.gold}!important;}
        .cta-btn:hover{transform:translateY(-2px);box-shadow:0 8px 32px rgba(200,148,58,.3)!important;}
        .ghost-btn:hover{border-color:${C.gold}!important;color:${C.gold}!important;}
        @media(max-width:768px){
          .hero-grid{flex-direction:column!important;text-align:center!important;}
          .hero-ctas{justify-content:center!important;}
          .feats-grid{grid-template-columns:1fr!important;}
          .aud-grid{grid-template-columns:1fr 1fr!important;}
          .test-grid{grid-template-columns:1fr!important;}
          .pricing-grid{grid-template-columns:1fr!important;}
          .ticker-section{display:none!important;}
          .nav-links{display:none!important;}
          .mobile-menu-btn{display:flex!important;}
          .stats-strip{grid-template-columns:1fr 1fr!important;}
          .section-pad{padding:56px 5vw!important;}
          .hero-heading{font-size:clamp(2.2rem,9vw,3.6rem)!important;}
          .hero-visual{display:none!important;}
        }
        @media(max-width:480px){
          .aud-grid{grid-template-columns:1fr!important;}
          .hero-heading{font-size:clamp(1.8rem,8vw,2.8rem)!important;}
        }
        @media(min-width:769px){
          .mobile-menu-btn{display:none!important;}
          .feats-grid{grid-template-columns:repeat(4,1fr)!important;}
          .aud-grid{grid-template-columns:repeat(4,1fr)!important;}
          .test-grid{grid-template-columns:repeat(3,1fr)!important;}
        }
      `}</style>

      {/* ── STICKY NAV ── */}
      <nav style={{position:"fixed",top:0,left:0,right:0,zIndex:500,
        background:navScrolled?"rgba(11,13,11,.97)":C.bg,
        borderBottom:"1px solid "+(navScrolled?C.border:"transparent"),
        backdropFilter:navScrolled?"blur(12px)":"none",
        transition:"all .25s",padding:"0 5vw"}}>
        <div style={{maxWidth:1100,margin:"0 auto",height:60,...row(0,"space-between")}}>
          {/* Logo */}
          <div style={{...row(10),cursor:"pointer"}} onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}>
            <div style={{width:32,height:32,background:C.goldDim,border:"1px solid "+C.gold,
              display:"flex",alignItems:"center",justifyContent:"center"}}>
              <span style={{fontFamily:F.serif,fontWeight:700,fontSize:13,color:C.gold}}>DN</span>
            </div>
            <span style={{fontFamily:F.serif,fontWeight:700,fontSize:18,color:C.white}}>
              Data<span style={{color:C.gold}}>Naija</span>
              <sup style={{fontSize:9,fontFamily:F.mono,color:C.muted,marginLeft:2}}>AI</sup>
            </span>
          </div>

          {/* Desktop nav links */}
          <div className="nav-links" style={{...row(32)}}>
            {[["Who It's For","#for"],["Features","#features"],["Pricing","#pricing"],["FAQ","#faq"]].map(([l,h])=>(
              <a key={l} href={h}
                style={{color:C.muted,fontSize:13,textDecoration:"none",fontFamily:F.sans,
                  transition:"color .15s",letterSpacing:.3}}
                onMouseOver={e=>e.target.style.color=C.white}
                onMouseOut={e=>e.target.style.color=C.muted}>{l}</a>
            ))}
          </div>

          {/* CTA buttons */}
          <div style={{...row(10)}}>
            <button className="ghost-btn"
              onClick={onAuth}
              style={{background:"none",border:"1px solid "+C.border,color:C.muted,
                padding:"8px 18px",fontFamily:F.sans,fontSize:12,fontWeight:600,
                cursor:"pointer",transition:"all .15s",letterSpacing:.3}}>
              Sign In
            </button>
            <button className="cta-btn"
              onClick={onAuth}
              style={{background:C.gold,color:C.bg,border:"none",
                padding:"8px 18px",fontFamily:F.sans,fontSize:12,fontWeight:700,
                cursor:"pointer",transition:"all .2s",letterSpacing:.3,boxShadow:"none"}}>
              Get Started Free
            </button>
            {/* Mobile hamburger */}
            <button className="mobile-menu-btn"
              onClick={()=>setMenuOpen(o=>!o)}
              style={{background:"none",border:"1px solid "+C.border,color:C.white,
                width:36,height:36,cursor:"pointer",fontSize:16,alignItems:"center",justifyContent:"center"}}>
              {menuOpen?"✕":"☰"}
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {menuOpen&&(
          <div style={{background:"rgba(11,13,11,.98)",borderTop:"1px solid "+C.border,
            padding:"16px 5vw 20px"}}>
            {[["Who It's For","#for"],["Features","#features"],["Pricing","#pricing"],["FAQ","#faq"]].map(([l,h])=>(
              <a key={l} href={h} onClick={()=>setMenuOpen(false)}
                style={{display:"block",color:C.muted,fontSize:14,textDecoration:"none",
                  padding:"10px 0",borderBottom:"1px solid "+C.border}}>
                {l}
              </a>
            ))}
            <div style={{...col(8),marginTop:16}}>
              <button onClick={()=>{setMenuOpen(false);onAuth();}}
                style={{background:C.gold,color:C.bg,border:"none",padding:"12px",
                  fontFamily:F.sans,fontWeight:700,fontSize:13,cursor:"pointer"}}>
                Get Started Free →
              </button>
              <button onClick={()=>{setMenuOpen(false);onAuth();}}
                style={{background:"none",border:"1px solid "+C.border,color:C.muted,padding:"11px",
                  fontFamily:F.sans,fontSize:13,cursor:"pointer"}}>
                Sign In
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* ── HERO ── */}
      <section style={{minHeight:"100vh",paddingTop:60,position:"relative",overflow:"hidden",
        display:"flex",alignItems:"center"}}>
        {/* Background glow */}
        <div style={{position:"absolute",inset:0,pointerEvents:"none",
          background:"radial-gradient(ellipse 80% 60% at 50% 0%,rgba(200,148,58,0.06) 0%,transparent 70%)"}}/>
        {/* Animated scanline */}
        <div style={{position:"absolute",left:0,right:0,height:1,
          background:"linear-gradient(transparent,rgba(200,148,58,.15),transparent)",
          animation:"scanline 8s linear infinite",pointerEvents:"none"}}/>
        {/* Grid texture */}
        <div style={{position:"absolute",inset:0,
          backgroundImage:"linear-gradient(rgba(200,148,58,.02) 1px,transparent 1px),linear-gradient(90deg,rgba(200,148,58,.02) 1px,transparent 1px)",
          backgroundSize:"40px 40px",pointerEvents:"none"}}/>

        <div style={{maxWidth:1100,margin:"0 auto",padding:"80px 5vw",width:"100%"}}>
          <div className="hero-grid" style={{...row(60,"space-between","center")}}>

            {/* Left: copy */}
            <div style={{flex:1,minWidth:0}}>
              <div className="dn-fadein" style={{...row(8),marginBottom:20}}>
                <div style={{width:6,height:6,background:C.green,borderRadius:"50%",
                  animation:"pulse 2s ease-in-out infinite"}}/>
                <span style={{fontFamily:F.mono,fontSize:10,color:C.green,letterSpacing:2,textTransform:"uppercase"}}>
                  Built for Nigerian Business
                </span>
              </div>

              <h1 className="hero-heading dn-fadein-d1"
                style={{fontFamily:F.serif,fontWeight:700,lineHeight:1.08,
                  fontSize:"clamp(2.6rem,5.5vw,4.4rem)",marginBottom:20,
                  letterSpacing:"-0.02em"}}>
                Your sales data.<br/>
                <span style={{color:C.gold,position:"relative"}}>
                  Finally understood.
                  <span style={{position:"absolute",bottom:-4,left:0,right:0,height:2,
                    background:"linear-gradient(to right,"+C.gold+",transparent)"}}/>
                </span>
              </h1>

              <p className="dn-fadein-d2"
                style={{fontSize:"clamp(14px,1.6vw,17px)",color:C.muted,lineHeight:1.8,
                  maxWidth:480,marginBottom:32}}>
                DataNaija turns your raw Excel or CSV sales file into a full business intelligence report — in minutes, in your language, without a data analyst.
              </p>

              {/* Social proof micro-line */}
              <div className="dn-fadein-d2" style={{...row(8),marginBottom:32,flexWrap:"wrap",gap:8}}>
                <div style={{...row(6),background:C.surface,border:"1px solid "+C.border,
                  padding:"5px 10px"}}>
                  <span style={{fontSize:12}}>🇳🇬</span>
                  <span style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:.5}}>Made for Nigerian businesses</span>
                </div>
                <div style={{...row(6),background:C.surface,border:"1px solid "+C.border,
                  padding:"5px 10px"}}>
                  <span style={{fontSize:12}}>⚡</span>
                  <span style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:.5}}>Report in under 60 seconds</span>
                </div>
              </div>

              <div className="hero-ctas dn-fadein-d3" style={{...row(12),flexWrap:"wrap",gap:12}}>
                <button className="cta-btn" onClick={onAuth}
                  style={{background:C.gold,color:C.bg,border:"none",padding:"14px 32px",
                    fontFamily:F.sans,fontWeight:700,fontSize:14,cursor:"pointer",
                    letterSpacing:.3,transition:"all .2s",boxShadow:"0 0 0 rgba(200,148,58,0)"}}>
                  Start Free — No Credit Card →
                </button>
                <button className="ghost-btn" onClick={onDemo}
                  style={{background:"none",border:"1px solid "+C.border,color:C.muted,
                    padding:"14px 24px",fontFamily:F.sans,fontSize:13,fontWeight:600,
                    cursor:"pointer",transition:"all .15s",letterSpacing:.3}}>
                  Try Sample Data
                </button>
              </div>

              <div className="dn-fadein-d4"
                style={{fontFamily:F.mono,fontSize:10,color:C.muted2,
                  letterSpacing:.5,marginTop:14}}>
                Free plan includes 10 analyses · No setup · Works with your existing Excel
              </div>
            </div>

            {/* Right: floating report card mockup */}
            <div className="hero-visual" style={{width:340,flexShrink:0,position:"relative",height:380}}>
              {/* Main card */}
              <div style={{position:"absolute",top:0,left:20,right:0,
                background:C.surface,border:"1px solid "+C.border,
                borderLeft:"3px solid "+C.gold,padding:"20px 20px 16px",
                animation:"floatA 6s ease-in-out infinite",boxShadow:"0 24px 48px rgba(0,0,0,.4)"}}>
                <div style={{...row(8),marginBottom:12}}>
                  <div style={{width:24,height:24,background:C.goldDim,border:"1px solid "+C.gold,
                    display:"flex",alignItems:"center",justifyContent:"center",fontSize:11}}>🤖</div>
                  <div>
                    <div style={{fontFamily:F.mono,fontSize:9,color:C.gold,letterSpacing:1}}>AI ANALYST MEMO</div>
                    <div style={{fontSize:10,color:C.muted2}}>january_sales.xlsx</div>
                  </div>
                </div>
                {["₦18,450,000 total revenue","Indomie: restock by Monday","Kano route — top customer","Cut Peak Milk order by 30%"].map((l,i)=>(
                  <div key={i} style={{...row(6),padding:"4px 0",borderBottom:"1px solid "+C.border,
                    fontSize:11,color:i===0?C.gold:C.muted}}>
                    <span style={{color:i===0?C.green:C.muted2,flexShrink:0}}>{i===0?"₦":"→"}</span>
                    <span>{l}</span>
                  </div>
                ))}
                <div style={{marginTop:10,...row(6)}}>
                  <div style={{height:3,flex:1,background:C.muted2}}>
                    <div style={{height:3,width:"87%",background:C.green}}/>
                  </div>
                  <span style={{fontFamily:F.mono,fontSize:9,color:C.green}}>87/100</span>
                </div>
                <div style={{fontFamily:F.mono,fontSize:8,color:C.muted2,marginTop:3}}>Data Quality Score</div>
              </div>

              {/* Language badge floating */}
              <div style={{position:"absolute",bottom:60,left:0,
                background:C.surface2,border:"1px solid "+C.border,padding:"8px 12px",
                animation:"floatB 5s ease-in-out infinite",boxShadow:"0 8px 24px rgba(0,0,0,.3)"}}>
                <div style={{fontFamily:F.mono,fontSize:9,color:C.muted,letterSpacing:1,marginBottom:5}}>LANGUAGE</div>
                <div style={{...row(4),flexWrap:"wrap",gap:4}}>
                  {["EN","PD","YO","IG","HA"].map((l,i)=>(
                    <div key={l} style={{fontFamily:F.mono,fontSize:9,padding:"2px 6px",
                      background:i===0?C.goldDim:"transparent",
                      border:"1px solid "+(i===0?C.gold:C.border),
                      color:i===0?C.gold:C.muted2}}>{l}</div>
                  ))}
                </div>
              </div>

              {/* Cleaning badge */}
              <div style={{position:"absolute",bottom:10,right:10,
                background:C.surface2,border:"1px solid "+C.green,padding:"6px 10px",
                animation:"floatA 7s 1s ease-in-out infinite"}}>
                <div style={{...row(5)}}>
                  <span style={{fontSize:10}}>🧹</span>
                  <span style={{fontFamily:F.mono,fontSize:9,color:C.green,letterSpacing:.5}}>3 issues fixed</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── TICKER STRIP ── */}
      <div className="ticker-section"
        style={{borderTop:"1px solid "+C.border,borderBottom:"1px solid "+C.border,
          background:C.surface,overflow:"hidden",padding:"11px 0",whiteSpace:"nowrap"}}>
        <div style={{display:"inline-block",animation:"ticker 30s linear infinite"}}>
          {[...Array(2)].map((_,rep)=>(
            <span key={rep}>
              {["AI Analyst Reports","5 Nigerian Languages","Auto Data Cleaning","Demand Forecasting",
                "WhatsApp Delivery","Restock Alerts","Customer Ranking","₦Revenue Tracking",
                "Outlier Detection","No Data Skills Required"].map(t=>(
                <span key={t} style={{fontFamily:F.mono,fontSize:11,color:C.muted,
                  letterSpacing:1.5,textTransform:"uppercase",padding:"0 28px"}}>
                  {t}<span style={{color:C.gold,marginLeft:28}}>·</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ── STATS STRIP ── */}
      <section style={{borderBottom:"1px solid "+C.border}}>
        <div style={{maxWidth:1100,margin:"0 auto",padding:"0 5vw"}}>
          <div className="stats-strip"
            style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)"}}>
            {[
              {n:"< 60s",l:"From upload to full report"},
              {n:"5",l:"Nigerian languages supported"},
              {n:"4-pass",l:"Automatic data cleaning"},
              {n:"₦0",l:"To start — free plan, no card"},
            ].map((s,i)=>(
              <div key={i} style={{padding:"28px 20px",
                borderRight:i<3?"1px solid "+C.border:"none",
                borderBottom:"none",textAlign:"center"}}>
                <div style={{fontFamily:F.serif,fontWeight:700,
                  fontSize:"clamp(1.6rem,2.5vw,2.2rem)",color:C.gold,marginBottom:6}}>{s.n}</div>
                <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,
                  letterSpacing:1,lineHeight:1.5,textTransform:"uppercase"}}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── WHO IT'S FOR ── */}
      <section id="for" className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border}}>
        <div style={{maxWidth:1100,margin:"0 auto"}}>
          <div style={{marginBottom:48}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>Who It's For</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.8rem)",maxWidth:560,lineHeight:1.2,marginBottom:14}}>
              Built for Nigerian traders who are tired of guessing.
            </h2>
            <p style={{color:C.muted,fontSize:14,maxWidth:500,lineHeight:1.8}}>
              If your business makes between ₦2M and ₦100M a month and you're still running on WhatsApp voice notes and gut feeling — this is for you.
            </p>
          </div>

          <div className="aud-grid"
            style={{display:"grid",gap:1,background:C.border}}>
            {audiences.map(a=>(
              <div key={a.title} className="aud-card"
                style={{background:C.surface,padding:"24px 20px",
                  border:"1px solid transparent",transition:"all .2s",cursor:"default"}}>
                <div className="aud-icon"
                  style={{fontSize:28,marginBottom:14,display:"inline-block",transition:"transform .2s"}}>
                  {a.icon}
                </div>
                <div style={{fontFamily:F.mono,fontSize:9,color:C.gold,letterSpacing:2,
                  textTransform:"uppercase",marginBottom:8}}>{a.stat}</div>
                <div style={{fontWeight:700,fontSize:14,marginBottom:8}}>{a.title}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.7}}>{a.sub}</div>
              </div>
            ))}
          </div>

          <div style={{marginTop:28,...row(12,"flex-start",undefined,true)}}>
            <button className="cta-btn" onClick={onAuth}
              style={{background:C.gold,color:C.bg,border:"none",padding:"12px 28px",
                fontFamily:F.sans,fontWeight:700,fontSize:13,cursor:"pointer",
                transition:"all .2s",letterSpacing:.3,boxShadow:"none"}}>
              Yes, this is for me →
            </button>
            <span style={{fontFamily:F.mono,fontSize:10,color:C.muted2,
              letterSpacing:.5,alignSelf:"center"}}>Free to start. No setup.</span>
          </div>
        </div>
      </section>

      {/* ── FEATURES GRID ── */}
      <section id="features" className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border}}>
        <div style={{maxWidth:1100,margin:"0 auto"}}>
          <div style={{marginBottom:48}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>What You Get</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.8rem)",lineHeight:1.2,marginBottom:14}}>
              Every tool your business needs.<br/>
              <span style={{color:C.gold}}>None that it doesn't.</span>
            </h2>
          </div>

          <div className="feats-grid"
            style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:1,background:C.border}}>
            {features.map(f=>(
              <div key={f.label} className="feat-card"
                style={{background:C.surface,padding:"22px 20px",
                  border:"1px solid transparent",transition:"all .2s",cursor:"default",
                  borderTop:"2px solid "+f.accent}}>
                <div style={{fontSize:22,marginBottom:10}}>{f.icon}</div>
                <div style={{fontWeight:700,fontSize:13,marginBottom:6}}>{f.label}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.7}}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border,
          background:"radial-gradient(ellipse 60% 50% at 50% 50%,rgba(200,148,58,0.04) 0%,transparent 70%)"}}>
        <div style={{maxWidth:860,margin:"0 auto"}}>
          <div style={{textAlign:"center",marginBottom:52}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>How It Works</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.6rem)",lineHeight:1.2}}>
              Three steps. Under a minute.
            </h2>
          </div>

          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:1,background:C.border}}>
            {[
              {n:"01",icon:"📂",title:"Upload or Enter",desc:"Drop your Excel/CSV or type in your sales data using our guided sheet builder. No formatting required."},
              {n:"02",icon:"🧠",title:"AI Cleans & Analyses",desc:"DataNaija removes duplicates, fixes errors, detects outliers, then writes your full analyst memo."},
              {n:"03",icon:"📲",title:"Get Your Report",desc:"Read it, ask follow-up questions in chat, share it on WhatsApp, or switch to any of 5 languages."},
            ].map(s=>(
              <div key={s.n} style={{background:C.surface,padding:"28px 22px",position:"relative"}}>
                <div style={{fontFamily:F.serif,fontWeight:700,fontSize:42,
                  color:C.muted2,lineHeight:1,marginBottom:16}}>{s.n}</div>
                <div style={{fontSize:24,marginBottom:12}}>{s.icon}</div>
                <div style={{fontWeight:700,fontSize:14,marginBottom:8}}>{s.title}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.7}}>{s.desc}</div>
                <div style={{position:"absolute",top:0,left:0,width:2,height:"100%",
                  background:"linear-gradient("+C.gold+",transparent)"}}/>
              </div>
            ))}
          </div>

          <div style={{textAlign:"center",marginTop:40}}>
            <button className="cta-btn" onClick={onDemo}
              style={{background:"none",border:"1px solid "+C.gold,color:C.gold,
                padding:"12px 32px",fontFamily:F.sans,fontWeight:600,fontSize:13,
                cursor:"pointer",transition:"all .2s",letterSpacing:.3}}>
              See It Live With Sample Data →
            </button>
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border}}>
        <div style={{maxWidth:1100,margin:"0 auto"}}>
          <div style={{marginBottom:44}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>From The Streets</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.6rem)",lineHeight:1.2}}>
              Real traders. Real results.
            </h2>
          </div>
          <div className="test-grid" style={{display:"grid",gap:1,background:C.border}}>
            {testimonials.map(t=>(
              <div key={t.name} className="test-card"
                style={{background:C.surface,padding:"24px 22px",
                  border:"1px solid transparent",transition:"border-color .2s"}}>
                <div style={{fontSize:20,color:C.gold,marginBottom:12,fontFamily:F.serif}}>"</div>
                <p style={{fontSize:13,color:C.muted,lineHeight:1.8,marginBottom:18,
                  fontStyle:"italic"}}>{t.text}</p>
                <div style={{borderTop:"1px solid "+C.border,paddingTop:14,...row(10)}}>
                  <div style={{width:34,height:34,background:C.goldDim,border:"1px solid "+C.gold,
                    display:"flex",alignItems:"center",justifyContent:"center",
                    fontFamily:F.mono,fontSize:11,color:C.gold,flexShrink:0}}>{t.avatar}</div>
                  <div>
                    <div style={{fontWeight:600,fontSize:12}}>{t.name}</div>
                    <div style={{fontFamily:F.mono,fontSize:9,color:C.muted,
                      letterSpacing:.5,marginTop:2}}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section id="pricing" className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border,
          background:C.surface}}>
        <div style={{maxWidth:860,margin:"0 auto"}}>
          <div style={{textAlign:"center",marginBottom:48}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>Pricing</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.6rem)",lineHeight:1.2,marginBottom:12}}>
              Start free. Scale when you're ready.
            </h2>
            <p style={{color:C.muted,fontSize:14}}>No contracts. Cancel anytime.</p>
          </div>

          <div className="pricing-grid"
            style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:1,background:C.border}}>
            {[
              {name:"Guest",price:"Free",sub:"3 analyses",color:C.muted,
               feats:["3 AI analyses total","English language only","File upload or manual entry","Basic product ranking"]},
              {name:"Free Account",price:"₦0",sub:"10 analyses/mo",color:C.green,featured:false,
               feats:["10 full AI analyses","All 5 languages","Data quality report","Customer ranking","Report history"]},
              {name:"Growth",price:"₦9,900",sub:"per month",color:C.gold,featured:true,
               feats:["Unlimited analyses","WhatsApp delivery","Forecasting + AI Chat","Restock alerts","Priority support","5 users"]},
            ].map(p=>(
              <div key={p.name} style={{background:p.featured?C.surface2:C.bg,
                padding:"28px 22px",position:"relative",
                borderTop:"2px solid "+p.color}}>
                {p.featured&&(
                  <div style={{position:"absolute",top:-1,right:16,
                    background:C.gold,color:C.bg,fontFamily:F.mono,fontSize:9,
                    padding:"3px 8px",letterSpacing:1}}>POPULAR</div>
                )}
                <div style={{fontFamily:F.mono,fontSize:10,color:p.color,
                  letterSpacing:2,textTransform:"uppercase",marginBottom:10}}>{p.name}</div>
                <div style={{fontFamily:F.serif,fontWeight:700,fontSize:28,
                  color:p.featured?C.gold:C.white,marginBottom:2}}>{p.price}</div>
                <div style={{fontFamily:F.mono,fontSize:10,color:C.muted2,
                  marginBottom:20}}>{p.sub}</div>
                {p.feats.map(f=>(
                  <div key={f} style={{...row(8),fontSize:12,color:C.muted,
                    padding:"4px 0",borderBottom:"1px solid "+C.border}}>
                    <span style={{color:p.color,flexShrink:0}}>✓</span><span>{f}</span>
                  </div>
                ))}
                <button className="cta-btn" onClick={onAuth}
                  style={{width:"100%",marginTop:20,
                    background:p.featured?C.gold:"transparent",
                    color:p.featured?C.bg:C.muted,
                    border:"1px solid "+(p.featured?C.gold:C.border),
                    padding:"11px",fontFamily:F.sans,fontWeight:700,
                    fontSize:12,cursor:"pointer",transition:"all .2s",letterSpacing:.3}}>
                  {p.featured?"Get Started →":"Start Free →"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="section-pad"
        style={{padding:"88px 5vw",borderBottom:"1px solid "+C.border}}>
        <div style={{maxWidth:720,margin:"0 auto"}}>
          <div style={{marginBottom:44}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
              textTransform:"uppercase",marginBottom:12}}>FAQ</div>
            <h2 style={{fontFamily:F.serif,fontWeight:700,
              fontSize:"clamp(1.8rem,3.5vw,2.6rem)",lineHeight:1.2}}>
              Questions you probably have.
            </h2>
          </div>
          <div>
            {faqs.map((f,i)=>(
              <div key={i} className="faq-item"
                style={{cursor:"pointer"}}
                onClick={()=>setActiveQ(activeQ===i?null:i)}>
                <div style={{...row(0,"space-between"),padding:"18px 12px"}}>
                  <div style={{fontWeight:600,fontSize:14,paddingRight:16,
                    color:activeQ===i?C.gold:C.white,transition:"color .15s"}}>{f.q}</div>
                  <div style={{color:activeQ===i?C.gold:C.muted,fontFamily:F.mono,
                    fontSize:16,flexShrink:0,transition:"transform .2s",
                    transform:activeQ===i?"rotate(45deg)":"none"}}>+</div>
                </div>
                {activeQ===i&&(
                  <div style={{padding:"0 12px 18px",fontSize:13,color:C.muted,
                    lineHeight:1.8,animation:"fadeIn .2s ease"}}>{f.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="section-pad"
        style={{padding:"100px 5vw",background:C.surface,
          borderBottom:"1px solid "+C.border,position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,
          background:"radial-gradient(ellipse 60% 80% at 50% 50%,rgba(200,148,58,0.06) 0%,transparent 65%)",
          pointerEvents:"none"}}/>
        <div style={{maxWidth:600,margin:"0 auto",textAlign:"center",position:"relative",zIndex:1}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:3,
            textTransform:"uppercase",marginBottom:16}}>Ready to start?</div>
          <h2 style={{fontFamily:F.serif,fontWeight:700,
            fontSize:"clamp(2rem,4vw,3.2rem)",lineHeight:1.1,marginBottom:16}}>
            Your data is already telling a story.<br/>
            <span style={{color:C.gold}}>Time to listen.</span>
          </h2>
          <p style={{color:C.muted,fontSize:14,lineHeight:1.8,marginBottom:36}}>
            Upload your first file or enter your sales manually. Your first AI analyst report is ready in under 60 seconds — completely free.
          </p>
          <div style={{...col(12),alignItems:"center"}}>
            <button className="cta-btn" onClick={onAuth}
              style={{background:C.gold,color:C.bg,border:"none",padding:"16px 48px",
                fontFamily:F.sans,fontWeight:700,fontSize:15,cursor:"pointer",
                transition:"all .2s",letterSpacing:.3,
                boxShadow:"0 0 0 rgba(200,148,58,0)"}}>
              Create Free Account →
            </button>
            <button className="ghost-btn" onClick={onDemo}
              style={{background:"none",border:"1px solid "+C.border,color:C.muted,
                padding:"13px 32px",fontFamily:F.sans,fontSize:13,fontWeight:600,
                cursor:"pointer",transition:"all .15s",letterSpacing:.3}}>
              Try Sample Data First
            </button>
          </div>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted2,
            letterSpacing:.5,marginTop:16}}>
            No credit card · No setup · Cancel anytime
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{padding:"32px 5vw",borderTop:"1px solid "+C.border}}>
        <div style={{maxWidth:1100,margin:"0 auto",
          ...row(0,"space-between","center",true),gap:12}}>
          <div style={{fontFamily:F.serif,fontWeight:700,fontSize:16,color:C.gold}}>
            DataNaija<sup style={{fontSize:9,fontFamily:F.mono,color:C.muted,marginLeft:2}}>AI</sup>
          </div>
          <div style={{fontFamily:F.mono,fontSize:9,color:C.muted2,letterSpacing:1,textAlign:"center"}}>
            © 2025 DATANAIJA · BUILT FOR NIGERIA · ALL RIGHTS RESERVED
          </div>
          <button onClick={onAuth}
            style={{background:"none",border:"none",color:C.muted,fontSize:12,
              cursor:"pointer",fontFamily:F.sans,textDecoration:"underline",
              textUnderlineOffset:3}}>
            Sign In →
          </button>
        </div>
      </footer>

    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   INTRO
══════════════════════════════════════════════════════════ */
function Intro({onEnter}){
  const [phase,setPhase]=useState(0);
  useEffect(()=>{
    const t1=setTimeout(()=>setPhase(1),400);
    const t2=setTimeout(()=>setPhase(2),1800);
    const t3=setTimeout(()=>setPhase(3),3200);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);};
  },[]);
  const [exiting,setExiting]=useState(false);
  const exit=()=>{if(exiting)return;setExiting(true);setTimeout(onEnter,500);};

  return(
    <div onClick={phase>=3?exit:undefined}
      style={{position:"fixed",inset:0,background:C.bg,zIndex:9999,
        display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",
        cursor:phase>=3?"pointer":"default",opacity:exiting?0:1,transition:"opacity .5s",overflow:"hidden"}}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
        @keyframes scanline{0%{top:-2px}100%{top:100%}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
        @keyframes floatY{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
      `}</style>

      {/* glow */}
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at 50% 50%,rgba(200,148,58,0.07) 0%,transparent 65%)",
        opacity:phase>=2?1:0,transition:"opacity 2s"}}/>
      {/* scanline */}
      <div style={{position:"absolute",left:0,right:0,height:2,
        background:"linear-gradient(transparent,"+C.gold+",transparent)",
        animation:"scanline 5s linear infinite",opacity:.04}}/>

      <div style={{textAlign:"center",zIndex:2,padding:"0 24px"}}>
        {/* Logo mark */}
        <div style={{width:60,height:60,margin:"0 auto 24px",border:"1px solid "+C.goldDim,
          display:"flex",alignItems:"center",justifyContent:"center",position:"relative",
          background:"radial-gradient(circle,"+C.goldDim+" 0%,transparent 70%)",
          opacity:phase>=1?1:0,transform:phase>=1?"scale(1)":"scale(.5)",
          transition:"opacity 1s, transform 1.2s"}}>
          <span style={{fontFamily:F.serif,fontWeight:700,fontSize:20,color:C.gold}}>DN</span>
          <div style={{position:"absolute",inset:-8,border:"1px solid "+C.goldDim,
            animation:phase>=2?"pulse 3s ease-in-out infinite":""}}/>
        </div>

        {/* Brand */}
        <div style={{fontFamily:F.serif,fontWeight:700,
          fontSize:"clamp(2.8rem,8vw,5.2rem)",lineHeight:1,
          opacity:phase>=1?1:0,transform:phase>=1?"translateY(0)":"translateY(20px)",
          transition:"opacity 1.2s .3s, transform 1.2s .3s",marginBottom:10}}>
          Data<span style={{color:C.gold}}>Naija</span>
          <sup style={{fontSize:"0.16em",fontFamily:F.mono,color:C.muted,letterSpacing:2,verticalAlign:"super",marginLeft:6}}>AI</sup>
        </div>

        {/* Tagline */}
        <div style={{fontFamily:F.mono,fontSize:"clamp(10px,2vw,12px)",color:C.muted,
          letterSpacing:4,textTransform:"uppercase",marginBottom:48,
          opacity:phase>=2?1:0,transition:"opacity 1.4s"}}>
          Your Business. Understood.
        </div>

        {/* Stats */}
        <div style={{...row(0,"center","center",true),gap:"clamp(24px,5vw,56px)",marginBottom:52,
          opacity:phase>=2?1:0,transition:"opacity 1.4s .3s"}}>
          {[["₦","Revenue tracked"],["AI","Analyst reports"],["5×","Languages"]].map(([n,l])=>(
            <div key={l} style={{textAlign:"center"}}>
              <div style={{fontFamily:F.serif,fontWeight:700,fontSize:"clamp(1.4rem,3vw,2rem)",color:C.gold}}>{n}</div>
              <div style={{fontFamily:F.mono,fontSize:9,color:C.muted2,letterSpacing:1.5,textTransform:"uppercase",marginTop:4}}>{l}</div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div style={{opacity:phase>=3?1:0,transition:"opacity .8s",...col(10),alignItems:"center"}}>
          <button onClick={exit}
            style={{background:C.gold,color:C.bg,border:"none",padding:"14px 44px",
              fontFamily:F.sans,fontWeight:700,fontSize:14,letterSpacing:.5,cursor:"pointer",
              boxShadow:"0 0 32px "+C.goldDim,transition:"all .2s"}}
            onMouseOver={e=>{e.currentTarget.style.background=C.goldL;e.currentTarget.style.transform="translateY(-2px)";}}
            onMouseOut={e=>{e.currentTarget.style.background=C.gold;e.currentTarget.style.transform="translateY(0)";}}>
            Enter Platform →
          </button>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted2,letterSpacing:1}}>or click anywhere</div>
        </div>
      </div>

      {/* Bottom bar */}
      <div style={{position:"absolute",bottom:24,left:0,right:0,
        ...row(0,"space-between","center"),padding:"0 5vw",
        opacity:phase>=3?1:0,transition:"opacity 1s .4s"}}>
        <span style={{fontFamily:F.mono,fontSize:9,color:C.muted2,letterSpacing:1}}>BUILT FOR NIGERIA</span>
        <button onClick={exit} style={{background:"none",border:"none",fontFamily:F.mono,fontSize:9,color:C.muted2,cursor:"pointer",letterSpacing:1}}>SKIP →</button>
        <span style={{fontFamily:F.mono,fontSize:9,color:C.muted2,letterSpacing:1}}>v5.0</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   AUTH
══════════════════════════════════════════════════════════ */
function Auth({onAuth}){
  const [mode,setMode]=useState("login");
  const [name,setName]=useState("");const [email,setEmail]=useState("");
  const [pass,setPass]=useState("");const [pass2,setPass2]=useState("");
  const [errors,setErrors]=useState({});const [loading,setLoading]=useState(false);

  const validate=()=>{
    const e={};
    if(mode==="signup"&&!name.trim())e.name="Name is required";
    if(!email.includes("@"))e.email="Enter a valid email";
    if(pass.length<6)e.pass="Password must be at least 6 characters";
    if(mode==="signup"&&pass!==pass2)e.pass2="Passwords do not match";
    setErrors(e);return Object.keys(e).length===0;
  };

  const submit=async()=>{
    if(!validate())return;
    setLoading(true);
    if(mode==="signup"){
      const exists=await DB.getUser(email.toLowerCase());
      if(exists){setErrors({email:"Account already exists. Sign in instead."});setLoading(false);return;}
      const u={name:name.trim(),email:email.toLowerCase(),password:pass,plan:"free",isGuest:false,joined:new Date().toLocaleDateString("en-NG")};
      await DB.saveUser(u);await DB.saveSession(u);onAuth(u);
    }else{
      const u=await DB.getUser(email.toLowerCase());
      if(!u||u.password!==pass){setErrors({pass:"Incorrect email or password"});setLoading(false);return;}
      await DB.saveSession(u);onAuth(u);
    }
    setLoading(false);
  };

  const demoLogin=async()=>{
    const u={name:"Guest User",email:"demo@datanaija.ng",plan:"free",isGuest:true};
    await DB.saveSession(u);onAuth(u);
  };

  return(
    <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",
      justifyContent:"center",padding:24,fontFamily:F.sans,color:C.white}}>
      <div style={{position:"fixed",inset:0,pointerEvents:"none",
        background:"radial-gradient(ellipse at 50% 0%,"+C.goldDim+" 0%,transparent 55%)"}}/>
      <div style={{width:"100%",maxWidth:400,position:"relative",zIndex:1}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{fontFamily:F.serif,fontWeight:700,fontSize:28,color:C.gold}}>
            DataNaija<sup style={{fontSize:11,fontFamily:F.mono,color:C.muted}}>AI</sup>
          </div>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:2,marginTop:5,textTransform:"uppercase"}}>
            {mode==="login"?"Welcome back":"Create your account"}
          </div>
        </div>

        <div style={{background:C.surface,border:"1px solid "+C.border,padding:"28px 28px 24px"}}>
          <div style={{...row(0,"flex-start"),marginBottom:24,borderBottom:"1px solid "+C.border,paddingBottom:16}}>
            {[["login","Sign In"],["signup","Create Account"]].map(([m,l])=>(
              <button key={m} onClick={()=>{setMode(m);setErrors({});}}
                style={{background:"none",border:"none",borderBottom:"2px solid "+(mode===m?C.gold:"transparent"),
                  marginBottom:-1,padding:"6px 16px",color:mode===m?C.gold:C.muted,
                  cursor:"pointer",fontSize:13,fontFamily:F.sans,transition:"all .15s"}}>
                {l}
              </button>
            ))}
          </div>

          {mode==="signup"&&<Field label="Full Name" required value={name} onChange={setName} placeholder="e.g. Chioma Okafor" error={errors.name}/>}
          <Field label="Email" type="email" required value={email} onChange={setEmail} placeholder="you@company.com" error={errors.email}/>
          <Field label="Password" type="password" required value={pass} onChange={setPass} placeholder="Min. 6 characters" error={errors.pass}
            hint={mode==="signup"?"Choose a strong password":undefined}/>
          {mode==="signup"&&<Field label="Confirm Password" type="password" required value={pass2} onChange={setPass2} placeholder="Repeat password" error={errors.pass2}/>}

          <Btn full onClick={submit} disabled={loading} sx={{marginTop:4,fontSize:14,padding:"12px 0"}}>
            {loading?"Please wait...":(mode==="login"?"Sign In →":"Create Account →")}
          </Btn>
        </div>

        <div style={{textAlign:"center",marginTop:14}}>
          <button onClick={demoLogin}
            style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer",
              fontFamily:F.sans,textDecoration:"underline",textUnderlineOffset:3}}>
            Continue as guest (3 free analyses)
          </button>
        </div>
        <div style={{textAlign:"center",marginTop:8,fontFamily:F.mono,fontSize:10,color:C.muted2,letterSpacing:1}}>
          YOUR DATA IS PRIVATE AND SECURE
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PAYSTACK MODAL
══════════════════════════════════════════════════════════ */
function PaystackModal({user,onClose,onSuccess}){
  const [sel,setSel]=useState("growth");
  const [step,setStep]=useState("plans");
  const [cardNum,setCardNum]=useState("");const [expiry,setExpiry]=useState("");
  const [cvv,setCvv]=useState("");const [cardName,setCardName]=useState("");
  const [errors,setErrors]=useState({});

  const plan=PLANS.find(p=>p.id===sel);
  const fmtCard=v=>v.replace(/\D/g,"").slice(0,16).replace(/(.{4})/g,"$1 ").trim();
  const fmtExp=v=>{const d=v.replace(/\D/g,"").slice(0,4);return d.length>2?d.slice(0,2)+"/"+d.slice(2):d;};

  const validateCard=()=>{
    const e={};
    if(cardNum.replace(/\s/g,"").length<16)e.cardNum="Enter valid 16-digit card number";
    if(expiry.length<5)e.expiry="Enter valid expiry MM/YY";
    if(cvv.length<3)e.cvv="Enter valid CVV";
    if(!cardName.trim())e.cardName="Enter cardholder name";
    setErrors(e);return Object.keys(e).length===0;
  };

  const pay=async()=>{
    if(!validateCard())return;
    setStep("processing");
    await new Promise(r=>setTimeout(r,2200));
    const updated={...user,plan:sel,isGuest:false};
    await DB.saveUser(updated);await DB.saveSession(updated);
    setStep("done");
    setTimeout(()=>onSuccess(updated),1400);
  };

  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.86)",zIndex:800,
      display:"flex",alignItems:"center",justifyContent:"center",padding:20,fontFamily:F.sans}}
      onClick={e=>{if(e.target===e.currentTarget&&step!=="processing")onClose();}}>
      <div style={{background:C.surface,border:"1px solid "+C.border,width:"100%",maxWidth:460,maxHeight:"90vh",overflowY:"auto"}}>
        <div style={{...row(0,"space-between"),padding:"16px 20px",borderBottom:"1px solid "+C.border}}>
          <div style={{fontFamily:F.serif,fontWeight:700,fontSize:16,color:C.white}}>
            {step==="plans"?"Choose Your Plan":step==="checkout"?"Secure Checkout":step==="processing"?"Processing...":"Payment Complete"}
          </div>
          {step!=="processing"&&step!=="done"&&
            <button onClick={onClose} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:18,lineHeight:1}}>✕</button>}
        </div>

        <div style={{padding:20}}>
          {step==="plans"&&(
            <div style={{...col(0)}}>
              <p style={{fontSize:13,color:C.muted,marginBottom:16,lineHeight:1.6}}>Upgrade to unlock the full power of DataNaija for your business.</p>
              <div style={{...col(8),marginBottom:20}}>
                {PLANS.filter(p=>p.id!=="enterprise").map(p=>(
                  <div key={p.id} onClick={()=>setSel(p.id)}
                    style={{padding:"14px 16px",border:"1px solid "+(sel===p.id?p.color:C.border),
                      background:sel===p.id?p.color+"0d":C.surface2,cursor:"pointer",transition:"all .15s",
                      ...row(0,"space-between")}}>
                    <div style={{...row(10)}}>
                      <div style={{width:16,height:16,borderRadius:"50%",border:"2px solid "+p.color,
                        background:sel===p.id?p.color:"transparent",flexShrink:0}}/>
                      <div>
                        <div style={{fontWeight:600,fontSize:13,color:p.featured?C.gold:C.white}}>{p.name}</div>
                        <div style={{fontSize:11,color:C.muted,marginTop:2}}>{p.features.slice(0,3).join(" · ")}</div>
                      </div>
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <div style={{fontFamily:F.serif,fontWeight:700,fontSize:18,color:p.color}}>₦{p.price.toLocaleString()}</div>
                      <div style={{fontSize:10,color:C.muted2}}>/ month</div>
                    </div>
                  </div>
                ))}
              </div>
              <Btn full onClick={()=>setStep("checkout")} sx={{fontSize:14,padding:"12px 0"}}>Continue to Payment →</Btn>
            </div>
          )}

          {step==="checkout"&&(
            <div style={{...col(0)}}>
              <div style={{...row(0,"space-between"),background:C.surface2,padding:"12px 14px",
                border:"1px solid "+C.border,marginBottom:18}}>
                <div>
                  <div style={{fontSize:11,color:C.muted}}>Selected Plan</div>
                  <div style={{fontWeight:600,fontSize:14,color:C.gold,marginTop:2}}>{plan.name}</div>
                </div>
                <div style={{fontFamily:F.serif,fontWeight:700,fontSize:20,color:C.gold}}>
                  ₦{plan.price.toLocaleString()}<span style={{fontSize:11,color:C.muted}}>/mo</span>
                </div>
              </div>
              <div style={{...row(6,"center"),marginBottom:16}}>
                <div style={{width:18,height:18,background:"#00c3f7",borderRadius:"50%",
                  display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:"#fff"}}>P</div>
                <span style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1}}>SECURED BY PAYSTACK</span>
                <span style={{fontSize:11,color:C.green}}>🔒 SSL</span>
              </div>

              <div style={{marginBottom:12}}>
                <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:5}}>CARD NUMBER</div>
                <input value={cardNum} onChange={e=>setCardNum(fmtCard(e.target.value))} placeholder="0000 0000 0000 0000"
                  style={{width:"100%",background:C.surface3,border:"1px solid "+(errors.cardNum?C.red:C.border),
                    color:C.white,padding:"10px 12px",fontSize:14,fontFamily:F.mono,outline:"none",boxSizing:"border-box",letterSpacing:2}}/>
                {errors.cardNum&&<div style={{color:C.red,fontSize:11,marginTop:3}}>⚠ {errors.cardNum}</div>}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
                <div>
                  <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:5}}>EXPIRY (MM/YY)</div>
                  <input value={expiry} onChange={e=>setExpiry(fmtExp(e.target.value))} placeholder="MM/YY"
                    style={{width:"100%",background:C.surface3,border:"1px solid "+(errors.expiry?C.red:C.border),
                      color:C.white,padding:"10px 12px",fontSize:14,fontFamily:F.mono,outline:"none",boxSizing:"border-box"}}/>
                  {errors.expiry&&<div style={{color:C.red,fontSize:11,marginTop:3}}>⚠ {errors.expiry}</div>}
                </div>
                <div>
                  <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:5}}>CVV</div>
                  <input value={cvv} type="password" onChange={e=>setCvv(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="•••"
                    style={{width:"100%",background:C.surface3,border:"1px solid "+(errors.cvv?C.red:C.border),
                      color:C.white,padding:"10px 12px",fontSize:14,fontFamily:F.mono,outline:"none",boxSizing:"border-box"}}/>
                  {errors.cvv&&<div style={{color:C.red,fontSize:11,marginTop:3}}>⚠ {errors.cvv}</div>}
                </div>
              </div>
              <div style={{marginBottom:20}}>
                <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:5}}>CARDHOLDER NAME</div>
                <input value={cardName} onChange={e=>setCardName(e.target.value)} placeholder="As printed on card"
                  style={{width:"100%",background:C.surface3,border:"1px solid "+(errors.cardName?C.red:C.border),
                    color:C.white,padding:"10px 12px",fontSize:13,fontFamily:F.sans,outline:"none",boxSizing:"border-box"}}/>
                {errors.cardName&&<div style={{color:C.red,fontSize:11,marginTop:3}}>⚠ {errors.cardName}</div>}
              </div>
              <Btn full v="green" onClick={pay} sx={{fontSize:14,padding:"13px 0"}}>🔒 Pay ₦{plan.price.toLocaleString()} Now</Btn>
              <button onClick={()=>setStep("plans")}
                style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer",
                  fontFamily:F.sans,width:"100%",textAlign:"center",marginTop:12,padding:"6px"}}>
                ← Change plan
              </button>
            </div>
          )}

          {step==="processing"&&(
            <div style={{textAlign:"center",padding:"40px 0"}}>
              <div style={{width:44,height:44,border:"2px solid "+C.border,borderTopColor:C.gold,
                borderRadius:"50%",animation:"spin .8s linear infinite",margin:"0 auto 20px"}}/>
              <div style={{fontFamily:F.serif,fontWeight:700,fontSize:16,color:C.white,marginBottom:6}}>Processing payment...</div>
              <div style={{color:C.muted,fontSize:12}}>Please do not close this window</div>
            </div>
          )}

          {step==="done"&&(
            <div style={{textAlign:"center",padding:"40px 0"}}>
              <div style={{fontSize:44,marginBottom:16}}>✅</div>
              <div style={{fontFamily:F.serif,fontWeight:700,fontSize:18,color:C.green,marginBottom:8}}>Payment successful!</div>
              <div style={{color:C.muted,fontSize:13}}>Welcome to {plan.name}. Your account is upgraded.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   LIMIT MODAL
══════════════════════════════════════════════════════════ */
function LimitModal({type,onRegister,onUpgrade,onClose}){
  const demo=type==="demo";
  const accent=demo?C.green:C.gold;
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.88)",zIndex:900,
      display:"flex",alignItems:"center",justifyContent:"center",padding:20,fontFamily:F.sans,color:C.white}}>
      <div style={{background:C.surface,border:"1px solid "+accent,width:"100%",maxWidth:420,padding:"32px 28px 28px",position:"relative"}}>
        <div style={{position:"absolute",top:0,left:0,right:0,height:3,
          background:"linear-gradient(to right,"+accent+","+(demo?accent+"66":C.goldD)+")"}}/>
        <div style={{textAlign:"center",marginBottom:24}}>
          <div style={{fontSize:40,marginBottom:14}}>{demo?"🔓":"⭐"}</div>
          <div style={{fontFamily:F.serif,fontWeight:700,fontSize:20,marginBottom:10}}>
            {demo?"You've used all 3 guest analyses":"You've reached your 10-analysis limit"}
          </div>
          <div style={{fontSize:13,color:C.muted,lineHeight:1.75}}>
            {demo
              ?"Create a free account to get 10 more analyses — plus your report history will be saved permanently."
              :"Upgrade to Growth for unlimited analyses, all 5 Nigerian languages, WhatsApp delivery, and more."}
          </div>
        </div>
        <div style={{...row(0,"space-between"),background:C.surface2,padding:"10px 16px",marginBottom:24,border:"1px solid "+C.border}}>
          <span style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1}}>ANALYSES USED</span>
          <span style={{fontFamily:F.serif,fontWeight:700,fontSize:20,color:accent}}>{demo?"3 / 3":"10 / 10"}</span>
        </div>
        <div style={{...col(10)}}>
          <Btn full onClick={demo?onRegister:onUpgrade} sx={{fontSize:14,padding:"13px 0"}}>
            {demo?"Create Free Account →":"⭐ Upgrade to Growth — ₦9,900/mo"}
          </Btn>
          <button onClick={onClose}
            style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer",
              fontFamily:F.sans,textAlign:"center",padding:"6px"}}>
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   WHATSAPP BTN
══════════════════════════════════════════════════════════ */
function WhatsAppBtn({narrative,stats,fname,user}){
  const [busy,setBusy]=useState(false);
  const canUse=isPaid(user);

  const send=()=>{
    if(!canUse||!narrative||busy)return;
    setBusy(true);
    const lines=[
      "📊 *DataNaija Business Report*",
      "📄 "+fname,
      "📅 "+new Date().toLocaleDateString("en-NG"),
      "",
      "━━━━━━━━━━━━━━━━━━",
      "💰 *SUMMARY*",
      "Total Revenue: ₦"+stats.totalRev.toLocaleString(),
      "Units Sold: "+stats.totalUnits.toLocaleString(),
      "Records: "+stats.count,
      "",
      "━━━━━━━━━━━━━━━━━━",
      "🏆 *TOP PRODUCTS*",
      ...stats.products.slice(0,5).map((p,i)=>`${i+1}. ${p.name} — ₦${p.rev.toLocaleString()}`),
      "",
      "━━━━━━━━━━━━━━━━━━",
      "👥 *TOP CUSTOMERS*",
      ...stats.customers.slice(0,4).map((c,i)=>`${i+1}. ${c.name} — ₦${c.rev.toLocaleString()} (${c.orders} orders)`),
      "",
      "━━━━━━━━━━━━━━━━━━",
      "📈 *FORECASTS*",
      ...stats.forecasts.slice(0,4).map(f=>`• ${f.name}: ${f.pct>0?"+":""}${f.pct}% → ${f.next.toLocaleString()} units`),
      "",
      "━━━━━━━━━━━━━━━━━━",
      "🔔 *ALERTS*",
      ...stats.alerts.map(a=>`${a.icon} ${a.title}`),
      "",
      "━━━━━━━━━━━━━━━━━━",
      "🧠 *AI MEMO*",
      narrative.slice(0,700)+(narrative.length>700?"...":""),
      "",
      "_Powered by DataNaija AI_",
    ];
    window.open("https://wa.me/?text="+encodeURIComponent(lines.join("\n")),"_blank");
    setBusy(false);
  };

  if(!canUse){
    return(
      <div style={{...row(6),padding:"5px 10px",background:C.surface2,border:"1px solid "+C.border,opacity:.65}}>
        <span style={{fontSize:13}}>💬</span>
        <span style={{fontFamily:F.mono,fontSize:9,color:C.muted,letterSpacing:1}}>WHATSAPP</span>
        <span style={{fontFamily:F.mono,fontSize:8,color:C.gold,background:C.goldDim,padding:"1px 6px"}}>PAID ONLY</span>
      </div>
    );
  }
  return(
    <Btn v="wa" onClick={send} disabled={busy||!narrative} sx={{fontSize:11,padding:"6px 14px"}}>
      💬 {busy?"Preparing...":"Send to WhatsApp"}
    </Btn>
  );
}

/* ═══════════════════════════════════════════════════════════
   NAV
══════════════════════════════════════════════════════════ */
function Nav({user,onHome,onLogout,onUpgrade,onHistory}){
  const [open,setOpen]=useState(false);
  const planColor=user?.plan==="growth"?C.gold:user?.plan==="enterprise"?C.blue:C.muted;
  return(
    <div style={{...row(0,"space-between"),padding:"11px 4vw",
      borderBottom:"1px solid "+C.border,background:"rgba(11,13,11,.97)",
      position:"sticky",top:0,zIndex:200,fontFamily:F.sans,color:C.white,gap:8}}>
      <div onClick={onHome} style={{fontFamily:F.serif,fontWeight:700,fontSize:18,color:C.gold,cursor:"pointer",flexShrink:0}}>
        DataNaija<sup style={{fontSize:9,fontFamily:F.mono,color:C.muted}}>AI</sup>
      </div>
      <div style={{...row(10,undefined,undefined,true)}}>
        {user&&(
          <>
            <button onClick={onHistory}
              style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer",fontFamily:F.sans}}>
              History
            </button>
            <div style={{...row(6),padding:"4px 10px",background:C.surface,border:"1px solid "+C.border,
              cursor:"pointer",position:"relative"}} onClick={()=>setOpen(o=>!o)}>
              <div style={{width:22,height:22,background:C.goldDim,border:"1px solid "+C.gold,
                display:"flex",alignItems:"center",justifyContent:"center",fontFamily:F.mono,fontSize:9,color:C.gold}}>
                {(user.name||"G").charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={{fontSize:11,fontWeight:600,maxWidth:90,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                  {(user.name||"Guest").split(" ")[0]}
                </div>
                <div style={{fontFamily:F.mono,fontSize:9,color:planColor,letterSpacing:1}}>
                  {(user.plan||"free").toUpperCase()}
                </div>
              </div>
              <span style={{color:C.muted2,fontSize:10}}>▾</span>
            </div>
            {open&&(
              <div style={{position:"absolute",top:52,right:"4vw",background:C.surface,
                border:"1px solid "+C.border,minWidth:180,zIndex:400,boxShadow:"0 8px 32px rgba(0,0,0,.5)"}}>
                <div style={{padding:"10px 14px",borderBottom:"1px solid "+C.border}}>
                  <div style={{fontWeight:600,fontSize:13}}>{user.name}</div>
                  <div style={{fontSize:11,color:C.muted,marginTop:2}}>{user.email}</div>
                </div>
                {!isPaid(user)&&(
                  <button onClick={()=>{setOpen(false);onUpgrade();}}
                    style={{...row(8),width:"100%",padding:"10px 14px",background:"none",border:"none",
                      color:C.gold,fontSize:12,cursor:"pointer",fontFamily:F.sans}}
                    onMouseOver={e=>e.currentTarget.style.background=C.surface2}
                    onMouseOut={e=>e.currentTarget.style.background="none"}>
                    ⭐ Upgrade Plan
                  </button>
                )}
                <button onClick={()=>{setOpen(false);onHistory();}}
                  style={{...row(8),width:"100%",padding:"10px 14px",background:"none",border:"none",
                    color:C.muted,fontSize:12,cursor:"pointer",fontFamily:F.sans}}
                  onMouseOver={e=>e.currentTarget.style.background=C.surface2}
                  onMouseOut={e=>e.currentTarget.style.background="none"}>
                  📂 Report History
                </button>
                <button onClick={()=>{setOpen(false);onLogout();}}
                  style={{...row(8),width:"100%",padding:"10px 14px",background:"none",border:"none",
                    color:C.muted,fontSize:12,cursor:"pointer",fontFamily:F.sans}}
                  onMouseOver={e=>e.currentTarget.style.background=C.surface2}
                  onMouseOut={e=>e.currentTarget.style.background="none"}>
                  🚪 Sign Out
                </button>
              </div>
            )}
          </>
        )}
        {!user&&<Btn onClick={onHome} sx={{padding:"7px 14px",fontSize:12}}>Sign In →</Btn>}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   HOME
══════════════════════════════════════════════════════════ */
function Home({user,onUpload,onManual,onSample,onHistory,onUpgrade}){
  const planColor=isPaid(user)?C.gold:C.muted;
  return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"40px 5vw",fontFamily:F.sans}}>
      <div style={{maxWidth:860,margin:"0 auto"}}>
        <div style={{marginBottom:32}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:2,textTransform:"uppercase",marginBottom:8}}>Good day,</div>
          <h1 style={{fontFamily:F.serif,fontWeight:700,fontSize:"clamp(1.6rem,4vw,2.4rem)",marginBottom:8}}>
            {(user?.name||"Welcome").split(" ")[0]} 👋
          </h1>
          <div style={{...row(8,undefined,undefined,true)}}>
            <span style={{fontFamily:F.mono,fontSize:11,color:planColor,background:planColor+"18",
              padding:"3px 8px",letterSpacing:1,textTransform:"uppercase"}}>
              {(user?.plan||"free").toUpperCase()} PLAN
            </span>
            {!isPaid(user)&&(
              <button onClick={onUpgrade}
                style={{background:"none",border:"none",color:C.gold,fontSize:12,cursor:"pointer",
                  fontFamily:F.sans,textDecoration:"underline",textUnderlineOffset:3}}>
                Upgrade for full access
              </button>
            )}
          </div>
        </div>

        <div style={{marginBottom:24}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:2,textTransform:"uppercase",marginBottom:12}}>
            Start New Analysis
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:1,background:C.border}}>
            {[
              {icon:"📂",title:"Upload File",sub:"Excel or CSV · drag & drop",accent:C.gold,action:onUpload},
              {icon:"✏️",title:"Manual Entry",sub:"Guided sheet builder · no file needed",accent:C.green,action:onManual},
              {icon:"📊",title:"Try Sample Data",sub:"Nigerian FMCG demo data",accent:C.muted,action:onSample},
            ].map(o=>(
              <div key={o.title} onClick={o.action}
                style={{background:C.surface,padding:"22px 18px",cursor:"pointer",transition:"all .15s",
                  borderBottom:"2px solid transparent"}}
                onMouseOver={e=>{e.currentTarget.style.background=C.surface2;e.currentTarget.style.borderBottomColor=o.accent;}}
                onMouseOut={e=>{e.currentTarget.style.background=C.surface;e.currentTarget.style.borderBottomColor="transparent";}}>
                <div style={{fontSize:24,marginBottom:10}}>{o.icon}</div>
                <div style={{fontWeight:600,fontSize:13,marginBottom:4}}>{o.title}</div>
                <div style={{fontSize:12,color:C.muted}}>{o.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:1,background:C.border,marginBottom:20}}>
          <div style={{background:C.surface,padding:"18px"}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>What You Get</div>
            {["AI analyst report in 5 Nigerian languages","Ask your data anything — live chat","Forecasting & restock alerts","Customer profitability ranking","Category & product breakdown"].map(f=>(
              <div key={f} style={{...row(8),fontSize:12,color:C.muted,padding:"4px 0"}}>
                <span style={{color:C.green,flexShrink:0}}>✓</span><span>{f}</span>
              </div>
            ))}
          </div>
          <div style={{background:C.surface,padding:"18px"}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>Quick Tips</div>
            {["Include customer/route names for profitability ranking","More records = better forecasts","Use categories to track product group performance","Ask the AI: 'What should I do this week?'"].map((t,i)=>(
              <div key={i} style={{...row(8,"flex-start","flex-start"),fontSize:12,color:C.muted,padding:"4px 0",lineHeight:1.5}}>
                <span style={{color:C.gold,flexShrink:0}}>→</span><span>{t}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{...row(0,"space-between"),padding:"14px 18px",background:C.surface,
          border:"1px solid "+C.border,cursor:"pointer"}}
          onClick={onHistory}
          onMouseOver={e=>e.currentTarget.style.background=C.surface2}
          onMouseOut={e=>e.currentTarget.style.background=C.surface}>
          <div style={{...row(10)}}>
            <span style={{fontSize:18}}>📂</span>
            <div>
              <div style={{fontWeight:600,fontSize:13}}>Report History</div>
              <div style={{fontSize:12,color:C.muted,marginTop:2}}>Access all your previous analyses</div>
            </div>
          </div>
          <span style={{color:C.muted}}>→</span>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   UPLOAD PAGE
══════════════════════════════════════════════════════════ */
function Upload({onProcess,lang,setLang,onManual}){
  const [drag,setDrag]=useState(false);
  const handleFile=file=>{
    if(!file)return;
    const reader=new FileReader();
    reader.onload=e=>{
      try{
        const wb=XLSX.read(e.target.result,{type:"array"});
        onProcess(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]),file.name);
      }catch{alert("Could not read file. Please use .xlsx, .xls, or .csv format.");}
    };
    reader.readAsArrayBuffer(file);
  };
  return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"40px 5vw",fontFamily:F.sans}}>
      <div style={{maxWidth:620,margin:"0 auto"}}>
        <Tag c={C.green}>New Analysis</Tag>
        <h2 style={{fontFamily:F.serif,fontWeight:700,fontSize:"clamp(1.4rem,3vw,2rem)",margin:"14px 0 6px"}}>How do you want to enter your data?</h2>
        <p style={{color:C.muted,fontSize:13,marginBottom:28}}>Both methods produce the same full AI report.</p>

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:1,background:C.border,marginBottom:24}}>
          <div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)}
            onDrop={e=>{e.preventDefault();setDrag(false);handleFile(e.dataTransfer.files[0]);}}
            onClick={()=>document.getElementById("dn-upload").click()}
            style={{background:drag?C.goldDim:C.surface,padding:"28px 20px",textAlign:"center",
              cursor:"pointer",transition:"all .2s",borderBottom:"2px solid "+(drag?C.gold:"transparent")}}>
            <input id="dn-upload" type="file" accept=".xlsx,.xls,.csv" style={{display:"none"}}
              onChange={e=>{if(e.target.files[0])handleFile(e.target.files[0]);}}/>
            <div style={{fontSize:28,marginBottom:10}}>📂</div>
            <div style={{fontWeight:600,fontSize:13,marginBottom:4}}>Upload File</div>
            <div style={{fontSize:12,color:C.muted}}>Drag &amp; drop or click<br/>.xlsx · .xls · .csv</div>
          </div>
          <div onClick={onManual}
            style={{background:C.surface,padding:"28px 20px",textAlign:"center",cursor:"pointer",
              transition:"all .2s",borderBottom:"2px solid transparent"}}
            onMouseOver={e=>{e.currentTarget.style.background=C.surface2;e.currentTarget.style.borderBottomColor=C.green;}}
            onMouseOut={e=>{e.currentTarget.style.background=C.surface;e.currentTarget.style.borderBottomColor="transparent";}}>
            <div style={{fontSize:28,marginBottom:10}}>✏️</div>
            <div style={{fontWeight:600,fontSize:13,marginBottom:4}}>Manual Entry</div>
            <div style={{fontSize:12,color:C.muted}}>Guided sheet builder<br/>no file needed</div>
          </div>
        </div>

        <div style={{textAlign:"center",marginBottom:20}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:2,textTransform:"uppercase",marginBottom:10}}>Report Language</div>
          <LangPills lang={lang} setLang={setLang} size="md"/>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MANUAL SHEET BUILDER
══════════════════════════════════════════════════════════ */
const CATS=["General","Noodles","Dairy","Beverages","Staples","Household","Snacks","Condiments","Other"];
const mkRow=()=>({id:Date.now()+Math.random(),date:new Date().toISOString().split("T")[0],product:"",quantity:"",unit_price:"",customer:"",category:"General"});

function SheetBuilder({onSubmit,lang,setLang}){
  const [bizName,setBizName]=useState("");const [bizType,setBizType]=useState("FMCG Distributor");
  const [bizLoc,setBizLoc]=useState("");const [period,setPeriod]=useState("");
  const [rows,setRows]=useState([mkRow(),mkRow(),mkRow()]);
  const [errors,setErrors]=useState({});const [step,setStep]=useState(1);
  const [activeCell,setActiveCell]=useState(null);

  const upd=(id,f,val)=>setRows(r=>r.map(rw=>rw.id===id?{...rw,[f]:val}:rw));
  const addRow=()=>setRows(r=>[...r,mkRow()]);
  const delRow=id=>setRows(r=>r.filter(rw=>rw.id!==id));
  const dupRow=id=>{const i=rows.findIndex(r=>r.id===id);const n=[...rows];n.splice(i+1,0,{...rows[i],id:Date.now()+Math.random()});setRows(n);};
  const valid=rows.filter(r=>r.product.trim()&&parseFloat(r.quantity)>0);
  const totalRev=rows.reduce((s,r)=>s+(parseFloat(r.quantity)||0)*(parseFloat(r.unit_price)||0),0);

  const cell={background:C.surface3,border:"1px solid "+C.border,color:C.white,
    padding:"7px 8px",fontSize:12,fontFamily:F.sans,outline:"none",width:"100%",boxSizing:"border-box"};

  if(step===1)return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"36px 5vw",fontFamily:F.sans}}>
      <div style={{maxWidth:540,margin:"0 auto"}}>
        <Tag c={C.green}>Manual Entry — Step 1 of 3</Tag>
        <h2 style={{fontFamily:F.serif,fontWeight:700,fontSize:"clamp(1.3rem,3vw,1.9rem)",margin:"14px 0 6px"}}>Tell us about your business</h2>
        <p style={{color:C.muted,fontSize:13,marginBottom:28,lineHeight:1.7}}>This context makes the AI report specific to you.</p>
        <Field label="Business Name" required value={bizName} onChange={setBizName} placeholder="e.g. Alhaji Brothers Distributors" error={errors.bizName}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
          <div>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:5}}>Business Type</div>
            <select value={bizType} onChange={e=>setBizType(e.target.value)}
              style={{...cell,cursor:"pointer",marginBottom:16}}>
              {["FMCG Distributor","Retailer / Supermarket","Wholesale Merchant","Mini-Mart","Pharmacy","Restaurant","Other"].map(o=><option key={o}>{o}</option>)}
            </select>
          </div>
          <Field label="Location" value={bizLoc} onChange={setBizLoc} placeholder="e.g. Lagos, Kano"/>
        </div>
        <Field label="Reporting Period" value={period} onChange={setPeriod} placeholder="e.g. January 2024, Q1 2024"/>
        <div style={{marginBottom:20}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:2,textTransform:"uppercase",marginBottom:10}}>Report Language</div>
          <LangPills lang={lang} setLang={setLang} size="md"/>
        </div>
        <div style={{...row(10,"flex-end",undefined,true),gap:10}}>
          <Btn v="ghost" small onClick={()=>{
            setBizName("Alhaji Brothers");setBizType("FMCG Distributor");setBizLoc("Kano");setPeriod("Jan 2024");
            setRows(SAMPLE.slice(0,10).map(r=>({...r,id:Date.now()+Math.random()})));setStep(2);
          }}>Load Sample →</Btn>
          <Btn onClick={()=>{if(!bizName.trim()){setErrors({bizName:"Required"});return;}setErrors({});setStep(2);}}>
            Next: Enter Sales Data →
          </Btn>
        </div>
      </div>
    </div>
  );

  if(step===2)return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"20px 2vw",fontFamily:F.sans}}>
      <div style={{maxWidth:1060,margin:"0 auto"}}>
        <div style={{...row(0,"space-between",undefined,true),marginBottom:14,gap:10}}>
          <div>
            <div style={{...row(8)}}>
              <Tag c={C.green}>Step 2 — Sales Data</Tag>
              <span style={{fontFamily:F.mono,fontSize:10,color:C.muted}}>— {bizName}</span>
            </div>
            <div style={{fontSize:12,color:C.muted,marginTop:4}}>{valid.length} valid rows · ₦{totalRev.toLocaleString()} total</div>
          </div>
          <div style={{...row(8,undefined,undefined,true),gap:8}}>
            <Btn v="ghost" small onClick={addRow}>+ Row</Btn>
            <Btn v="ghost" small onClick={()=>setRows(r=>r.filter(rw=>rw.product.trim()||parseFloat(rw.quantity)>0))}>Clear Empty</Btn>
          </div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"100px 1fr 70px 100px 1fr 110px 52px",gap:2,background:C.border,marginBottom:2}}>
          {["Date","Product *","Qty *","Price (₦)","Customer","Category",""].map((h,i)=>(
            <div key={i} style={{background:C.surface2,padding:"6px 8px",fontFamily:F.mono,fontSize:9,color:C.muted,letterSpacing:1.5,textTransform:"uppercase"}}>{h}</div>
          ))}
        </div>
        <div style={{...col(2),maxHeight:"50vh",overflowY:"auto"}}>
          {rows.map(rw=>{
            const rev=(parseFloat(rw.quantity)||0)*(parseFloat(rw.unit_price)||0);
            const done=rw.product.trim()&&parseFloat(rw.quantity)>0;
            return(
              <div key={rw.id}>
                <div style={{display:"grid",gridTemplateColumns:"100px 1fr 70px 100px 1fr 110px 52px",
                  gap:2,background:done?C.surface:C.bg,borderLeft:"2px solid "+(done?C.green:C.muted2)}}>
                  <input type="date" value={rw.date} onChange={e=>upd(rw.id,"date",e.target.value)}
                    onFocus={()=>setActiveCell(rw.id+"d")} onBlur={()=>setActiveCell(null)}
                    style={{...cell,border:"1px solid "+(activeCell===rw.id+"d"?C.gold:C.border)}}/>
                  <input value={rw.product} onChange={e=>upd(rw.id,"product",e.target.value)} placeholder="Product name"
                    onFocus={()=>setActiveCell(rw.id+"p")} onBlur={()=>setActiveCell(null)}
                    style={{...cell,border:"1px solid "+(activeCell===rw.id+"p"?C.gold:C.border)}}/>
                  <input type="number" value={rw.quantity} onChange={e=>upd(rw.id,"quantity",e.target.value)} placeholder="0"
                    style={{...cell,textAlign:"right"}}/>
                  <input type="number" value={rw.unit_price} onChange={e=>upd(rw.id,"unit_price",e.target.value)} placeholder="0"
                    style={{...cell,textAlign:"right"}}/>
                  <input value={rw.customer} onChange={e=>upd(rw.id,"customer",e.target.value)} placeholder="Customer/route"
                    style={{...cell}}/>
                  <select value={rw.category} onChange={e=>upd(rw.id,"category",e.target.value)} style={{...cell,cursor:"pointer"}}>
                    {CATS.map(c=><option key={c}>{c}</option>)}
                  </select>
                  <div style={{...row(2,"center"),background:C.surface}}>
                    <button onClick={()=>dupRow(rw.id)} title="Duplicate"
                      style={{background:"none",border:"none",color:C.muted2,cursor:"pointer",fontSize:12,padding:"2px"}}
                      onMouseOver={e=>e.currentTarget.style.color=C.gold}
                      onMouseOut={e=>e.currentTarget.style.color=C.muted2}>⎘</button>
                    <button onClick={()=>delRow(rw.id)} title="Delete"
                      style={{background:"none",border:"none",color:C.muted2,cursor:"pointer",fontSize:12,padding:"2px"}}
                      onMouseOver={e=>e.currentTarget.style.color=C.red}
                      onMouseOut={e=>e.currentTarget.style.color=C.muted2}>✕</button>
                  </div>
                </div>
                {rev > 0 ? <div style={{gridColumn:"1/-1",padding:"2px 8px",fontFamily:F.mono,fontSize:9,color:C.muted2,textAlign:"right",background:C.surface}}>₦{rev.toLocaleString()}</div> : null}
              </div>
            );
          })}
        </div>
        {errors.rows&&<div style={{color:C.red,fontSize:11,marginTop:8,padding:"6px 10px",background:C.redDim}}>⚠ {errors.rows}</div>}
        <div style={{...row(10,"space-between",undefined,true),marginTop:14,paddingTop:12,borderTop:"1px solid "+C.border,gap:10}}>
          <Btn v="ghost" onClick={()=>setStep(1)}>← Back</Btn>
          <div style={{...row(8,undefined,undefined,true),gap:8}}>
            <Btn v="ghost" onClick={()=>setStep(3)}>Preview →</Btn>
            <Btn v="green" disabled={valid.length<1} onClick={()=>{
              if(valid.length<1){setErrors({rows:"Add at least 1 complete record"});return;}
              onSubmit(valid.map(r=>({...r,quantity:parseFloat(r.quantity),unit_price:parseFloat(r.unit_price)||0})),`${bizName} — Manual Entry`);
            }}>Generate Report →</Btn>
          </div>
        </div>
      </div>
    </div>
  );

  // step 3
  return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"36px 5vw",fontFamily:F.sans}}>
      <div style={{maxWidth:560,margin:"0 auto"}}>
        <Tag c={C.green}>Step 3 — Review</Tag>
        <h2 style={{fontFamily:F.serif,fontWeight:700,fontSize:"clamp(1.3rem,3vw,1.8rem)",margin:"14px 0 20px"}}>Confirm before generating</h2>
        <div style={{background:C.surface,border:"1px solid "+C.border,padding:"16px 18px",marginBottom:12}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:2,textTransform:"uppercase",marginBottom:10}}>Business</div>
          {[[bizName,"Name"],[bizType,"Type"],[bizLoc||"—","Location"],[period||"—","Period"],[lang,"Language"]].map(([val,lbl])=>(
            <div key={lbl} style={{...row(0,"space-between"),padding:"5px 0",borderBottom:"1px solid "+C.border,fontSize:12}}>
              <span style={{color:C.muted,fontFamily:F.mono,fontSize:10}}>{lbl}</span><span>{val}</span>
            </div>
          ))}
        </div>
        <div style={{background:C.surface,border:"1px solid "+C.border,padding:"16px 18px",marginBottom:20}}>
          <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:2,textTransform:"uppercase",marginBottom:10}}>Summary</div>
          {(()=>{
            const uniqueProducts=new Set(valid.map(r=>r.product)).size;
            const uniqueCustomers=new Set(valid.map(r=>r.customer)).size;
            return [
              [valid.length+" records","Valid Records"],
              ["₦"+totalRev.toLocaleString(),"Revenue"],
              [uniqueProducts+" products","Products"],
              [uniqueCustomers+" customers","Customers"],
            ].map(([val,lbl])=>(
              <div key={lbl} style={{...row(0,"space-between"),padding:"5px 0",borderBottom:"1px solid "+C.border,fontSize:12}}>
                <span style={{color:C.muted,fontFamily:F.mono,fontSize:10}}>{lbl}</span>
                <span style={{fontFamily:F.serif,fontWeight:700,color:C.gold}}>{val}</span>
              </div>
            ));
          })()}
        </div>
        <div style={{...row(10,"space-between",undefined,true),gap:10}}>
          <Btn v="ghost" onClick={()=>setStep(2)}>← Edit Data</Btn>
          <Btn v="green" onClick={()=>onSubmit(valid.map(r=>({...r,quantity:parseFloat(r.quantity),unit_price:parseFloat(r.unit_price)||0})),`${bizName} — Manual Entry`)}>
            ✓ Generate AI Report →
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   LOADING
══════════════════════════════════════════════════════════ */
function Loading({step}){
  const steps=[
    "Reading your data...",
    "Cleaning — deduplication, nulls, outliers...",
    "Calculating revenue & trends...",
    "Writing your AI analyst report...",
    "Almost ready...",
  ];
  return(
    <div style={{background:C.bg,minHeight:"calc(100vh - 52px)",display:"flex",alignItems:"center",
      justifyContent:"center",padding:40,fontFamily:F.sans,color:C.white}}>
      <div style={{textAlign:"center",maxWidth:400}}>
        <div style={{width:44,height:44,border:"2px solid "+C.border,borderTopColor:C.gold,
          borderRadius:"50%",animation:"spin .8s linear infinite",margin:"0 auto 20px"}}/>
        <div style={{fontFamily:F.serif,fontWeight:700,fontSize:18,marginBottom:6}}>Your analyst is working...</div>
        <div style={{color:C.muted,fontSize:13,marginBottom:24}}>Cleaning data, crunching numbers, writing the report</div>
        <div style={{...col(10),alignItems:"flex-start",display:"inline-flex"}}>
          {steps.map((s,i)=>(
            <div key={s} style={{...row(8),fontFamily:F.mono,fontSize:11,color:step>i?C.green:step===i?C.gold:C.muted2}}>
              <span style={{flexShrink:0,width:14}}>{step>i?"✓":step===i?"→":"○"}</span>
              <span style={{lineHeight:1.4}}>{s}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   HISTORY
══════════════════════════════════════════════════════════ */
function History({user,onSelect,onClose}){
  const [reports,setReports]=useState([]);
  useEffect(()=>{if(user?.email)DB.getHistory(user.email).then(setReports);},[]);
  return(
    <div style={{background:C.bg,color:C.white,padding:"28px 4vw",fontFamily:F.sans,minHeight:"calc(100vh - 52px)"}}>
      <div style={{maxWidth:700,margin:"0 auto"}}>
        <div style={{...row(0,"space-between"),marginBottom:24}}>
          <div>
            <Tag c={C.green}>Report History</Tag>
            <h2 style={{fontFamily:F.serif,fontWeight:700,fontSize:20,marginTop:8}}>Your Previous Analyses</h2>
          </div>
          <Btn v="ghost" onClick={onClose}>← Back</Btn>
        </div>
        {reports.length===0?(
          <div style={{textAlign:"center",padding:"48px 0",color:C.muted}}>
            <div style={{fontSize:32,marginBottom:12}}>📂</div>
            <div style={{fontFamily:F.serif,fontWeight:600,fontSize:16,marginBottom:6}}>No reports yet</div>
            <div style={{fontSize:13}}>Upload or enter data to generate your first report.</div>
          </div>
        ):(
          <div style={{...col(1)}}>
            {reports.map(r=>(
              <div key={r.id} onClick={()=>onSelect(r)}
                style={{...row(0,"space-between",undefined,true),background:C.surface,padding:"14px 18px",
                  cursor:"pointer",transition:"background .15s",gap:12}}
                onMouseOver={e=>e.currentTarget.style.background=C.surface2}
                onMouseOut={e=>e.currentTarget.style.background=C.surface}>
                <div>
                  <div style={{fontWeight:600,fontSize:13,marginBottom:3}}>{r.fname}</div>
                  <div style={{fontSize:11,color:C.muted}}>{r.date} · {r.stats?.count||0} records · ₦{r.stats?.totalRev?.toLocaleString()||0}</div>
                </div>
                <div style={{...row(8),flexShrink:0}}>
                  <Tag c={C.gold}>{r.stats?.products?.length||0} products</Tag>
                  <span style={{color:C.muted,fontSize:12}}>→</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   RESULTS
══════════════════════════════════════════════════════════ */
function Results({stats,fname,lang,setLang,user,onReset,onHome}){
  const [tab,setTab]=useState("report");
  const [narrative,setNarrative]=useState("");
  const [chatH,setChatH]=useState([]);
  const [chatMsg,setChatMsg]=useState("");const [chatLoad,setChatLoad]=useState(false);
  const {shown,done}=useTyping(narrative,9);

  useEffect(()=>{
    if(!stats)return;
    setNarrative("");
    const ctx=buildCtx(stats);
    callClaude([{role:"user",content:LANG[lang]+"\n\nWrite a detailed analyst memo (4-6 paragraphs) to this business owner covering: overall revenue performance with exact naira figures, top product and why they must never run out of it, weakest product and what to do, most valuable customer and how to protect the relationship, one specific high-impact action to take THIS WEEK. No bullet points — flowing paragraphs only, like a real analyst memo."}],ctx)
      .then(r=>setNarrative(r));
    setChatH([{role:"assistant",content:"Analysis complete — ₦"+stats.totalRev.toLocaleString()+" total revenue across "+stats.count+" records. Ask me anything about your business."}]);
  },[stats,lang]);

  const sendChat=async()=>{
    if(!chatMsg.trim()||chatLoad)return;
    const msg=chatMsg.trim();setChatMsg("");
    const updated=[...chatH,{role:"user",content:msg}];
    setChatH(updated);setChatLoad(true);
    const reply=await callClaude(updated,buildCtx(stats)+"\n\n"+LANG[lang]+"\nAnswer questions about this business data. Be specific with naira figures.");
    setChatH([...updated,{role:"assistant",content:reply}]);
    setChatLoad(false);
  };

  const TABS=[["report","📝 Report"],["chat","💬 Ask"],["products","📊 Products"],["customers","👥 Customers"],["categories","🏷️ Categories"],["forecast","📈 Forecast"],["alerts","🔔 Alerts"],["quality","🧹 Data Quality"]];

  return(
    <div style={{background:C.bg,color:C.white,minHeight:"calc(100vh - 52px)",padding:"20px 4vw",fontFamily:F.sans}}>
      <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}`}</style>
      <div style={{maxWidth:940,margin:"0 auto"}}>

        {/* Header */}
        <div style={{...row(0,"space-between",undefined,true),background:C.surface,border:"1px solid "+C.border,
          padding:"12px 16px",marginBottom:12,gap:10}}>
          <div>
            <div style={{fontFamily:F.serif,fontWeight:700,fontSize:16}}>Business Intelligence Report</div>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,marginTop:2}}>📄 {fname} · {stats.count} records</div>
          </div>
          <div style={{...row(8)}}>
            {stats.cleanReport&&(
              <div style={{fontFamily:F.mono,fontSize:10,padding:"3px 9px",letterSpacing:1,flexShrink:0,
                background:stats.cleanReport.score>=90?C.greenDim:stats.cleanReport.score>=70?C.goldDim:C.redDim,
                color:stats.cleanReport.score>=90?C.green:stats.cleanReport.score>=70?C.gold:C.red,
                border:"1px solid "+(stats.cleanReport.score>=90?"rgba(76,175,125,.2)":stats.cleanReport.score>=70?"rgba(200,148,58,.2)":"rgba(192,57,43,.2)"),
                cursor:"pointer"}}
                onClick={()=>setTab("quality")}
                title="Click to view Data Quality report">
                🧹 Quality: {stats.cleanReport.score}/100
              </div>
            )}
            <div style={{background:C.greenDim,color:C.green,border:"1px solid rgba(76,175,125,.2)",
              fontFamily:F.mono,fontSize:10,padding:"3px 9px",letterSpacing:1,flexShrink:0}}>✓ Complete</div>
          </div>
        </div>

        {/* KPIs */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:1,marginBottom:12}}>
          {[
            {l:"Revenue",v:"₦"+stats.totalRev.toLocaleString(),a:C.gold},
            {l:"Units",v:stats.totalUnits.toLocaleString(),a:C.white},
            {l:"Top Product",v:stats.products[0]?.name?.split(" ").slice(0,2).join(" ")||"—",a:C.green},
            {l:"Best Customer",v:(stats.customers[0]?.name||"—").split(" - ")[0],a:C.goldL},
            {l:"Categories",v:stats.categories.length,a:C.blue},
          ].map(k=>(
            <div key={k.l} style={{background:C.surface,borderTop:"2px solid "+k.a,padding:"10px 12px"}}>
              <div style={{fontFamily:F.mono,fontSize:9,letterSpacing:1.5,textTransform:"uppercase",color:C.muted,marginBottom:4}}>{k.l}</div>
              <div style={{fontFamily:F.serif,fontWeight:700,fontSize:15,color:k.a,lineHeight:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{k.v}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{...row(0,"flex-start"),borderBottom:"1px solid "+C.border,marginBottom:18,overflowX:"auto"}}>
          {TABS.map(([k,v])=>(
            <button key={k} onClick={()=>setTab(k)}
              style={{background:"none",border:"none",borderBottom:"2px solid "+(tab===k?C.gold:"transparent"),
                marginBottom:-1,padding:"8px 12px",color:tab===k?C.gold:C.muted,cursor:"pointer",
                fontSize:12,whiteSpace:"nowrap",fontFamily:F.sans,transition:"all .15s"}}>
              {v}
            </button>
          ))}
        </div>

        {/* REPORT TAB */}
        {tab==="report"&&(
          <div>
            <div style={{background:C.surface,border:"1px solid "+C.border,borderLeft:"3px solid "+C.gold,
              padding:"20px 24px",marginBottom:12}}>
              <div style={{...row(10),marginBottom:12,paddingBottom:10,borderBottom:"1px solid "+C.border}}>
                <div style={{width:32,height:32,background:C.goldDim,border:"1px solid "+C.gold,
                  display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0}}>🤖</div>
                <div>
                  <div style={{fontWeight:600,fontSize:12}}>DataNaija AI</div>
                  <div style={{fontFamily:F.mono,fontSize:9,color:C.muted,letterSpacing:.5}}>SENIOR BUSINESS ANALYST</div>
                </div>
              </div>
              <div style={{fontSize:14,lineHeight:1.95,color:"#d4d0c8",fontWeight:300,fontStyle:"italic",whiteSpace:"pre-wrap"}}>
                {shown||<span style={{color:C.muted2}}>Generating your report...</span>}
                {!done&&narrative&&<span style={{display:"inline-block",width:2,height:"1em",background:C.gold,
                  animation:"blink 1s step-end infinite",verticalAlign:"text-bottom",marginLeft:2}}/>}
              </div>
            </div>
            <div style={{...row(0,"space-between",undefined,true),gap:12}}>
              <div style={{...row(6,"flex-start",undefined,true)}}>
                <span style={{fontSize:11,color:C.muted}}>Regenerate:</span>
                <LangPills lang={lang} setLang={setLang}/>
              </div>
              <WhatsAppBtn narrative={narrative} stats={stats} fname={fname} user={user}/>
            </div>
          </div>
        )}

        {/* CHAT TAB */}
        {tab==="chat"&&(
          <div>
            <div style={{...col(8),marginBottom:12,maxHeight:360,overflowY:"auto",paddingRight:4}}>
              {chatH.map((m,i)=>(
                <div key={i} style={{display:"flex",flexDirection:m.role==="user"?"row-reverse":"row",gap:8,alignItems:"flex-start"}}>
                  <div style={{width:26,height:26,flexShrink:0,background:m.role==="user"?C.surface2:C.goldDim,
                    border:"1px solid "+(m.role==="user"?C.border:C.gold),display:"flex",alignItems:"center",
                    justifyContent:"center",fontFamily:F.mono,fontSize:9,color:m.role==="user"?C.muted:C.gold}}>
                    {m.role==="user"?"YOU":"AI"}
                  </div>
                  <div style={{padding:"8px 12px",fontSize:13,lineHeight:1.6,maxWidth:"78%",
                    background:m.role==="user"?C.goldDim:C.surface,
                    border:"1px solid "+(m.role==="user"?"rgba(200,148,58,.25)":C.border)}}>
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoad&&(
                <div style={{...row(8)}}>
                  <div style={{width:26,height:26,background:C.goldDim,border:"1px solid "+C.gold,
                    display:"flex",alignItems:"center",justifyContent:"center",fontFamily:F.mono,fontSize:9,color:C.gold}}>AI</div>
                  <div style={{padding:"8px 12px",fontSize:12,color:C.muted,background:C.surface,border:"1px solid "+C.border}}>Thinking...</div>
                </div>
              )}
            </div>
            <div style={{...row(8)}}>
              <input value={chatMsg} onChange={e=>setChatMsg(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&sendChat()}
                placeholder="Ask anything — 'Which product to stock?', 'Biggest risk right now?'..."
                style={{flex:1,background:C.bg,border:"1px solid "+C.border,color:C.white,
                  padding:"9px 12px",fontSize:13,outline:"none",fontFamily:F.sans}}/>
              <Btn onClick={sendChat} disabled={chatLoad||!chatMsg.trim()}>Send →</Btn>
            </div>
            <div style={{...row(6,"flex-start",undefined,true),marginTop:8}}>
              {["Which product to stock more?","Who should I call first?","Biggest risk right now?","How to grow revenue?"].map(q=>(
                <button key={q} onClick={()=>setChatMsg(q)}
                  style={{background:C.surface,border:"1px solid "+C.border,color:C.muted,
                    fontSize:11,padding:"3px 9px",cursor:"pointer",fontFamily:F.sans}}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {tab==="products"&&(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            {[["Best Sellers",stats.products.slice(0,6),C.green],["Underperformers",[...stats.products].reverse().slice(0,6),C.red]].map(([title,list,clr])=>(
              <div key={title} style={{background:C.surface,border:"1px solid "+C.border,padding:16}}>
                <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>{title}</div>
                {list.map(p=>(
                  <div key={p.name} style={{marginBottom:10}}>
                    <div style={{...row(0,"space-between"),marginBottom:3}}>
                      <span style={{fontSize:12,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"60%"}}>{p.name}</span>
                      <span style={{fontFamily:F.mono,fontSize:11,color:clr,flexShrink:0}}>₦{p.rev.toLocaleString()}</span>
                    </div>
                    <div style={{height:3,background:C.muted2}}>
                      <div style={{height:3,width:((p.rev/stats.products[0].rev)*100)+"%",background:clr,transition:"width .7s"}}/>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab==="customers"&&(
          <div style={{background:C.surface,border:"1px solid "+C.border,padding:16}}>
            <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>Customer / Route Profitability Ranking</div>
            {stats.customers.map((c,i)=>(
              <div key={c.name} style={{marginBottom:11}}>
                <div style={{...row(0,"space-between"),marginBottom:3}}>
                  <span style={{...row(6),fontSize:12}}>
                    <span style={{fontFamily:F.mono,fontSize:9,color:C.muted2,width:18,flexShrink:0}}>#{i+1}</span>
                    <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:200}}>{c.name}</span>
                    <span style={{fontSize:10,color:C.muted2,flexShrink:0}}>({c.orders})</span>
                  </span>
                  <span style={{fontFamily:F.mono,fontSize:11,color:C.gold,flexShrink:0}}>₦{c.rev.toLocaleString()}</span>
                </div>
                <div style={{height:3,background:C.muted2}}>
                  <div style={{height:3,width:((c.rev/stats.customers[0].rev)*100)+"%",background:C.gold,transition:"width .7s"}}/>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CATEGORIES TAB */}
        {tab==="categories"&&(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div style={{background:C.surface,border:"1px solid "+C.border,padding:16}}>
              <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>Revenue by Category</div>
              {stats.categories.map(c=>(
                <div key={c.name} style={{marginBottom:10}}>
                  <div style={{...row(0,"space-between"),marginBottom:3}}>
                    <span style={{fontSize:12}}>{c.name}</span>
                    <span style={{fontFamily:F.mono,fontSize:11,color:C.blue}}>₦{c.rev.toLocaleString()}</span>
                  </div>
                  <div style={{height:3,background:C.muted2}}>
                    <div style={{height:3,width:((c.rev/stats.categories[0].rev)*100)+"%",background:C.blue}}/>
                  </div>
                </div>
              ))}
            </div>
            <div style={{background:C.surface,border:"1px solid "+C.border,padding:16}}>
              <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>Category Share</div>
              {stats.categories.map(c=>(
                <div key={c.name} style={{...row(0,"space-between"),padding:"6px 0",borderBottom:"1px solid "+C.border,fontSize:12}}>
                  <span>{c.name}</span>
                  <div style={{...row(10)}}>
                    <span style={{color:C.muted,fontSize:11}}>{c.units} units</span>
                    <span style={{fontFamily:F.mono,color:C.gold,fontSize:11}}>{((c.rev/stats.totalRev)*100).toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FORECAST TAB */}
        {tab==="forecast"&&(
          <div>
            <p style={{fontSize:12,color:C.muted,marginBottom:12}}>Next-period demand projection based on recent trend direction.</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:1,background:C.border}}>
              {stats.forecasts.map(f=>(
                <div key={f.name} style={{background:C.surface,padding:14}}>
                  <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,marginBottom:5,lineHeight:1.3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</div>
                  <div style={{fontFamily:F.serif,fontWeight:700,fontSize:18}}>{f.next.toLocaleString()}</div>
                  <div style={{fontSize:11,marginTop:3,color:f.pct>5?C.green:f.pct<-5?C.red:C.muted}}>
                    {f.pct>5?"↑":f.pct<-5?"↓":"→"} {Math.abs(f.pct)}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ALERTS TAB */}
        {tab==="alerts"&&(
          <div>
            {stats.alerts.map((a,i)=>{
              const clr=a.type==="urgent"?C.red:a.type==="good"?C.green:C.gold;
              const bg=a.type==="urgent"?C.redDim:a.type==="good"?C.greenDim:C.goldDim;
              return(
                <div key={i} style={{...row(10,"flex-start","flex-start"),padding:"11px 13px",
                  background:bg,borderLeft:"3px solid "+clr,marginBottom:8}}>
                  <span style={{fontSize:16,flexShrink:0}}>{a.icon}</span>
                  <div>
                    <div style={{fontWeight:600,fontSize:13,marginBottom:2}}>{a.title}</div>
                    <div style={{fontSize:12,color:C.muted,lineHeight:1.5}}>{a.sub}</div>
                  </div>
                </div>
              );
            })}
            <div style={{background:C.surface,border:"1px solid "+C.border,marginTop:16}}>
              <div style={{padding:"9px 13px",borderBottom:"1px solid "+C.border,fontFamily:F.mono,fontSize:9,color:C.gold,letterSpacing:2,textTransform:"uppercase"}}>Recommended Actions</div>
              {[
                {n:"01",t:"Protect "+stats.products[0]?.name,d:((stats.products[0]?.rev/stats.totalRev)*100).toFixed(0)+"% of revenue. Keep 2-week buffer stock. One stockout = ₦"+Math.round((stats.products[0]?.rev||0)*0.1).toLocaleString()+" lost."},
                {n:"02",t:"Review "+stats.products[stats.products.length-1]?.name,d:"Lowest earner. Cut reorder by 30% or renegotiate. Free up working capital."},
                {n:"03",t:"Call "+stats.customers[0]?.name+" personally",d:"₦"+stats.customers[0]?.rev.toLocaleString()+" in revenue. Offer credit terms or exclusive service."},
                {n:"04",t:"Raise average transaction value",d:"5% increase = ₦"+Math.round(stats.totalRev*0.05).toLocaleString()+" extra. Bundle slow movers with fast movers."},
              ].map(d=>(
                <div key={d.n} style={{...row(16,"flex-start","flex-start"),padding:"11px 13px",borderBottom:"1px solid "+C.border}}>
                  <span style={{fontFamily:F.mono,fontSize:11,color:C.gold,flexShrink:0}}>{d.n}</span>
                  <div>
                    <div style={{fontWeight:500,fontSize:13,marginBottom:3}}>{d.t}</div>
                    <div style={{fontSize:12,color:C.muted,lineHeight:1.6}}>{d.d}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DATA QUALITY TAB */}
        {tab==="quality"&&(
          <div>
            {(()=>{
              const cr=stats.cleanReport;
              if(!cr)return(
                <div style={{textAlign:"center",padding:40,color:C.muted,fontSize:13}}>No cleaning report available for this dataset.</div>
              );
              const scoreColor=cr.score>=90?C.green:cr.score>=70?C.gold:C.red;
              const typeMeta={
                null:{label:"Null / Missing",icon:"⬜",color:C.muted},
                duplicate:{label:"Duplicate Row",icon:"♻️",color:C.blue},
                inconsistency:{label:"Inconsistency",icon:"🔀",color:C.gold},
                outlier:{label:"Outlier",icon:"📍",color:C.red},
              };
              return(
                <div style={{...col(16)}}>
                  {/* Score bar */}
                  <div style={{background:C.surface,border:"1px solid "+C.border,padding:"20px 22px"}}>
                    <div style={{...row(0,"space-between"),marginBottom:12}}>
                      <div>
                        <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:4}}>Data Quality Score</div>
                        <div style={{fontFamily:F.serif,fontWeight:700,fontSize:36,color:scoreColor,lineHeight:1}}>{cr.score}<span style={{fontSize:18,color:C.muted}}>/100</span></div>
                      </div>
                      <div style={{textAlign:"right"}}>
                        <div style={{fontFamily:F.mono,fontSize:10,color:C.muted,letterSpacing:1,marginBottom:4}}>RECORDS</div>
                        <div style={{fontSize:13,marginBottom:2}}><span style={{color:C.muted}}>{cr.rawCount} raw</span></div>
                        <div style={{fontSize:13}}><span style={{color:C.green,fontWeight:600}}>{cr.cleanCount} clean</span></div>
                      </div>
                    </div>
                    <div style={{height:6,background:C.muted2,marginBottom:6}}>
                      <div style={{height:6,width:cr.score+"%",background:scoreColor,transition:"width 1s ease"}}/>
                    </div>
                    <div style={{fontFamily:F.mono,fontSize:10,color:C.muted}}>
                      {cr.score>=90?"Excellent data quality — results are highly reliable.":
                       cr.score>=70?"Good quality — minor issues found and corrected.":
                       cr.score>=50?"Fair quality — several issues fixed. Review the log below.":
                       "Poor data quality — many issues found. Clean your source data for better results."}
                    </div>
                  </div>

                  {/* 4 metric cards */}
                  <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:1,background:C.border}}>
                    {[
                      {label:"Nulls Fixed",val:cr.nullsFixed,icon:"⬜",color:C.muted},
                      {label:"Duplicates Removed",val:cr.dupsRemoved,icon:"♻️",color:C.blue},
                      {label:"Inconsistencies Fixed",val:cr.inconsistenciesFixed,icon:"🔀",color:C.gold},
                      {label:"Outliers Flagged",val:cr.outliersFound,icon:"📍",color:C.red},
                    ].map(m=>(
                      <div key={m.label} style={{background:C.surface,padding:"14px",borderTop:"2px solid "+m.color}}>
                        <div style={{fontSize:18,marginBottom:6}}>{m.icon}</div>
                        <div style={{fontFamily:F.serif,fontWeight:700,fontSize:22,color:m.val>0?m.color:C.muted2,lineHeight:1}}>{m.val}</div>
                        <div style={{fontFamily:F.mono,fontSize:9,color:C.muted,letterSpacing:1,marginTop:4,lineHeight:1.4}}>{m.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Issue log */}
                  {cr.issues.length>0?(
                    <div style={{background:C.surface,border:"1px solid "+C.border}}>
                      <div style={{...row(0,"space-between"),padding:"10px 14px",borderBottom:"1px solid "+C.border}}>
                        <div style={{fontFamily:F.mono,fontSize:10,color:C.gold,letterSpacing:2,textTransform:"uppercase"}}>Full Cleaning Log</div>
                        <div style={{fontFamily:F.mono,fontSize:10,color:C.muted}}>{cr.issues.length} issue{cr.issues.length!==1?"s":""} found</div>
                      </div>
                      <div style={{maxHeight:320,overflowY:"auto"}}>
                        {cr.issues.map((iss,i)=>{
                          const meta=typeMeta[iss.type]||{label:iss.type,icon:"•",color:C.muted};
                          const actionColor=iss.action==="dropped"?C.red:iss.action==="corrected"||iss.action==="merged"?C.gold:C.blue;
                          return(
                            <div key={i} style={{...row(0,"flex-start","flex-start"),padding:"10px 14px",borderBottom:"1px solid "+C.border,gap:12}}>
                              <span style={{fontSize:14,flexShrink:0,marginTop:1}}>{meta.icon}</span>
                              <div style={{flex:1,minWidth:0}}>
                                <div style={{...row(0,"space-between","center",true),marginBottom:3,gap:8}}>
                                  <div style={{...row(6),flexWrap:"wrap",gap:6}}>
                                    <span style={{fontFamily:F.mono,fontSize:9,color:meta.color,background:meta.color+"18",padding:"1px 6px",letterSpacing:1}}>{meta.label.toUpperCase()}</span>
                                    <span style={{fontFamily:F.mono,fontSize:9,color:C.muted}}>field: {iss.field}</span>
                                    {iss.row!=="multiple"&&<span style={{fontFamily:F.mono,fontSize:9,color:C.muted2}}>row {iss.row}</span>}
                                  </div>
                                  <span style={{fontFamily:F.mono,fontSize:9,color:actionColor,background:actionColor+"18",padding:"1px 6px",flexShrink:0}}>{iss.action.toUpperCase()}</span>
                                </div>
                                {iss.action==="flagged"||iss.type==="outlier"?(
                                  <div style={{fontSize:11,color:C.muted,lineHeight:1.5}}>{iss.action}</div>
                                ):(
                                  <div style={{fontSize:11,color:C.muted,lineHeight:1.5}}>
                                    <span style={{color:"#888",textDecoration:"line-through"}}>{iss.original}</span>
                                    {iss.fixed!=="—"&&<span style={{color:C.green}}>{" → "+iss.fixed}</span>}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ):(
                    <div style={{textAlign:"center",padding:"32px",background:C.surface,border:"1px solid "+C.border}}>
                      <div style={{fontSize:32,marginBottom:10}}>✅</div>
                      <div style={{fontFamily:F.serif,fontWeight:600,fontSize:16,color:C.green,marginBottom:6}}>Your data is clean!</div>
                      <div style={{fontSize:13,color:C.muted}}>No duplicates, nulls, inconsistencies, or outliers detected.</div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        <div style={{...row(0,"space-between",undefined,true),paddingTop:16,marginTop:16,borderTop:"1px solid "+C.border,gap:10}}>
          <Btn v="ghost" onClick={onReset}>← New Analysis</Btn>
          <Btn onClick={onHome}>Dashboard →</Btn>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   ROOT APP
══════════════════════════════════════════════════════════ */
export default function App(){
  const [screen,setScreen]=useState("intro");
  const [user,setUser]=useState(null);
  const [lang,setLang]=useState("english");
  const [loadStep,setLoadStep]=useState(0);
  const [stats,setStats]=useState(null);
  const [fname,setFname]=useState("");
  const [showPaystack,setShowPaystack]=useState(false);
  const [limitModal,setLimitModal]=useState(null); // null | "demo" | "free"

  // Restore session
  useEffect(()=>{
    DB.getSession().then(sess=>{
      if(sess?.email){
        setUser(sess);
        setScreen("home");
      } else {
        setScreen("landing");
      }
    });
  },[]);

  const handleAuth=u=>{setUser(u);setScreen("home");};
  const handleLogout=async()=>{await DB.clearSession();setUser(null);setScreen("auth");};
  const handleUpgraded=updated=>{setUser(updated);setShowPaystack(false);};

  const processData=useCallback(async(rows,filename)=>{
    // ── Check demo limit ──
    if(isGuestDemo(user)){
      const count=await DB.getUsage("demo-global");
      if(count>=LIMITS.demo){setLimitModal("demo");return;}
      await DB.incUsage("demo-global");
    } else if(user&&!isPaid(user)){
      const count=await DB.getUsage("free:"+user.email);
      if(count>=LIMITS.free){setLimitModal("free");return;}
      await DB.incUsage("free:"+user.email);
    }
    // ── Run ──
    setStats(null);setFname(filename);setLoadStep(0);setScreen("loading");
    await new Promise(r=>setTimeout(r,300));  setLoadStep(1);
    const {clean,report:cleanReport}=cleanData(rows);
    await new Promise(r=>setTimeout(r,400));  setLoadStep(2);
    const s=crunch(clean);
    await new Promise(r=>setTimeout(r,400));  setLoadStep(3);
    s.cleanReport=cleanReport;
    await new Promise(r=>setTimeout(r,400));  setLoadStep(4);
    setStats(s);
    if(user?.email&&!user?.isGuest)await DB.addReport(user.email,{fname:filename,stats:s});
    setScreen("results");
  },[user]);

  const showNav=!["intro","auth","landing"].includes(screen);

  return(
    <div style={{background:C.bg,minHeight:"100vh",color:C.white}}>
      <style>{`*{box-sizing:border-box;margin:0;padding:0}
        input[type=date]::-webkit-calendar-picker-indicator{filter:invert(.4)}
        input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none}
        select option{background:#1a1e1a}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
        @keyframes scanline{0%{top:0}100%{top:100%}}
        @keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
        ::-webkit-scrollbar{width:4px;height:4px}
        ::-webkit-scrollbar-track{background:#111}
        ::-webkit-scrollbar-thumb{background:#363b36}
      `}</style>

      {screen==="intro"&&<Intro onEnter={()=>setScreen(user?"home":"landing")}/>}
      {screen==="landing"&&(
        <Landing
          onAuth={()=>setScreen("auth")}
          onDemo={async()=>{
            const u={name:"Guest User",email:"demo@datanaija.ng",plan:"free",isGuest:true};
            await DB.saveSession(u);
            handleAuth(u);
          }}
        />
      )}
      {screen==="auth"&&<Auth onAuth={handleAuth}/>}

      {showNav&&(
        <>
          <Nav user={user} onHome={()=>setScreen("home")}
            onLogout={handleLogout}
            onUpgrade={()=>setShowPaystack(true)}
            onHistory={()=>setScreen("history")}/>

          {screen==="home"&&
            <Home user={user}
              onUpload={()=>setScreen("upload")}
              onManual={()=>setScreen("manual")}
              onSample={()=>processData(SAMPLE,"sample_fmcg_nigeria.csv")}
              onHistory={()=>setScreen("history")}
              onUpgrade={()=>setShowPaystack(true)}/>}
          {screen==="upload"&&
            <Upload onProcess={processData} lang={lang} setLang={setLang} onManual={()=>setScreen("manual")}/>}
          {screen==="manual"&&
            <SheetBuilder onSubmit={processData} lang={lang} setLang={setLang}/>}
          {screen==="loading"&&<Loading step={loadStep}/>}
          {screen==="results"&&stats&&
            <Results stats={stats} fname={fname} lang={lang} setLang={setLang} user={user}
              onReset={()=>setScreen("upload")} onHome={()=>setScreen("home")}/>}
          {screen==="history"&&
            <History user={user} onSelect={r=>{setStats(r.stats);setFname(r.fname);setScreen("results");}} onClose={()=>setScreen("home")}/>}
        </>
      )}

      {showPaystack&&user&&(
        <PaystackModal user={user} onClose={()=>setShowPaystack(false)} onSuccess={handleUpgraded}/>
      )}

      {limitModal&&(
        <LimitModal type={limitModal}
          onRegister={()=>{setLimitModal(null);setScreen("auth");}}
          onUpgrade={()=>{setLimitModal(null);setShowPaystack(true);}}
          onClose={()=>setLimitModal(null)}/>
      )}
    </div>
  );
}
