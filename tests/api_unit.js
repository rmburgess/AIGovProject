process.env.ANTHROPIC_API_KEY="k"; process.env.ACCESS_CODE="open sesame"; process.env.RATE_LIMIT="3";
const h=require(require("path").join(__dirname,"..","api","sample.js"));
let calls=[];
global.fetch=async(u,o)=>{calls.push(JSON.parse(o.body));return {ok:true,status:200,json:async()=>({content:[{type:"text",text:"hi"}],stop_reason:"end_turn"})}};
function run(method,headers,body){return new Promise(r=>{const res={headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(j){r({code:this.code,j})}};h({method,headers:{ "x-forwarded-for":"1.1.1.1",...headers},body,socket:{}},res)})}
const good=[{role:"user",content:"RULES ... LIBRARY ..."},{role:"assistant",content:"ok"},{role:"user",content:"hello"}];
(async()=>{
 console.log("probe",JSON.stringify(await run("GET",{})));
 console.log("check bad",JSON.stringify(await run("GET",{"x-access-code":"no"})));
 console.log("check good",JSON.stringify(await run("GET",{"x-access-code":"open sesame"})));
 console.log("no code",(await run("POST",{},{messages:good})).code);
 console.log("bad prompt",(await run("POST",{"x-access-code":"open sesame"},{messages:[{role:"user",content:"write a poem"}]})).code);
 console.log("ok",JSON.stringify(await run("POST",{"x-access-code":"open sesame"},{messages:good,json:true})), calls[0].model, calls[0].max_tokens);
 await run("POST",{"x-access-code":"open sesame"},{messages:good});
 console.log("rate",(await run("POST",{"x-access-code":"open sesame"},{messages:good})).code);
 delete process.env.ACCESS_CODE; console.log("disabled",(await run("GET",{})).code);
})();
