const https = require('https');

// Test SiliconFlow Embeddings
const data = JSON.stringify({
  model: "BAAI/bge-m3",
  input: "Test input"
});

const sfReq = https.request('https://api.siliconflow.cn/v1/embeddings', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer sk-zhohdnltrqoqtukppdejixxsnkluybjwmoyqbgwrtvtfwoua',
    'Content-Length': data.length
  }
}, (res) => {
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => console.log('SiliconFlow Status:', res.statusCode, 'Body:', body));
});
sfReq.on('error', e => console.error('SiliconFlow Error:', e));
sfReq.write(data);
sfReq.end();

// Test Pinecone
const pcReq = https.request('https://papers-index-xxxx.svc.us-east-1.pinecone.io/describe_index_stats', {
  method: 'POST',
  headers: {
    'Api-Key': 'pcsk_5nAupy_HLtcDh2w9b7WwS6Ffhh9Urr5buueFR2rubscXomo7wgGuoJ5S6hFW9JxGb2xPRv',
  }
}, (res) => {
  console.log('Pinecone Status:', res.statusCode);
});
pcReq.on('error', () => {});
pcReq.end();
