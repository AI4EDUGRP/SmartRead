(()=>{var e={};e.id=8167,e.ids=[8167],e.modules={10846:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},44870:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},3295:e=>{"use strict";e.exports=require("next/dist/server/app-render/after-task-async-storage.external.js")},29294:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-async-storage.external.js")},63033:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-unit-async-storage.external.js")},55511:e=>{"use strict";e.exports=require("crypto")},29021:e=>{"use strict";e.exports=require("fs")},81630:e=>{"use strict";e.exports=require("http")},55591:e=>{"use strict";e.exports=require("https")},33873:e=>{"use strict";e.exports=require("path")},11997:e=>{"use strict";e.exports=require("punycode")},27910:e=>{"use strict";e.exports=require("stream")},79551:e=>{"use strict";e.exports=require("url")},28354:e=>{"use strict";e.exports=require("util")},73566:e=>{"use strict";e.exports=require("worker_threads")},74075:e=>{"use strict";e.exports=require("zlib")},77598:e=>{"use strict";e.exports=require("node:crypto")},73024:e=>{"use strict";e.exports=require("node:fs")},57075:e=>{"use strict";e.exports=require("node:stream")},37830:e=>{"use strict";e.exports=require("node:stream/web")},88362:(e,t,r)=>{"use strict";r.r(t),r.d(t,{patchFetch:()=>m,routeModule:()=>h,serverHooks:()=>g,workAsyncStorage:()=>I,workUnitAsyncStorage:()=>x});var s={};r.r(s),r.d(s,{GET:()=>l,POST:()=>d});var o=r(89526),i=r(10911),n=r(97078),a=r(52279),p=r(78418),c=r(12786);let u=`You are an expert academic knowledge graph builder. 
Given the following academic paper content, extract:

1. Key topics/concepts in the paper
2. The relationships between these topics

For each topic:
- Create a unique descriptive name
- Write a short description
- Assign an importance score (0-1) based on its centrality to the paper

For each relationship:
- Identify the source and target topics
- Assign a weight (0-1) indicating the strength of the relationship
- Classify the relationship type as one of: prerequisite, related, subtopic

PAPER CONTENT:
{paperContent}

Your output should be a valid JSON object with the following structure:
{
  "topics": [
    {
      "id": "unique-id",
      "name": "Topic Name",
      "description": "Short description of the topic",
      "importance": 0.8
    },
    ...
  ],
  "relations": [
    {
      "sourceId": "source-topic-id",
      "targetId": "target-topic-id",
      "weight": 0.7,
      "type": "prerequisite|related|subtopic"
    },
    ...
  ]
}

Identify approximately 10-15 key topics to create a comprehensive but manageable knowledge graph.`;async function d(e){let t=e.headers.get("Authorization");if(!t||!t.startsWith("Bearer "))return a.NextResponse.json({error:"Unauthorized"},{status:401});t.split(" ")[1];try{let t;let{paperContent:r,paperId:s}=await e.json();if(!r||!s)return a.NextResponse.json({error:"Missing required fields"},{status:400});let o=u.replace("{paperContent}",r),i=(0,p.G)(!1),n=(await i.invoke([{role:"system",content:"You are an expert knowledge graph builder for academic papers."},{role:"user",content:o}])).content;try{let e=n.match(/\{[\s\S]*\}/);if(e)t=JSON.parse(e[0]);else throw Error("No valid JSON found in response")}catch(e){return console.error("Error parsing AI response:",e),a.NextResponse.json({error:"Failed to parse topic extraction results"},{status:500})}t.topics=t.topics.map(e=>({...e,id:e.id||(0,c.A)()}));let d=new Map;return t.topics.forEach(e=>{d.set(e.name.toLowerCase(),e.id)}),t.relations=t.relations.map(e=>{let t=d.get(e.sourceId.toLowerCase())||e.sourceId,r=d.get(e.targetId.toLowerCase())||e.targetId;return{...e,sourceId:t,targetId:r}}),a.NextResponse.json({topics:t.topics,relations:t.relations})}catch(e){return console.error("Error in topic extraction:",e),a.NextResponse.json({error:"Internal server error"},{status:500})}}async function l(e){return a.NextResponse.json({message:"This is the topic extraction API"})}let h=new o.AppRouteRouteModule({definition:{kind:i.RouteKind.APP_ROUTE,page:"/api/cia/topic-extraction/route",pathname:"/api/cia/topic-extraction",filename:"route",bundlePath:"app/api/cia/topic-extraction/route"},resolvedPagePath:"D:\\Project\\AcademiQ\\src\\app\\api\\cia\\topic-extraction\\route.ts",nextConfigOutput:"",userland:s}),{workAsyncStorage:I,workUnitAsyncStorage:x,serverHooks:g}=h;function m(){return(0,n.patchFetch)({workAsyncStorage:I,workUnitAsyncStorage:x})}},16939:()=>{},92963:()=>{},78418:(e,t,r)=>{"use strict";r.d(t,{E7:()=>a,G:()=>c,Oq:()=>n,VV:()=>p});var s=r(55511),o=r(68163),i=r(35173);function n(e){return(0,s.createHash)("sha256").update(e).digest("hex")}let a=new o.Pinecone({apiKey:process.env.PINECONE_API_KEY}).Index(process.env.PINECONE_INDEX),p=new i.LD({modelName:"text-embedding-3-small",openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}});function c(e=!0){return new i.Db({model:process.env.SILICONFLOW_MODEL_CHAT,modelName:process.env.SILICONFLOW_MODEL_CHAT,temperature:.2,openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,streaming:e,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}})}},12786:(e,t,r)=>{"use strict";r.d(t,{A:()=>p});var s=r(55511);let o={randomUUID:s.randomUUID},i=new Uint8Array(256),n=i.length,a=[];for(let e=0;e<256;++e)a.push((e+256).toString(16).slice(1));let p=function(e,t,r){if(o.randomUUID&&!t&&!e)return o.randomUUID();let p=(e=e||{}).random??e.rng?.()??(n>i.length-16&&((0,s.randomFillSync)(i),n=0),i.slice(n,n+=16));if(p.length<16)throw Error("Random bytes length must be >= 16");if(p[6]=15&p[6]|64,p[8]=63&p[8]|128,t){if((r=r||0)<0||r+16>t.length)throw RangeError(`UUID byte range ${r}:${r+15} is out of buffer bounds`);for(let e=0;e<16;++e)t[r+e]=p[e];return t}return function(e,t=0){return(a[e[t+0]]+a[e[t+1]]+a[e[t+2]]+a[e[t+3]]+"-"+a[e[t+4]]+a[e[t+5]]+"-"+a[e[t+6]]+a[e[t+7]]+"-"+a[e[t+8]]+a[e[t+9]]+"-"+a[e[t+10]]+a[e[t+11]]+a[e[t+12]]+a[e[t+13]]+a[e[t+14]]+a[e[t+15]]).toLowerCase()}(p)}}};var t=require("../../../../webpack-runtime.js");t.C(e);var r=e=>t(t.s=e),s=t.X(0,[7078,2279,3343,2111,7883],()=>r(88362));module.exports=s})();
