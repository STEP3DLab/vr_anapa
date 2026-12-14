const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');

const modelNames=['mobot-1986-v29a.glb','mobot-1987-v41.glb'];
const modelHashes=[
  '4bb403b5c7e785784e1068eee359f95d9fc9cd33bdf9a68a6687e2ac7ce38e37',
  'f454ac854312affb8594c252d1f8e0b798cce42055220ae5a78592a4cc70f8af'
];

async function verifyDownloadedPair(page) {
  const button=page.locator('#pairDownload');
  await button.waitFor();
  const pending=page.waitForEvent('download',{timeout:25000});
  await button.focus();
  await page.keyboard.press('Enter');
  const download=await pending;
  assert.equal(download.suggestedFilename(),'mobot-models-1986-v29a-1987-v41.zip');
  const zip=await fs.readFile(await download.path());
  const names=[...modelNames,'README-RU.txt'];
  let offset=0;
  for(const [i,name] of names.entries()){
    assert.equal(zip.readUInt32LE(offset),0x04034b50);
    assert.equal(zip.readUInt16LE(offset+8),0,'The ZIP contains stored, unmodified GLBs');
    const bytes=zip.readUInt32LE(offset+18),nameBytes=zip.readUInt16LE(offset+26);
    const start=offset+30+nameBytes+zip.readUInt16LE(offset+28);
    assert.equal(zip.toString('utf8',offset+30,offset+30+nameBytes),name);
    const contents=zip.subarray(start,start+bytes);
    if(i<2){
      assert.equal(contents.toString('utf8',0,4),'glTF');
      assert.equal(createHash('sha256').update(contents).digest('hex'),modelHashes[i]);
    }else{
      for(const entry of modelNames)assert(contents.toString().includes(entry));
    }
    offset=start+bytes;
  }
  assert.equal(zip.readUInt32LE(offset),0x02014b50);
  assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length-12),names.length);
  assert(await page.locator('#pairSave').isVisible());
}

module.exports.verifyOfflineModelPair=async function(page,base) {
  const response=await page.goto(base+'downloads/#modelPair');
  assert(response.ok()&&response.fromServiceWorker(),'The saved exhibition must serve the ZIP builder offline');
  await verifyDownloadedPair(page);
  console.log('Offline model ZIP contains both exact audited GLBs and a README');
};

module.exports.rejectCorruptModelPair=async function(browser,base) {
  const page=await browser.newPage({viewport:{width:393,height:820},serviceWorkers:'block'});
  try {
    const downloads=[];page.on('download',d=>downloads.push(d));
    const bad='**/'+modelNames[1];
    await page.route(bad,r=>r.fulfill({body:Buffer.alloc(4054076),contentType:'model/gltf-binary'}));
    await page.goto(base+'downloads/#modelPair');
    await page.locator('#pairDownload').click();
    await page.locator('#pairStatus').filter({hasText:'ZIP не собран'}).waitFor();
    assert(await page.locator('#pairDownload').isEnabled());
    assert.equal(downloads.length,0,'A same-size corrupt GLB must not produce a ZIP');
    for(const name of modelNames)assert(await page.locator('#modelPair a[download][href="./'+name+'"]').isVisible());
    await page.unroute(bad);
    await verifyDownloadedPair(page);
    assert.equal(downloads.length,1);
    console.log('Model ZIP rejects a bad hash, shows direct files, and succeeds on retry');
  } finally {await page.close();}
};
