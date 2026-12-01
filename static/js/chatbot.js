(()=>{
const role=()=>(typeof user!=="undefined"&&user&&user.r)||"developer";
const certs=()=>Object.values(D.certs||{});
const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\n/g,"<br>");
const lastR=()=>(typeof last!=="undefined"&&last)?last:null;
const weak=s=>{const a=[["Originality",s.orig],["Security",s.sec],["Quality",s.qual],["Human ownership",s.hum]].sort((x,y)=>x[1]-y[1]);return a[0]};
const TIPS={Originality:"Rewrite copied sections with your own structure and names, and cite any code you reused.",Security:"Fix the High and Critical findings first. the Auto-fix tool handles many of them, and leaked keys must be rotated.",Quality:"Split long functions, name things clearly and remove dead code. Refactor tips lists exact spots.","Human ownership":"Be ready to explain every part of the code. Practise with Mock Interview and the Authorship Explanation tester."};
function ctx(){const cs=certs(),l=lastR();return{role:role(),scans:(D.subs||[]).length,certs:cs.length,avgTrust:cs.length?Math.round(cs.reduce((s,c)=>s+c.trust,0)/cs.length):null,lastScan:l?{lang:l.lg,trust:l.trust,verdict:l.verdict,scores:l.sc,top:(l.f||[]).slice(0,5).map(f=>({line:f.line,sev:f.s,issue:f.t}))}:null}}

/* ---------- offline knowledge base ---------- */
const KB=[
[["hello","hi","hey","namaste","morning","evening"],()=>"Hi! I am the DevVerify assistant. Ask about Trust Scores, plagiarism checks, certificates, vivas, security findings, or paste some code and I will review it."],
[["thanks","thank","thx"],()=>"You are welcome! Ask me anything else about your code or your results."],
[["trust score","trust","weights","weighted"],()=>{const w=R[role()].w;return "Your **Trust Score** (0-100) blends four signals: "+WN.map((n,i)=>n+" "+Math.round(w[i]*100)+"%").join(", ")+". Weights change with your role ("+R[role()].name+" mode). 75+ is Verified High Integrity, 50-74 Needs Review, below 50 Integrity Flagged."}],
[["plagiarism","copied","copy","winnowing","moss","similarity","originality","compare"],()=>"Originality uses **winnowing-based similarity (the technique used by MOSS)**: your code is turned into fingerprints and compared with earlier submissions stored here. Originality = 100 minus the best match percentage. Renaming variables or reordering lines does not hide a match. Teachers can compare a whole class in **Class Compare**."],
[["ast","dead code","structure","quality","complexity","refactor"],()=>"The **AST parser** reads the structure of your code, so it finds dead code, deep loop nesting and overly long functions. That feeds the Quality score. The refactoring tools add tips and a Complexity estimate."],
[["security","vulnerability","cwe","owasp","injection","secret","password","eval","xss"],()=>"Security rules look for SQL built by string joining, hard-coded keys and passwords, eval, unsafe C string functions, weak hashes and more, each tagged with a CWE id and a fix. In **the Auto-fix tool** many of these are rewritten for you. Always test after applying, and rotate any leaked secret."],
[["ai code","ai written","ai generated","chatgpt","gpt","likelihood","human ownership","detector"],()=>"The AI-likelihood score is a **heuristic**: it looks for signals such as heavy comments, formal docstrings, tutorial-style comments and uniform style. Careful humans trigger these too, so it is never proof. Better evidence: the **Style Shift** check, the **Mock Interview** and the viva."],
[["certificate","passport","sha256","sha","hash","qr","verify","pdf"],()=>"Every scan gets an ID like `CA-1A2B3C4D` from the SHA-256 hash of the code. The **Integrity Passport** shows a QR code and exports a PDF certificate. If even one character changes, the hash changes, so anyone can check that a certificate matches the code."],
[["viva","interview","oral","rubric","defense","defence"],()=>"A **viva** lets the teacher grade the author on a live rubric and stamp the certificate. **Mock Interview** (sidebar) lets a student practise with questions generated from their own code and from technical topics."],
[["appeal","review","dispute","false positive","unfair"],()=>"If a result looks wrong, the author can file an **appeal** with a reason. Reviewers see it under **Review & Appeals** and can uphold or overturn it, which is recorded on the certificate."],
[["role","teacher","developer","company"],()=>"There are three roles. **Teacher**: class comparison and vivas, with originality weighted most. **Developer**: security and quality weighted most. **Company**: merge-policy gates and cloud sync. You pick one at sign-up."],
[["policy","gate","block","merge","threshold"],()=>"The **policy gate** blocks a submission when its Trust Score is below your threshold (currently "+(D.pol&&D.pol.below)+") or when it has a Critical security finding (if that switch is on). Change both in your policy settings."],
[["sync","server","backend","node","cloud","localhost","api"],()=>"By default DevVerify runs in Local Mode and keeps a browser copy of data. When served through Flask, changes also sync to SQLite. The included Flask backend does not provide an `/api/ai` endpoint; AI chat requires a separately configured provider integration, with secrets kept on the server only."],
[["privacy","data","stored","storage","delete","clear"],()=>"Your scans and certificates are stored only in this browser (localStorage) unless you turn on cloud sync. To wipe everything, use **Clear all local data** in settings."],
[["language","languages","python","java","javascript","supports"],()=>"DevVerify auto-detects about 20 languages including Python, Java, JavaScript, TypeScript, C, C++, C#, Go, Rust, PHP, Ruby, Kotlin, Swift and SQL. You can also force a language in the dropdown above the code box."],
[["interview","tools","tests","test cases","explain"],()=>"The offline code tools include: Explain code, Auto-fix, Test cases, Refactor tips, Complexity, AI signals and Style shift. They run in your browser with rules, so read the results critically."],
[["accurate","accuracy","reliable","limits","limitation","trust the"],()=>"DevVerify is rule-based, so it can miss things and can flag honest work. Treat the results as evidence for a conversation (viva, appeal), not as a final verdict."],
[["start","begin","how to use","how do i","getting started","guide"],()=>"1) Open **Scan Code** and paste code. 2) Read the Trust Score and findings. 3) Optionally run a viva and download the PDF passport. 4) Use the code-review tools to improve the code. Paste code right here and I will give a quick review too."]
];
const words=q=>new Set(q.toLowerCase().match(/[a-z0-9]+/g)||[]);
function localKB(q){const l=q.toLowerCase(),w=words(q);let best=null,bs=0;KB.forEach(([k,f])=>{let s=0;k.forEach(x=>{if(x.includes(" "))s+=l.includes(x)?3:0;else if(w.has(x)||w.has(x+"s"))s+=2;else if(x.length>=5&&l.includes(x))s+=1});if(s>bs){bs=s;best=f}});
 return best&&bs>0?best():null}
function lastScan(){const r=lastR();if(!r)return "I do not see a scan in this session yet. Open **Scan Code**, run a scan, then ask me again.";const s=r.sc||{},top=(r.f||[]).slice(0,4).map(f=>"- line "+f.line+" ["+(f.s||"Note")+"] "+f.t).join("\n");
 return "Last scan ("+r.lg+"): **Trust "+r.trust+"/100, "+r.verdict+"**.\nOriginality "+s.orig+", Security "+s.sec+", Quality "+s.qual+", Human ownership "+s.hum+"."+(r.blocked?"\nYour policy gate **blocked** this submission.":"")+(top?"\nTop findings:\n"+top:"\nNo findings flagged.")+"\nWeakest area: **"+weak(s)[0]+"**."}
function improve(){const r=lastR();if(!r)return "Run a scan first, then I can tell you which area to improve. In general, fix security findings first, then quality, and be ready to explain your code.";const w=weak(r.sc||{});return "Your weakest area is **"+w[0]+"** ("+w[1]+"/100). "+TIPS[w[0]]}
function stats(){const cs=certs(),a=cs.length?Math.round(cs.reduce((s,c)=>s+c.trust,0)/cs.length):"-",o=Object.keys(D.appeals||{}).filter(k=>D.certs[k]&&D.appeals[k].status==="Open").length;return "You have **"+(D.subs||[]).length+"** submissions, **"+cs.length+"** certificates, an average Trust Score of **"+a+"** and **"+o+"** open appeal(s)."}
function localCtx(t){const l=t.toLowerCase();
 if(/\b(improve|increase|raise|boost|better)\b.*\b(score|trust)\b|how (can|do) i (improve|fix)/.test(l))return improve();
 if(/(my|last|latest|recent).*(scan|score|result)|explain.*(scan|result)|why.*(flag|score|low)/.test(l))return lastScan();
 if(/\b(how many|stats|statistics|summary|dashboard|overview)\b/.test(l)&&/(scan|submission|certificate|appeal|my)/.test(l))return stats();
 return null}
const isCode=t=>t.split("\n").length>=3&&/[{}();=:]|\bdef\b|\bfunction\b|#include|\bimport\b|\breturn\b/.test(t);
function review(code){try{const lg=detectLanguage(code),r=analyze(code,"Chat",role()),s=r.sc,top=(r.f||[]).slice(0,4).map(f=>"- line "+f.line+" ["+(f.s||"Note")+"] "+f.t+". Fix: "+f.fix).join("\n"),w=weak(s);
 return "Quick review ("+lg+"): **Trust "+r.trust+"/100, "+r.verdict+"**.\nOriginality "+s.orig+", Security "+s.sec+", Quality "+s.qual+", Human ownership "+s.hum+". Estimated complexity: "+r.cx+".\n"+(top?"Top findings:\n"+top:"No findings flagged.")+"\nWork on **"+w[0]+"** first. This is a preview and is not saved. Use **Scan Code** to create a certificate."}catch(e){return "I could not analyse that snippet ("+e.message+"). Try the Scan Code tab."}}

/* ---------- optional server AI ---------- */
let down=0;
async function askServer(q,hist){const base=(D.serverUrl||"").replace(/\/+$/,"");if(!base||Date.now()<down)return null;const ac=new AbortController(),to=setTimeout(()=>ac.abort(),12000);
 try{const r=await fetch(base+"/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},signal:ac.signal,body:JSON.stringify({task:"chat",question:q,history:hist.slice(-8),context:ctx()})});if(!r.ok)throw 0;const j=await r.json();if(!j.answer)throw 0;return j.answer}catch(e){down=Date.now()+60000;return null}finally{clearTimeout(to)}}

/* ---------- chat UI ---------- */
document.body.insertAdjacentHTML("beforeend",`<button class="cb-fab" id="cbF" type="button" aria-label="Open AI assistant" aria-expanded="false">AI</button><section class="cb-panel hidden" id="cbP" role="dialog" aria-label="DevVerify AI assistant"><div class="cb-h"><span>DevVerify Assistant</span><span class="pill" id="cbM">Offline mode</span><button class="cb-x" id="cbN" type="button" title="New chat" aria-label="New chat">&#8635;</button><button class="cb-x" id="cbX" type="button" aria-label="Close">&times;</button></div><div class="cb-log" id="cbL" aria-live="polite"></div><div class="cb-chips" id="cbK"></div><div class="cb-in"><textarea id="cbT" rows="1" placeholder="Ask a question or paste code..." aria-label="Message"></textarea><button class="btn" id="cbS" type="button">Send</button></div></section>`);
const P=$("#cbP"),L=$("#cbL"),K=$("#cbK"),T=$("#cbT");let msgs=[],hist=[],busy=false;
const CH=["How is the Trust Score calculated?","Explain my last scan","How can I improve my score?","How does plagiarism detection work?","Is AI-code detection accurate?"];
const persist=()=>{try{localStorage.setItem("caChat1",JSON.stringify(msgs.slice(-30)))}catch(e){}};
function add(r,t,keep){const d=document.createElement("div");d.className="cb-m "+r;d.innerHTML=r==="u"?esc(t).replace(/\n/g,"<br>"):fmt(t);L.appendChild(d);L.scrollTop=L.scrollHeight;if(!keep){msgs.push({r,t});}return d}
function chips(a){K.innerHTML=a.map(x=>`<button class="cb-chip" type="button">${esc(x)}</button>`).join("")}
K.onclick=e=>{const b=e.target.closest(".cb-chip");if(b)send(b.textContent)};
function welcome(){add("b","Hi! I am the DevVerify assistant. I can explain your results, answer questions about the tool, or review code you paste here.");chips(CH)}
function openChat(){P.classList.remove("hidden");$("#cbF").setAttribute("aria-expanded","true");T.focus()}
function closeChat(){P.classList.add("hidden");$("#cbF").setAttribute("aria-expanded","false")}
$("#cbF").onclick=()=>P.classList.contains("hidden")?openChat():closeChat();
$("#cbX").onclick=closeChat;
$("#cbN").onclick=()=>{msgs=[];hist=[];L.innerHTML="";persist();welcome()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!P.classList.contains("hidden"))closeChat()});
$("#cbS").onclick=()=>{const v=T.value;T.value="";send(v)};
T.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("#cbS").click()}};
T.oninput=()=>{T.style.height="40px";T.style.height=Math.min(120,T.scrollHeight)+"px"};
async function send(text){text=(text||"").trim();if(!text||busy)return;busy=true;openChat();K.innerHTML="";add("u",text);hist.push({role:"user",content:text});T.style.height="40px";
 const ty=add("b","Thinking...",true);let ans,mode="Offline mode";
 if(isCode(text))ans=review(text);
 else{ans=localCtx(text);if(!ans){ans=await askServer(text,hist);if(ans)mode="Server AI";else ans=localKB(text)}}
 if(!ans){ans="I am not sure about that one. I can help with Trust Scores, plagiarism, security findings, certificates, vivas and appeals, or you can paste code for a quick review.";chips(CH)}
 $("#cbM").textContent=mode;ty.remove();add("b",ans);hist.push({role:"assistant",content:ans});persist();busy=false}
