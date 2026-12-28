const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');

async function downloadText(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return {name: download.suggestedFilename(), content: await readFile(await download.path(), 'utf8')};
}

async function checkGuidedVisit(page) {
  const button = id => page.locator('#' + id);
  const sceneId = await button('sceneId').textContent();
  await button('openTour').click();
  await button('tourSurface').locator('canvas').waitFor();
  assert.equal(await button('tourStops').locator('button').count(), 6);
  await button('tourNext').click();
  assert.match(await button('tourName').textContent(), /телекамера/);
  await button('tourRange').press('End');
  assert.equal(await button('tourRange').inputValue(), '100');
  await button('tourArchive').click();
  await button('tourPhoto').locator('img').evaluate(image => image.decode());
  assert(!await button('tourRange').isVisible());
  await button('tour3d').click();
  await button('tour1987').click();
  assert.match(await button('tourName').textContent(), /обзор/);
  await button('tourNext').click();
  assert.match(await button('tourName').textContent(), /схват/);
  await button('tourPlay').click();
  assert.equal(await button('tourPlay').getAttribute('aria-pressed'), 'true');
  await button('tourPrev').click();
  assert.equal(await button('tourPlay').getAttribute('aria-pressed'), 'false');
  assert(await button('dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await button('dialog').press('Escape');
  await button('tourSurface').locator('canvas').waitFor({state: 'detached'});
  assert.equal(await button('sceneId').textContent(), sceneId);

  await button('stageLight').click();
  await page.locator('[data-view="side"]').first().click();
  await button('myViews').click();
  await button('viewName').fill('Левый борт <образец>');
  await button('saveView').click();
  await button('saveView').click();
  const link = button('savedViews').locator('a');
  assert.equal(await link.count(), 1);
  assert.equal(await link.innerText(), 'Левый борт <образец>');
  const [png] = await Promise.all([page.waitForEvent('download'), button('saveFrame').click()]);
  assert.equal((await readFile(await png.path())).subarray(1,4).toString(), 'PNG');
  await button('closeDialog').click();
  await button('fit').click();
  await button('myViews').click();
  await link.click();
  await page.waitForURL(url => url.searchParams.get('view') === 'side' && url.hash === '#modelView');
  await button('myViews').waitFor();
  assert.equal(await button('stageLight').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-view="side"]').first().getAttribute('aria-pressed'), 'true');
  await button('alignedOnly').click();
  assert.equal(await page.locator('#archiveCards .photo-card').count(), 6);
  await button('photoQuery').fill('ЧВХ-2');
  assert.equal(await page.locator('#archiveCards .photo-card').count(), 4);
  await button('photoQuery').fill('несуществующий кадр');
  await button('archiveEmpty').locator('button').click();
  assert.equal(await button('photoQuery').inputValue(), '');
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
      // The search must resolve the user's machine name, rather than silently
      // opening the model selected before the dialog. Exercise fresh and mobile pages.
      const searchOpen=page.getByRole('button',{name:'Поиск по разделам'});
      await searchOpen.click();
      const directory=page.getByRole('dialog',{name:'Разделы лаборатории'});
      const query=directory.getByRole('searchbox');
      await query.fill('ЧВХ-2');
      assert.match(await directory.locator('.dir-list a').first().getAttribute('href'), /model=1987#modelView$/);
      await directory.getByRole('button',{name:'1987',exact:true}).click();
      await query.fill('ЧХВ');
      assert.match(await directory.locator('.dir-list a').first().getAttribute('href'), /model=1986#modelView$/);
      for(const [term,label] of [['оценка сходства','Сходство с оригиналами'],['Ботанов','Архив Батанова'],['офлайн','5 ракурсов без 3D']]){
        await query.fill(term);
        assert.equal(await directory.locator('.dir-list a').count(),1,term);
        assert.match(await directory.locator('.dir-list a strong').innerText(),new RegExp(label));
      }
      assert(await directory.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await query.press('Escape');
      await directory.waitFor({state:'hidden'});

      assert.equal(await page.locator('[data-photo-entry]').getAttribute('href'),'./1987.html?view=compare&model=1986');
      await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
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
      const operatorEntry = new URL(await page.locator('#modes [data-operator-entry]').evaluate(a => a.href));
      assert.equal(operatorEntry.pathname, new URL('operator.html', base).pathname);
      assert.equal(operatorEntry.searchParams.get('model'), '1987');
      assert.equal(operatorEntry.searchParams.get('v'), await page.locator('meta[name="mobot-release"]').getAttribute('content'));
      await page.locator('#modes img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await page.locator('[data-task-choice="survey"]').click();
      const mission = new URL(await page.locator('#modes [data-run]').evaluate(a => a.href));
      assert.equal(mission.searchParams.get('model'),'1987');
      assert.equal(mission.searchParams.get('task'),'survey');
      assert.equal(mission.searchParams.get('auto'),'1');
      assert.equal(new URL(await page.locator('[data-drive]').evaluate(a => a.href)).searchParams.get('task'), 'survey');
      assert.equal(new URL(await page.locator('.sim-go').evaluate(a => a.href)).searchParams.get('task'), 'clear');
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

  const visit = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, reducedMotion: 'reduce'});
  try {
    await visit.goto(base);
    await checkGuidedVisit(visit);
  } finally {
    await visit.close();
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
    await restricted.locator('#myViews').click();
    assert(await restricted.locator('#saveView').isDisabled());
    assert(await restricted.locator('#saveFrame').isEnabled());
  } finally {
    await restricted.close();
  }
  console.log('Home workspace: live model in the first viewport, direct modes, edition selection, private notes and attachments, persistent downloads and scoped storage fallbacks');
}

module.exports = homeWorkspace;
