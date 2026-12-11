const fs = require('fs')
const https = require('https')
const path = require('path')

const sourceUrl = 'https://api.github.com/repos/luanmuc/backend-api/contents/lx-source.js?ref=master'
const outputPath = path.resolve(__dirname, '../android/app/src/main/assets/builtin_source.js')

const download = (url, redirectCount = 0) => new Promise((resolve, reject) => {
  if (redirectCount > 5) {
    reject(new Error('Too many redirects'))
    return
  }
  https.get(url, {
    headers: {
      Accept: 'application/vnd.github.raw',
      'User-Agent': 'lx-music-android-release',
    },
  }, (response) => {
    if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
      response.resume()
      download(response.headers.location, redirectCount + 1).then(resolve, reject)
      return
    }
    if (response.statusCode !== 200) {
      response.resume()
      reject(new Error(`Source download failed: HTTP ${response.statusCode}`))
      return
    }
    const chunks = []
    response.on('data', chunk => chunks.push(chunk))
    response.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
  }).on('error', reject)
})

download(sourceUrl).then(script => {
  if (Buffer.byteLength(script) <= 50000 || !/@name\s+豆包定制/.test(script) || !/@version\s+\d/.test(script)) {
    throw new Error('Downloaded source failed validation')
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, script)
  console.log(`Prepared ${outputPath}`)
}).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
