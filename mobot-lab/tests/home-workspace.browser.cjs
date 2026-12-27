const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');

async function downloadText(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return {name: download.suggestedFilename(), content: await readFile(await download.path(), 'utf8')};
}

async function homeWorkspace(browser, base) {
  for (const [width, height] of [[320, 690], [390, 844], [1366, 768], [1440, 900]]) {
    const page = await browser.newPage({viewport: {width, height}, reducedMotion: 'reduce', hasTouch: width < 600});
    try {
      await page.goto(base);
      await page.locator('#surface canvas').waitFor();
      await page.locator('#poster').waitFor({state: 'hidden'});
      const scene = await page.locator('#surface canvas').boundingBox();
      assert(scene.width > 270 && scene.height > 110 && scene.y + scene.height <= height,
        'The whole live canvas should be visible before scrolling at ' + width + 'px');
      assert.equal(await page.locator('#versionSelect').inputValue(),'v31');
      assert.equal(await page.locator('[data-photo-entry]').getAttribute('href'),'./1987.html?view=compare&model=1986');
      await page.locator('.model-switch [data-year="1987"]').click();
      assert.equal(await page.locator('#versionSelect').inputValue(),'v44');
      assert.match(await page.locator('#sceneId').innerText(),/1987 · v44/);
      assert.equal(await page.locator('[data-photo-entry]').getAttribute('href'),'./1987.html?view=compare&model=1987');
      // The numerical audit and clearance limits refer to the workshop machine.
      await page.goto(base+'?model=1987&version=archive-audit');
      await page.waitForFunction(() => document.querySelector('#versionSelect')?.value === 'archive-audit'
        && document.querySelector('#sceneId')?.textContent.includes('1987 · v41-lab'));
      await page.locator('#surface canvas').waitFor();
      assert.match(await page.locator('#versionNote a[href$="#archive-audit"]').innerText(), /70,41\/100 · оценено 63 из 66/);
      const lift=page.locator('#j-bucket'),tip=page.locator('#j-tip');
      await lift.press('Home');
      assert.equal(await lift.inputValue(), '-6');
      assert.match(await page.locator('#status').innerText(), /плоскости опоры/);
      await tip.press('End');
      assert.equal(await tip.inputValue(), '7');
      await lift.press('End');
      const stopped=Number(await lift.inputValue());
      assert(stopped>7&&stopped<36,'head blocks the raised bucket in front of the machine');
      assert.match(await page.locator('#status').innerText(),/соседней детали/);
      await page.locator('#j-yaw').press('Home');
      await lift.press('End');
      assert.equal(await lift.inputValue(),'36','the loader reaches the top once the head is swung clear');
      await page.locator('#versionSelect').selectOption('support-frames');
      assert.equal(await page.locator('#editionCode').innerText(), 'v37-lab');
      assert.match(await page.locator('#sceneId').innerText(), /1987 · v37-lab/);
      await page.locator('.rgsu-navigation a[href="#modes"]').click();
      assert.equal(await page.locator('#modes [data-operator-entry]').getAttribute('href'), './operator.html?model=1987');
      await page.locator('#modes img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await page.locator('[data-task-choice="survey"]').click();
      const mission = new URL(await page.locator('#modes [data-run]').evaluate(a => a.href));
      assert.equal(mission.searchParams.get('model'),'1987');
      assert.equal(mission.searchParams.get('task'),'survey');
      assert.equal(mission.searchParams.get('auto'),'1');
      assert.match(await page.locator('[data-drive]').getAttribute('href'), /task=survey$/);
      assert.match(await page.locator('.sim-go').getAttribute('href'), /task=clear&/);
      assert.equal(await page.locator('footer .footer-map > section').count(),6);
      assert.equal(await page.locator('#my-folder').isVisible(),false);
      await page.locator('.navresearch').click();
      assert.equal(new URL(page.url()).hash, '#research');
      await page.locator('a[href="#my-folder"]').click();
      const note = page.getByLabel('Заметка', {exact: true});
      const scope = page.locator('#folderScope');
      await note.fill('Проверить кромку на контрольном кадре');
      await scope.selectOption('1986');
      assert.equal(await note.inputValue(), '');
      await note.fill('Сверить стойку');
      await scope.selectOption('project');
      assert.equal(await note.inputValue(), 'Проверить кромку на контрольном кадре');
      assert.deepEqual(await downloadText(page, page.locator('#downloadNote')), {
        name: 'mobot-project.txt', content: 'Проверить кромку на контрольном кадре'
      });
      await page.locator('#personalFiles').setInputFiles([
        {name: 'разметка.txt', mimeType: 'text/plain', buffer: Buffer.from('42 px')},
        {name: '<кадр>.txt', mimeType: 'text/plain', buffer: Buffer.from('Сбоку')}
      ]);
      await page.waitForFunction(() => document.querySelectorAll('#personalFileList li').length === 2);
      await scope.selectOption('1987');
      await page.waitForFunction(() => document.querySelector('#fileState').textContent.includes('Пока нет'));
      assert.equal(await note.inputValue(), '');
      await scope.selectOption('1986');
      assert.equal(await note.inputValue(), 'Сверить стойку');
      await page.reload();
      await page.locator('#personalTools').waitFor();
      assert.equal(await scope.inputValue(), '1986');
      assert.equal(await note.inputValue(), 'Сверить стойку');
      await scope.selectOption('project');
      await page.locator('#personalFileList li').nth(1).waitFor();
      assert.equal(await note.inputValue(), 'Проверить кромку на контрольном кадре');
      assert.deepEqual(await downloadText(page, page.getByRole('button', {name: 'Скачать файл разметка.txt'})), {
        name: 'разметка.txt', content: '42 px'
      });
      const remove = page.getByRole('button', {name: 'Удалить файл разметка.txt'});
      page.once('dialog', dialog => dialog.dismiss());
      await remove.click();
      assert.equal(await page.locator('#personalFileList li').count(), 2);
      page.once('dialog', dialog => dialog.accept());
      await remove.click();
      await page.waitForFunction(() => document.querySelectorAll('#personalFileList li').length === 1);
      await page.reload();
      await page.getByRole('button', {name: 'Скачать файл <кадр>.txt'}).waitFor();
      assert.equal(await page.locator('#personalFileList li').count(), 1);
    } finally {
      await page.close();
    }
  }

  const restricted = await browser.newPage();
  try {
    await restricted.addInitScript(() => {
      for (const name of ['localStorage', 'indexedDB']) Object.defineProperty(window, name, {
        get() {throw new DOMException('Unavailable', 'SecurityError');}
      });
    });
    await restricted.goto(base + '#my-folder');
    const note = restricted.locator('#personalNote');
    await note.fill('Черновик в памяти');
    assert.match(await restricted.locator('#noteState').innerText(), /только в этой вкладке/);
    await restricted.locator('#folderScope').selectOption('1987');
    await restricted.locator('#folderScope').selectOption('project');
    assert.equal(await note.inputValue(), 'Черновик в памяти');
    assert.equal((await downloadText(restricted, restricted.locator('#downloadNote'))).content, 'Черновик в памяти');
    assert(await restricted.locator('#personalFiles').isDisabled());
    assert.match(await restricted.locator('#fileState').innerText(), /недоступно/);
    assert.equal(await restricted.locator('.file-catalog a[download]').count(), 4);
  } finally {
    await restricted.close();
  }
  console.log('Home workspace: live model in the first viewport, direct modes, edition selection, private notes and attachments, persistent downloads and scoped storage fallbacks');
}

module.exports = homeWorkspace;
