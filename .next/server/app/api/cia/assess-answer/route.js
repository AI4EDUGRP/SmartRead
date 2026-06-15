(()=>{var e={};e.id=7855,e.ids=[7855],e.modules={96330:e=>{"use strict";e.exports=require("@prisma/client")},10846:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},44870:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},3295:e=>{"use strict";e.exports=require("next/dist/server/app-render/after-task-async-storage.external.js")},29294:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-async-storage.external.js")},63033:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-unit-async-storage.external.js")},55511:e=>{"use strict";e.exports=require("crypto")},29021:e=>{"use strict";e.exports=require("fs")},81630:e=>{"use strict";e.exports=require("http")},55591:e=>{"use strict";e.exports=require("https")},33873:e=>{"use strict";e.exports=require("path")},11997:e=>{"use strict";e.exports=require("punycode")},27910:e=>{"use strict";e.exports=require("stream")},79551:e=>{"use strict";e.exports=require("url")},28354:e=>{"use strict";e.exports=require("util")},73566:e=>{"use strict";e.exports=require("worker_threads")},74075:e=>{"use strict";e.exports=require("zlib")},77598:e=>{"use strict";e.exports=require("node:crypto")},73024:e=>{"use strict";e.exports=require("node:fs")},57075:e=>{"use strict";e.exports=require("node:stream")},37830:e=>{"use strict";e.exports=require("node:stream/web")},73899:(e,r,s)=>{"use strict";s.r(r),s.d(r,{patchFetch:()=>v,routeModule:()=>l,serverHooks:()=>I,workAsyncStorage:()=>h,workUnitAsyncStorage:()=>m});var t={};s.r(t),s.d(t,{POST:()=>d});var o=s(89526),i=s(10911),n=s(97078),a=s(52279),p=s(65556),c=s(78418);let u=`Evaluate the user's understanding of specific academic topics based on their question and answer.

QUESTION:
{question}

USER'S ANSWER:
{answer}

TOPICS TO ASSESS:
{topics}

For each topic, evaluate the user's understanding across these dimensions:
1. Accuracy (0-1): How factually correct is the information?
2. Depth (0-1): How deep is their understanding of the topic?
3. Comprehensiveness (0-1): How complete is their coverage of the topic?
4. Logical Coherence (0-1): How well do they connect ideas within the topic?

Return your evaluation as a JSON array with one object per topic:
{
  "assessments": [
    {
      "topicId": "topic-id-1",
      "accuracy": 0.8,
      "depth": 0.7,
      "comprehensiveness": 0.6,
      "logicalCoherence": 0.75
    },
    ...
  ]
}

Provide detailed scores for each dimension based on evidence from the answer.`;async function d(e){let r=e.headers.get("Authorization");if(!r||!r.startsWith("Bearer "))return a.NextResponse.json({error:"Unauthorized"},{status:401});try{let r;let{question:s,answer:t,topicIds:o,paperId:i}=await e.json();if(!s||!t||!o||!i)return a.NextResponse.json({error:"Missing required fields"},{status:400});let n=await p.A.topic.findMany({where:{id:{in:o},cognitiveMap:{paperId:i}}});if(0===n.length)return a.NextResponse.json({error:"No topics found with the provided IDs"},{status:404});let d=n.map(e=>`ID: ${e.id}, Name: ${e.name}, Description: ${e.description||"N/A"}`).join("\n"),l=u.replace("{question}",s).replace("{answer}",t).replace("{topics}",d),h=(0,c.G)(!1),m=(await h.invoke([{role:"system",content:"You are an expert academic assessor evaluating understanding of research topics."},{role:"user",content:l}])).content;try{let e=m.match(/\{[\s\S]*\}/);if(e)r=JSON.parse(e[0]);else throw Error("No valid JSON found in response")}catch(e){return console.error("Error parsing AI response:",e),a.NextResponse.json({error:"Failed to parse assessment results"},{status:500})}let I=r.assessments.filter(e=>o.includes(e.topicId));return a.NextResponse.json({assessments:I},{status:200})}catch(e){return console.error("Error in answer assessment:",e),a.NextResponse.json({error:"Internal server error"},{status:500})}}let l=new o.AppRouteRouteModule({definition:{kind:i.RouteKind.APP_ROUTE,page:"/api/cia/assess-answer/route",pathname:"/api/cia/assess-answer",filename:"route",bundlePath:"app/api/cia/assess-answer/route"},resolvedPagePath:"D:\\Project\\AcademiQ\\src\\app\\api\\cia\\assess-answer\\route.ts",nextConfigOutput:"",userland:t}),{workAsyncStorage:h,workUnitAsyncStorage:m,serverHooks:I}=l;function v(){return(0,n.patchFetch)({workAsyncStorage:h,workUnitAsyncStorage:m})}},16939:()=>{},92963:()=>{},78418:(e,r,s)=>{"use strict";s.d(r,{E7:()=>a,G:()=>c,Oq:()=>n,VV:()=>p});var t=s(55511),o=s(68163),i=s(35173);function n(e){return(0,t.createHash)("sha256").update(e).digest("hex")}let a=new o.Pinecone({apiKey:process.env.PINECONE_API_KEY}).Index(process.env.PINECONE_INDEX),p=new i.LD({modelName:"text-embedding-3-small",openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}});function c(e=!0){return new i.Db({model:process.env.SILICONFLOW_MODEL_CHAT,modelName:process.env.SILICONFLOW_MODEL_CHAT,temperature:.2,openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,streaming:e,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}})}},65556:(e,r,s)=>{"use strict";s.d(r,{A:()=>i});var t=s(96330);let o=globalThis,i=o.prisma?o.prisma:new t.PrismaClient({log:[{emit:"event",level:"query"},{emit:"stdout",level:"error"},{emit:"stdout",level:"info"},{emit:"stdout",level:"warn"}]})}};var r=require("../../../../webpack-runtime.js");r.C(e);var s=e=>r(r.s=e),t=r.X(0,[7078,2279,3343,2111,7883],()=>s(73899));module.exports=t})();