try{msgs=JSON.parse(localStorage.getItem("caChat1")||"[]")||[]}catch(e){msgs=[]}
if(msgs.length){const m=msgs;msgs=[];m.forEach(x=>{add(x.r,x.t);hist.push({role:x.r==="u"?"user":"assistant",content:x.t})});chips(CH)}else welcome();

/* ---------- AI suggestions card on Overview ---------- */
function getTips(){const T=[],cs=certs(),r=R[role()],below=(D.pol&&D.pol.below)||70;
 if(!(D.subs||[]).length)T.push({t:"Run your first scan",d:"A scan gives you a Trust Score, findings with fixes, and a verifiable certificate.",go:"scan",b:"Open Scan Code",q:"How do I run my first scan?"});
 const lc=cs[cs.length-1];
 if(lc&&lc.sc){const w=weak(lc.sc);T.push({t:"Focus on "+w[0]+" ("+w[1]+"/100)",d:"This is the weakest area in your latest certificate. "+TIPS[w[0]],go:w[0]==="Human ownership"?"interview":"interview",b:w[0]==="Human ownership"?"Open Mock Interview":"Open code review tools",q:"How can I improve my score?"})}
 const low=cs.filter(c=>c.trust<below).length;if(low)T.push({t:low+" certificate(s) below your threshold of "+below,d:"These would be blocked by your policy gate. Review their findings or file an appeal if the result looks wrong.",go:"certs",b:"Open Certificates",q:"Why are my certificates below the threshold?"});
 const nv=cs.filter(c=>!c.vivaRecord).length;if(nv)T.push({t:nv+" certificate(s) have no viva record",d:"A short viva confirms the author understands the code and strengthens the certificate.",go:"passport",b:"Open Integrity Passport",q:"How does the viva work?"});
 const oa=Object.keys(D.appeals||{}).filter(k=>D.certs[k]&&D.appeals[k].status==="Open").length;if(oa&&r.tabs.includes("review"))T.push({t:oa+" open appeal(s) waiting",d:"Resolve appeals so authors are not left waiting.",go:"review",b:"Open Review & Appeals",q:"How do appeals work?"});
 const cnt={};(D.subs||[]).forEach(s=>cnt[s.name]=(cnt[s.name]||0)+1);const rep=Object.keys(cnt).filter(n=>cnt[n]>=2&&n!=="Anonymous");if(rep.length&&role()==="teacher")T.push({t:"Check style shift for "+rep[0],d:"This name has "+cnt[rep[0]]+" submissions. Compare writing style to spot sudden changes, then talk to the student.",go:"interview",b:"Open code review tools",q:"How does the style shift check work?"});
 const st=$("#syncText");if(st&&/Local/.test(st.textContent)&&(D.subs||[]).length)T.push({t:"Back up with Cloud Sync",d:"You are in Local Mode, so data lives only in this browser. Connect your server to keep certificates safe.",act:"sync",b:"Open Sync settings",q:"How does cloud sync work?"});
 return T.slice(0,5)}
