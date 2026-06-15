const https = require('https');

const apiKey = 'pcsk_5nAupy_HLtcDh2w9b7WwS6Ffhh9Urr5buueFR2rubscXomo7wgGuoJ5S6hFW9JxGb2xPRv';
const host = 'api.pinecone.io';

function deleteIndex() {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: host,
      path: '/indexes/papers-index',
      method: 'DELETE',
      headers: { 'Api-Key': apiKey }
    }, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        console.log('Delete status:', res.statusCode);
        resolve();
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function createIndex() {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      name: 'papers-index',
      dimension: 1536,
      metric: 'cosine',
      spec: { serverless: { cloud: 'aws', region: 'us-east-1' } }
    });
    const req = https.request({
      hostname: host,
      path: '/indexes',
      method: 'POST',
      headers: {
        'Api-Key': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        console.log('Create status:', res.statusCode, body);
        resolve();
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function main() {
  await deleteIndex();
  setTimeout(createIndex, 5000); // Wait a bit before creating
}

main();
