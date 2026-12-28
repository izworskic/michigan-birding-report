// These coordinates belong to frame 100 only. The bird in flight is outside the count.
(() => {
  const frame = document.querySelector('.count-frame');
  const image = frame.querySelector('img');
  const views = document.querySelector('.count-views');
  const buttons = [...views.querySelectorAll('button')];
  const answer = document.querySelector('#count-answer');
  const hint = document.querySelector('.count-hint');
  const poses = [
    { x: 0, y: 0, scale: 1, cue: 'Count from left to right. Leave out anything above the horizon.' },
    { x: 510, y: 340, scale: 1.7, cue: 'Now scan back from the right. Which dark patch looks too long for one bird?' },
    { x: 698, y: 605, scale: 5, cue: 'Look for the necks in the second patch from the left. Then check the whole line.' }
  ];
  const heads = [[598,701],[821,700],[848,705],[996,701],[1122,702],[1203,692]];

  function show(index) {
    const {x, y, scale, cue} = poses[index];
    const left = n => 100 * (n - x) * scale / image.naturalWidth;
    const top = n => 100 * (n - y) * scale / image.naturalHeight;
    image.style.transform = 'translate(' + left(0) + '%, ' + top(0) + '%) scale(' + scale + ')';
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    frame.querySelectorAll('span').forEach(pin => pin.remove());
    hint.textContent = cue;
    if (!answer.open) return;

    heads.forEach(([cx,cy], i) => {
      if (left(cx) < 0 || left(cx) > 100) return;
      const pin = document.createElement('span');
      pin.setAttribute('aria-hidden','true');
      pin.style.left = left(cx) + '%';
      pin.style.top = top(cy) + '%';
      pin.textContent = i + 1;
      frame.append(pin);
    });
    hint.textContent = index === 2
      ? 'Birds 2 and 3 overlap. The neck on the left reaches a little higher.'
      : 'Six birds on the water. Look for numbers 2 and 3 in the same dark patch.';
  }

  function ready() {
    if (image.currentSrc !== 'https://chrisizworski.com/assets/garden/chris-izworski-garden-photograph.jpg'
      || image.naturalWidth !== 1280 || image.naturalHeight !== 853) return;
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    answer.addEventListener('toggle', () => show(answer.open ? 1 : 0));
    show(answer.open ? 1 : 0);
    views.hidden = false;
  }
  if (image.complete) ready();
  else image.addEventListener('load', ready, {once:true});
})();