function addTips(){if(typeof user==="undefined"||!user)return;const m=$("#main"),tips=getTips();if(!m||!tips.length||m.querySelector("#aiTips"))return;
 const html=`<div class="card k" id="aiTips"><h2>AI suggestions for you</h2><p class="mut">Built from your scans, certificates and policy settings. They are rule-based prompts, so use your own judgement.</p>${tips.map(t=>`<div class="f"><b>${esc(t.t)}</b><br>${esc(t.d)}<div class="row">${t.go?`<button class="btn s" type="button" data-go="${t.go}">${esc(t.b)}</button>`:`<button class="btn s" type="button" data-act="${t.act}">${esc(t.b)}</button>`}<button class="btn g" type="button" data-ask="${esc(t.q)}">Ask assistant</button></div></div>`).join("")}</div>`;
 const g=m.querySelector(".grid");g?g.insertAdjacentHTML("beforebegin",html):m.insertAdjacentHTML("beforeend",html)}
const _home=home;window.home=function(){_home();addTips()};
document.addEventListener("click",e=>{const a=e.target.closest("[data-ask],[data-act]");if(!a)return;if(a.dataset.ask)send(a.dataset.ask);else if(a.dataset.act==="sync"){const b=$("#syncBtn");if(b)b.click()}});
if(typeof tab!=="undefined"&&tab==="home"&&typeof user!=="undefined"&&user&&!$("#app").classList.contains("hidden"))window.home();
})();
