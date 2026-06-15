(()=>{var e={};e.id=4723,e.ids=[4723],e.modules={10846:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},44870:e=>{"use strict";e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},3295:e=>{"use strict";e.exports=require("next/dist/server/app-render/after-task-async-storage.external.js")},29294:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-async-storage.external.js")},63033:e=>{"use strict";e.exports=require("next/dist/server/app-render/work-unit-async-storage.external.js")},55511:e=>{"use strict";e.exports=require("crypto")},29021:e=>{"use strict";e.exports=require("fs")},81630:e=>{"use strict";e.exports=require("http")},55591:e=>{"use strict";e.exports=require("https")},33873:e=>{"use strict";e.exports=require("path")},11997:e=>{"use strict";e.exports=require("punycode")},27910:e=>{"use strict";e.exports=require("stream")},79551:e=>{"use strict";e.exports=require("url")},28354:e=>{"use strict";e.exports=require("util")},73566:e=>{"use strict";e.exports=require("worker_threads")},74075:e=>{"use strict";e.exports=require("zlib")},77598:e=>{"use strict";e.exports=require("node:crypto")},73024:e=>{"use strict";e.exports=require("node:fs")},57075:e=>{"use strict";e.exports=require("node:stream")},37830:e=>{"use strict";e.exports=require("node:stream/web")},34927:(e,t,r)=>{"use strict";r.r(t),r.d(t,{patchFetch:()=>y,routeModule:()=>g,serverHooks:()=>O,workAsyncStorage:()=>I,workUnitAsyncStorage:()=>q});var s={};r.r(s),r.d(s,{POST:()=>h});var o=r(89526),i=r(10911),n=r(97078),a=r(52279),p=r(78418),c=r(33873),u=r.n(c),l=r(29021),d=r.n(l);async function h(e){try{let t;let r=e.headers.get("Authorization");if(!r||!r.startsWith("Bearer "))return a.NextResponse.json({error:"Unauthorized"},{status:401});let s=r.split(" ")[1],{paperId:o,cognitiveState:i,count:n=3}=await e.json();if(!o||!i)return a.NextResponse.json({error:"Paper ID and Cognitive State are required"},{status:400});let c=await x(s,o),u=`You are an intelligent academic assistant specialized in generating questions to help users better understand research papers.

COGNITIVE STATE:
Weak Topics: ${JSON.stringify(i.weakTopics)}
Strong Topics: ${JSON.stringify(i.strongTopics)}
Unexplored Topics: ${JSON.stringify(i.unexploredTopics)}
Important Connections: ${JSON.stringify(i.topicConnections)}
Overall Mastery: ${i.overallMastery}

PREVIOUS QUESTIONS:
${c.join("\n")}

INSTRUCTIONS:
1. Generate ${n} questions that will help the user improve their understanding of the paper.
2. For topics with low mastery scores:
   - Generate clarifying questions to address potential misconceptions
   - Break down complex concepts into simpler components
3. For well-understood topics:
   - Create questions that connect these topics to less understood areas
   - Encourage deeper exploration and application
4. For unexplored topics:
   - Generate introductory questions that build on existing knowledge
   - Highlight connections to familiar concepts
5. Each question should include:
   - The question text
   - Question type (clarification/expansion/connection/application)
   - Related topics from the cognitive state
   - Difficulty level (0-1, where 0 is easiest and 1 is hardest)
   - Brief rationale for why this question would benefit the user

RESPONSE FORMAT:
Return a JSON array with exactly ${n} questions, each with the properties:
{
  "question": "question text",
  "type": "clarification|expansion|connection|application",
  "relatedTopics": ["topic1", "topic2"],
  "difficulty": 0.x,
  "rationale": "rationale text"
}`,l=(0,p.G)(!1),d=(await l.invoke([{role:"system",content:u}])).content;if(!d)throw Error("Empty response from AI service");try{let e;let r=d.match(/```(?:json)?\s*([\s\S]*?)\s*```/);if(r&&r[1])e=r[1].trim();else{let t=d.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);e=t?t[1]:d}console.log("JSON string:",e),!(t=JSON.parse(e)).questions&&Array.isArray(t)?t={questions:t}:t.questions||(t={questions:[]})}catch(e){console.error("Error parsing AI response:",e),t={questions:[]}}return a.NextResponse.json(t)}catch(e){return console.error("Error generating questions:",e),a.NextResponse.json({error:"Failed to generate questions"},{status:500})}}async function x(e,t){try{let r=u().join(process.cwd(),"storage","chat-sessions",e),s=u().join(r,t,"chat.json");if(!d().existsSync(s))return[];let o=await d().promises.readFile(s,"utf-8");return JSON.parse(o).messages.filter(e=>"local"===e.status).map(e=>e.message).slice(-5)}catch(e){return console.error("Error reading chat history:",e),[]}}let g=new o.AppRouteRouteModule({definition:{kind:i.RouteKind.APP_ROUTE,page:"/api/qga/generate-questions/route",pathname:"/api/qga/generate-questions",filename:"route",bundlePath:"app/api/qga/generate-questions/route"},resolvedPagePath:"D:\\Project\\AcademiQ\\src\\app\\api\\qga\\generate-questions\\route.ts",nextConfigOutput:"",userland:s}),{workAsyncStorage:I,workUnitAsyncStorage:q,serverHooks:O}=g;function y(){return(0,n.patchFetch)({workAsyncStorage:I,workUnitAsyncStorage:q})}},16939:()=>{},92963:()=>{},78418:(e,t,r)=>{"use strict";r.d(t,{E7:()=>a,G:()=>c,Oq:()=>n,VV:()=>p});var s=r(55511),o=r(68163),i=r(35173);function n(e){return(0,s.createHash)("sha256").update(e).digest("hex")}let a=new o.Pinecone({apiKey:process.env.PINECONE_API_KEY}).Index(process.env.PINECONE_INDEX),p=new i.LD({modelName:"text-embedding-3-small",openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}});function c(e=!0){return new i.Db({model:process.env.SILICONFLOW_MODEL_CHAT,modelName:process.env.SILICONFLOW_MODEL_CHAT,temperature:.2,openAIApiKey:process.env.SILICONFLOW_API_KEY,apiKey:process.env.SILICONFLOW_API_KEY,streaming:e,configuration:{baseURL:process.env.SILICONFLOW_BASE_URL,defaultHeaders:{"Content-Type":"application/json",Authorization:`Bearer ${process.env.SILICONFLOW_API_KEY}`},apiKey:process.env.SILICONFLOW_API_KEY}})}}};var t=require("../../../../webpack-runtime.js");t.C(e);var r=e=>t(t.s=e),s=t.X(0,[7078,2279,3343,2111,7883],()=>r(34927));module.exports=s})();
